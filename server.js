import express from "express";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { randomUUID as id, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { OAuth2Client } from "google-auth-library";
import { check, preview, productKey } from "./preview.js";
const db = new DatabaseSync(process.env.DB || "wish.db");
db.exec(
  "CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,hash BLOB); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER); CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,body TEXT)",
);
const q = (s) => db.prepare(s);
const origin = process.env.ORIGIN || "http://localhost:3548",
  google = process.env.GOOGLE_CLIENT_ID;
function resetElection(g) {
  delete g.buyer;
  for (const p of g.team) {
    delete p.ready;
    delete p.vote;
  }
}
function removeContributors(g, removed) {
  const keep = g.team.filter((p) => !removed.has(p.name));
  if (keep.length === g.team.length) return;
  check(!g.upi, "Payment details have already been shared.");
  g.team = keep;
  resetElection(g);
}
function releaseInaccessible(e) {
  const removed = new Set(
    e.members
      .filter((m) => m.access === "blocked" || (!e.live && m.key !== e.invite))
      .map((m) => m.name),
  );
  for (const g of e.gifts) {
    if (removed.has(g.solo)) delete g.solo;
    if (!g.upi) removeContributors(g, removed);
  }
}
const app = express();
app.set("trust proxy", "loopback");
app.use((req, res, next) => {
  res.set({
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  next();
});
app.use(express.static("public"));
for (const font of ["chakra-petch", "space-grotesk"])
  app.use(
    "/" + font,
    express.static("node_modules/@fontsource/" + font + "/files"),
  );
app.get("/config", (_, res) => res.json({ google }));
app.use(express.json({ limit: "16kb" }));
app.post(
  "/api",
  rateLimit({
    limit: 100,
    windowMs: 60000,
    skip: (req) => req.body?.action === "read",
  }),
  rateLimit({
    limit: 300,
    windowMs: 60000,
    skip: (req) => req.body?.action !== "read",
  }),
  async (req, res) => {
    check(
      req.headers.origin === origin && req.is("application/json"),
      "Invalid request origin.",
    );
    const b = req.body,
      action = b.action;
    const field = (key, max = 120) => {
      const v = b[key];
      check(
        typeof v === "string" && v.trim() && v.length <= max,
        "Check " + key + ".",
      );
      return v.trim();
    };
    const token =
      req.headers.cookie?.match(/(?:^|; *)sid=([\da-f-]+)/)?.[1] || "";
    const me = q("SELECT name FROM sessions WHERE token=? AND expires>?").get(
      token,
      Date.now(),
    )?.name;
    const reply = () => res.json({ ok: true });
    if (["register", "login", "google"].includes(action)) {
      let name;
      if (action === "google") {
        check(google, "Google sign-in needs a client ID.");
        const ticket = await new OAuth2Client().verifyIdToken({
          idToken: b.credential,
          audience: google,
        });
        const p = ticket.getPayload();
        check(p.email_verified, "Verify your Google email.");
        name = p.email;
        q("INSERT OR IGNORE INTO users VALUES(?,NULL)").run(name);
      } else {
        name = field("name").toLowerCase();
        check(
          /^[a-z0-9_-]{3,30}$/.test(name) &&
            typeof b.password === "string" &&
            b.password.length >= 12,
          "Use 3–30 letters, digits, underscores or hyphens and a password of 12 or more characters.",
        );
        const row = q("SELECT hash FROM users WHERE name=?").get(name);
        const salt =
          action === "register"
            ? id()
            : row?.hash && Buffer.from(row.hash).subarray(0, 36).toString();
        check(salt, "Check your username and password.");
        const hash = Buffer.concat([
          Buffer.from(salt),
          await promisify(scrypt)(b.password, salt, 64),
        ]);
        if (action === "register")
          check(
            q("INSERT OR IGNORE INTO users VALUES(?,?)").run(name, hash)
              .changes,
            "Username taken.",
          );
        else
          check(
            timingSafeEqual(row.hash, hash),
            "Check your username and password.",
          );
      }
      const sid = id();
      q("INSERT INTO sessions VALUES(?,?,?)").run(
        sid,
        name,
        Date.now() + 604800000,
      );
      res.cookie("sid", sid, {
        httpOnly: true,
        secure: origin.startsWith("https:"),
        sameSite: "lax",
        maxAge: 604800000,
      });
      return reply();
    }
    if (action === "logout") {
      q("DELETE FROM sessions WHERE token=?").run(token);
      res.clearCookie("sid");
      return reply();
    }
    if (action !== "read") check(me, "Sign in first.");
    if (action === "preview")
      return res.json(await preview(field("link", 2048)));
    if (action === "create") {
      const e = {
        id: id(),
        owner: me,
        title: field("title"),
        date: field("date"),
        invite: id(),
        live: false,
        address: "",
        members: [],
        gifts: [],
      };
      q("INSERT INTO events VALUES(?,?)").run(e.id, JSON.stringify(e));
      return res.json({ id: e.id });
    }
    if (!b.event && action === "read") {
      const lists = me
        ? q("SELECT body FROM events")
            .all()
            .map((r) => JSON.parse(r.body))
            .filter(
              (e) =>
                e.owner === me ||
                e.members.some(
                  (m) => m.name === me && (e.live || m.key === e.invite),
                ),
            )
            .map(({ id, title, date }) => ({ id, title, date }))
        : [];
      return res.json({ me, lists });
    }
    const row = q("SELECT body FROM events WHERE id=?").get(field("event"));
    check(row, "List unavailable.");
    const e = JSON.parse(row.body),
      owner = e.owner === me;

    const member = e.members.find((m) => m.name === me);
    const invited = b.invite === e.invite || member?.key === e.invite;
    check(owner || e.live || invited, "This list is private.");
    const save = () => {
      if (!owner && !member && action !== "request")
        e.members.push({
          name: me,
          access: "guest",
          key: invited ? e.invite : null,
        });
      else if (member && invited) member.key = e.invite;
      q("UPDATE events SET body=? WHERE id=?").run(JSON.stringify(e), e.id);
      return reply();
    };
    const gift = e.gifts.find((g) => g.id === b.gift);
    const paise = (value) => Math.round(value * 100);
    const total = (g) => g.team.reduce((n, p) => n + paise(p.amount), 0);
    if (action === "read") {
      const { title, date, live } = e;
      const result = {
        me,
        title,
        date,
        live,
        owner,
        access: member?.access,
        invited: b.invite === e.invite,
      };
      if (owner)
        Object.assign(result, {
          members: e.members
            .filter((m) => m.note)
            .map(({ name, note, access }) => ({ name, note, access })),
          invite: e.invite,
          address: e.address,
        });
      result.gifts = e.gifts.map((g) => {
        const { id, title, image, link, price } = g;
        const item = {
          id,
          title,
          image,
          link,
          price,
          outOfStock: g.outOfStock,
        };
        if (owner || !me || member?.access === "blocked") return item;
        const mine = g.team.find((p) => p.name === me);
        Object.assign(item, {
          reserved: !!g.solo,
          mine: g.solo === me,
          total: total(g) / 100,
        });
        if (mine)
          Object.assign(item, {
            team: g.team.map(({ name, amount, ready, vote }) => ({
              name,
              amount,
              ready,
              vote,
            })),
            buyer: g.buyer,

            messages: g.messages.slice(mine.joinedAtMessage),
            upi: g.upi,
          });
        if (member?.access === "friend" && (item.mine || g.buyer === me))
          item.address = e.address;
        return item;
      });
      return res.json(result);
    }
    if (owner) {
      switch (action) {
        case "publish":
          e.live = !e.live;
          break;
        case "rotate":
          e.invite = id();
          break;
        case "address":
          e.address = field("address", 500);
          break;
        case "access": {
          const m = e.members.find((m) => m.name === b.name);
          check(
            m && ["guest", "friend", "blocked"].includes(b.access),
            "Invalid access.",
          );
          m.access = b.access;
          break;
        }
        case "add": {
          const product = await preview(field("link", 2048));
          check(
            row.body === q("SELECT body FROM events WHERE id=?").get(e.id).body,
            "List changed. Refresh and try again.",
          );
          const key = productKey(product.link);
          check(
            !e.gifts.some((g) => productKey(g.link) === key),
            "This gift is already on the list.",
          );
          e.gifts.push({
            ...product,
            id: id(),
            team: [],

            messages: [],
          });
          break;
        }
        default:
          check(false, "Owner action unavailable.");
      }
      if (["access", "rotate", "publish"].includes(action))
        releaseInaccessible(e);
      return save();
    }
    if (action === "request") {
      check(member?.access !== "blocked", "Access denied.");
      const m = member || {
        name: me,
        access: "guest",
        key: invited ? e.invite : null,
      };
      m.note = field("note", 300);
      if (!member) e.members.push(m);
      return save();
    }
    check(member?.access !== "blocked" && gift, "Request access first.");
    const g = gift;
    if (action === "release" && g.solo === me) {
      delete g.solo;
      return save();
    }
    check(!g.solo, "Already reserved.");
    if (action === "reserve") {
      check(!g.team.length, "Group already started.");
      g.solo = me;
      return save();
    }
    const mine = g.team.find((p) => p.name === me);
    if (action === "pledge") {
      const amount = Number(b.amount);
      check(
        !g.buyer &&
          !mine &&
          /^\d+(\.\d{1,2})?$/.test(String(b.amount)) &&
          amount > 0 &&
          paise(amount) + total(g) <= paise(g.price),
        "Check pledge amount or refresh this list.",
      );
      g.team.push({ name: me, amount, joinedAtMessage: g.messages.length });
      return save();
    }
    check(mine, "Join the group first.");
    if (action === "chat")
      g.messages.push({ name: me, text: field("message", 500) });
    else if (action === "leave" && !g.upi) {
      removeContributors(g, new Set([me]));
    } else if (
      ["volunteer", "pass", "vote"].includes(action) &&
      !g.buyer &&
      total(g) === paise(g.price)
    ) {
      if (action === "vote") {
        check(
          g.team.some((p) => p.ready && p.name === b.name),
          "Check the candidates.",
        );
        mine.vote = b.name;
      } else {
        mine.ready = action === "volunteer";
        if (!mine.ready)
          for (const p of g.team) if (p.vote === me) delete p.vote;
      }
      const candidates = g.team.filter((p) => p.ready);
      if (candidates.length === 1 && g.team.every((p) => p.ready !== undefined))
        g.buyer = candidates[0].name;
      else
        g.buyer = candidates.find(
          (c) =>
            g.team.filter((p) => p.vote === c.name).length > g.team.length / 2,
        )?.name;
    } else if (action === "withdraw" && g.buyer === me && !g.upi) {
      resetElection(g);
    } else if (action === "payment" && g.buyer === me && !g.upi) {
      const payment = {};
      if (b.upi) {
        payment.upi = field("upi");
        check(/^[\w.-]+@[a-zA-Z]+$/.test(payment.upi), "Check the UPI ID.");
      }
      if (b.account || b.holder || b.ifsc) {
        payment.account = field("account");
        payment.holder = field("holder");
        payment.ifsc = field("ifsc").toUpperCase();
        check(
          /^\d{6,20}$/.test(payment.account) &&
            /^[A-Z]{4}0[A-Z0-9]{6}$/.test(payment.ifsc),
          "Check the account number and IFSC.",
        );
      }
      check(payment.account || payment.upi, "Enter bank details or a UPI ID.");
      g.upi = payment;
    } else check(false, "Action unavailable. Refresh the list.");
    return save();
  },
);
app.use((err, req, res, next) => {
  console.error(req.body?.action, err.stack);
  res.status(err.status || 500).json({
    error:
      err.status === 400
        ? err.message
        : "Request failed. Check the server log.",
  });
});
app.listen(3548, "127.0.0.1");
