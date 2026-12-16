import { awards } from "./awards.js";
import { openVault } from "./vault.js";
import { community } from "./community.js";
import {
  paise,
  total,
  endOfDay,
  expire,
  describe,
  updateWish,
  recordProgress,
} from "./gifting.js";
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
db.exec(
  "CREATE TABLE IF NOT EXISTS follows(name TEXT, event TEXT, PRIMARY KEY(name,event))",
);
const q = (s) => db.prepare(s);
const vault = openVault(
  db,
  process.env.DB ? process.env.WISH_KEY : "wish.db.key",
);
const people = community(db, vault);
const honors = awards(db, vault);
const origin = process.env.ORIGIN || "http://localhost:3548",
  google = process.env.GOOGLE_CLIENT_ID,
  legacy = process.env.LEGACY_ORIGIN;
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
    if (!g.purchased && removed.has(g.solo)) delete g.solo;
    if (!g.purchased && !g.upi) removeContributors(g, removed);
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
app.get("/badge/:code", (req, res) => {
  const image = req.params.code.endsWith(".png");
  const code = image ? req.params.code.slice(0, -4) : req.params.code;
  const badge = honors.shared(code);
  if (!badge) return res.status(404).send("Badge unavailable.");
  if (image) return res.sendFile(badge.id + ".png", { root: "cards" });
  const url = origin + "/badge/" + code;
  const title = badge.name + " · Wishmallow";
  res.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>${title}</title><link rel="icon" href="/mallow.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" /><meta name="robots" content="noindex">
 <meta property="og:type" content="website"><meta property="og:url" content="${url}"><meta property="og:title" content="${title}"><meta property="og:description" content="Badge unlocked on Wishmallow"><meta property="og:image" content="${url}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${url}.png"><link rel="stylesheet" href="/style.css"></head><body><main class="publicBadge"><img src="${url}.png" alt="Badge unlocked · ${badge.name}"><a class="button" href="/">Explore Wishmallow →</a></main></body></html>`);
});
app.use(express.static("public"));
for (const font of ["chakra-petch", "space-grotesk"])
  app.use(
    "/" + font,
    express.static("node_modules/@fontsource/" + font + "/files"),
  );
app.get("/config", (req, res) => {
  if (google && legacy && req.headers.host === new URL(origin).host)
    return res.json({ origin, googleSite: legacy });
  res.json({ origin, google });
});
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
      (req.headers.origin === origin ||
        (legacy &&
          req.headers.origin === legacy &&
          req.headers.host === new URL(legacy).host)) &&
        req.is("application/json"),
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
    if (action === "claimBadges") return res.json(honors.claim(me));
    if (me && people.handle(me, action, b, field)) return reply();
    if (action === "preview")
      return res.json(await preview(field("link", 2048)));
    const description = () => {
      check(
        typeof b.description === "string" && b.description.length <= 2000,
        "Use up to 2,000 characters for the description.",
      );
      return b.description.trim();
    };
    if (action === "create") {
      endOfDay(field("date"));
      const e = {
        id: id(),
        owner: me,
        title: field("title"),
        description: b.description === undefined ? "" : description(),
        date: field("date"),
        invite: id(),
        live: false,
        address: "",
        members: [],
        gifts: [],
      };
      q("INSERT INTO events VALUES(?,?)").run(e.id, vault.seal(e.id, e));
      return res.json({ id: e.id });
    }
    const contacts = me ? people.contacts(me) : null;
    const inbox = me && action === "read" ? people.inbox(me) : [];
    const unread = inbox.filter((n) => !n.seen).length;
    if (!b.event && action === "read") {
      const directory = [];
      if (!me && !b.directory) return res.json({ lists: [] });
      const followed =
        b.directory && me
          ? new Set(
              q("SELECT event FROM follows WHERE name=?")
                .all(me)
                .map((r) => r.event),
            )
          : new Set();
      const hosts = new Map();
      const lists = [],
        tasks = [];
      for (const r of q("SELECT id,body FROM events").all()) {
        const e = vault.read(r.id, r.body);
        const owner = e.owner === me;
        const member = e.members.find((m) => m.name === me);
        if (b.directory && e.live && member?.access !== "blocked") {
          if (!hosts.has(e.owner))
            hosts.set(e.owner, people.profile(e.owner).publicName);
          directory.push({
            id: e.id,
            title: e.title,
            date: e.date,
            host: hosts.get(e.owner),
            owner,
            following: followed.has(e.id),
            count: e.gifts.filter((g) => !g.archived).length,
          });
        }
        if (!me) continue;
        if (
          !owner &&
          (!member ||
            member.access === "blocked" ||
            (!e.live && member.key !== e.invite))
        )
          continue;
        expire(e);
        const { id, title, date } = e;
        lists.push({
          id,
          title,
          date,
          owner,
          count: e.gifts.filter((g) => !g.archived).length,
          live: e.live,
        });
        if (owner) continue;
        for (const g of e.gifts) {
          const pledge = g.team.find((p) => p.name === me);
          if (g.solo !== me && !pledge) continue;
          tasks.push({
            id,
            title,
            gift: g.title,
            giftId: g.id,
            thanks: g.thanks,
            image: g.image,
            date,
            recipient:
              g.delivered && contacts.friends.includes(e.owner)
                ? e.owner
                : undefined,
            expiresAt: g.expiresAt,
            deadline: g.deadline,
            amount: pledge?.amount,
            status: g.delivered
              ? "Delivered"
              : g.purchased
                ? "Purchased"
                : g.archived
                  ? "Archived"
                  : g.solo === me
                    ? "Reserved"
                    : g.buyer === me
                      ? "Buy for group"
                      : pledge?.received
                        ? "Payment confirmed"
                        : pledge?.sent
                          ? "Awaiting receipt"
                          : g.upi
                            ? "Payment due"
                            : "Pledged",
          });
        }
      }
      if (!me) return res.json({ directory });
      lists.sort((a, b) => a.date.localeCompare(b.date));
      return res.json({
        me,
        lists,
        directory,
        tasks,
        ...honors.status(me, true),
        profile: people.profile(me),
        roster: contacts.friends.map((name) => {
          const { look, birthday } = people.profile(name);
          return { name, look, birthday };
        }),
        contacts,
        inbox,
        unread,
      });
    }
    const row = q("SELECT id,body FROM events WHERE id=?").get(field("event"));
    check(row, "List unavailable.");
    const e = vault.read(row.id, row.body),
      owner = e.owner === me;
    expire(e);
    const member = e.members.find((m) => m.name === me);
    const invited = b.invite === e.invite || member?.key === e.invite;
    check(owner || e.live || invited, "This list is private.");
    if (["follow", "unfollow"].includes(action)) {
      check(
        e.live && !owner && member?.access !== "blocked",
        "This event is unavailable.",
      );
      if (action === "follow")
        q("INSERT OR IGNORE INTO follows VALUES(?,?)").run(me, e.id);
      else q("DELETE FROM follows WHERE name=? AND event=?").run(me, e.id);
      return reply();
    }
    const notices = new Map();
    function notify(name, text) {
      if (name !== me) notices.set(name, { event: e.id, title: e.title, text });
    }
    const save = () => {
      if (!owner && !member && action !== "request")
        e.members.push({
          name: me,
          access: "guest",
          key: invited ? e.invite : null,
        });
      else if (member && invited) member.key = e.invite;
      const groupActions = {
        pledge: "A new pledge arrived.",
        change: "A pledge changed.",
        leave: "Someone left the group.",
        chat: "New group message.",
        volunteer: "A buyer volunteered.",
        vote: "The buyer vote changed.",
        pass: "A contributor passed.",
        payment: "Payment details are ready.",
        purchase: "The buyer purchased the gift.",
        deliver: "The gift arrived.",
        withdraw: "The buyer withdrew.",
        thanks: "You received a thank-you card.",
        edit: "The host updated this wish.",
        archive: "The host archived this wish.",
        restore: "The host restored this wish.",
      };
      if (gift && Object.hasOwn(groupActions, action)) {
        for (const name of [gift.solo, ...gift.team.map((p) => p.name)])
          if (name) notify(name, gift.title + " · " + groupActions[action]);
      }
      if (action === "deliver")
        notify(e.owner, "A gift arrived. Open it on the event date.");
      if (action === "sent")
        notify(
          gift.buyer,
          "A contributor reported a transfer. Check your account.",
        );
      if (action === "received")
        notify(b.name, "The buyer confirmed your transfer.");
      db.exec("BEGIN IMMEDIATE");
      try {
        q("UPDATE events SET body=? WHERE id=?").run(vault.seal(e.id, e), e.id);
        if (action === "publish" && !e.live)
          q("DELETE FROM follows WHERE event=?").run(e.id);
        if (action === "access" && b.access === "blocked")
          q("DELETE FROM follows WHERE name=? AND event=?").run(b.name, e.id);
        honors.record(e);
        for (const [name, content] of notices) people.notify(name, content);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return reply();
    };
    const gift = e.gifts.find((g) => g.id === b.gift);
    if (action === "read") {
      const { title, date, live } = e;
      const result = {
        me,
        ...(me && honors.status(me)),
        host: e.live || owner ? people.profile(e.owner).publicName : undefined,
        following:
          me &&
          e.live &&
          !!q("SELECT 1 FROM follows WHERE name=? AND event=?").get(me, e.id),
        description: e.description,
        look: me ? people.profile(me).look : undefined,
        title,
        date,
        live,
        owner,
        unread,
        access: member?.access,
        friends: owner ? contacts.friends : undefined,
        circles: owner ? contacts.circles : undefined,
        thread:
          !owner && member?.access !== "blocked" ? member?.thread : undefined,
        missions:
          !owner && me && invited && member?.access !== "blocked"
            ? (e.missions || [])
                .filter((m) => m.key === e.invite)
                .map(({ text, name }) => ({ text, name }))
            : undefined,
        invited: b.invite === e.invite,
      };
      if (owner)
        Object.assign(result, {
          members: e.members
            .filter((m) => m.note)
            .map(({ name, note, access, thread }) => ({
              name,
              note,
              access,
              thread,
            })),
          invite: e.invite,
          address: e.address,
        });
      const trusted =
        member?.access === "friend" ||
        (contacts?.friends.includes(e.owner) && member?.access !== "denied");
      result.gifts = e.gifts
        .map((g) =>
          describe(
            g,
            me,
            owner,
            member?.access === "blocked",
            trusted ? e.address : undefined,
            e.date,
          ),
        )
        .filter(Boolean);
      const looks = new Map();
      for (const g of result.gifts) {
        for (const player of g.team ?? []) {
          if (!looks.has(player.name))
            looks.set(player.name, people.profile(player.name).look);
          player.look = looks.get(player.name);
        }
      }
      return res.json(result);
    }
    if (owner) {
      switch (action) {
        case "description":
          e.description = description();
          break;
        case "inviteFriends": {
          const names = b.circle
            ? contacts.circles.find((c) => c.label === b.circle)?.members
            : [b.name];
          check(
            names?.length && names.every((n) => contacts.friends.includes(n)),
            "Choose a friend or group.",
          );
          for (const name of names) {
            const m = e.members.find((m) => m.name === name);
            check(
              m?.access !== "blocked",
              "Remove blocked guests from the invitation.",
            );
            if (m) m.key = e.invite;
            else e.members.push({ name, key: e.invite, access: "guest" });
            notify(name, "You have an event invitation.");
          }
          break;
        }
        case "reply": {
          const m = e.members.find((m) => m.name === b.name);
          check(m?.note && m.access !== "blocked", "Request unavailable.");
          (m.thread ??= []).push({ host: true, text: field("message", 500) });
          notify(m.name, "The host replied to your shipping request.");
          break;
        }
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
            m?.note &&
              ["guest", "friend", "blocked", "denied"].includes(b.access),
            "Invalid access.",
          );
          m.access = b.access;
          notify(m.name, "The host updated your shipping request.");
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
          updateWish(gift, action, b, field, e.date);
      }
      if (["access", "rotate", "publish"].includes(action))
        releaseInaccessible(e);
      return save();
    }
    if (action === "mission") {
      check(
        invited && member?.access !== "blocked",
        "Use a private invitation for secret missions.",
      );
      (e.missions ??= []).push({
        text: field("message", 350),
        name: me,
        key: e.invite,
      });
      return save();
    }
    if (action === "request") {
      check(member?.access !== "blocked", "Access denied.");
      const m = member || {
        name: me,
        access: "guest",
        key: invited ? e.invite : null,
      };
      const note = field("note", 300);
      if (m.note) (m.thread ??= []).push({ host: false, text: note });
      else m.note = note;
      notify(e.owner, "A guest sent a shipping request.");
      if (!member) e.members.push(m);
      return save();
    }
    check(member?.access !== "blocked" && gift, "Request access first.");
    const g = gift;
    if (recordProgress(g, me, action, b, field)) return save();
    if (g.purchased)
      check(["chat", "payment"].includes(action), "Already purchased.");
    if (g.archived)
      check(
        ["chat", "leave", "release"].includes(action) ||
          (g.purchased && action === "payment"),
        "The owner archived this gift.",
      );
    if (g.deadline && ["pledge", "change"].includes(action))
      check(Date.now() <= endOfDay(g.deadline), "Pledges are closed.");
    if (action === "release" && g.solo === me) {
      delete g.expiresAt;
      delete g.solo;
      return save();
    }
    check(!g.solo, "Already reserved.");
    if (action === "reserve") {
      check(!g.team.length, "Group already started.");
      g.solo = me;
      g.expiresAt = Date.now() + 48 * 3600000;
      return save();
    }
    const mine = g.team.find((p) => p.name === me);
    if (action === "pledge" || action === "change") {
      const amount = Number(b.amount);
      check(
        !g.buyer &&
          (action === "change" ? !!mine : !mine) &&
          /^\d+(\.\d{1,2})?$/.test(String(b.amount)) &&
          amount > 0 &&
          paise(amount) + total(g) - (mine ? paise(mine.amount) : 0) <=
            paise(g.price),
        "Check pledge amount or refresh this list.",
      );
      if (mine) {
        mine.amount = amount;
        resetElection(g);
      } else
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
