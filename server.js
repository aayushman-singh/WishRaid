import {
  approvedAddress,
  replyToRequest,
  requestDetails,
  requestShipping,
  reviewRequest,
  saveAddress,
  shippingState,
  shippingStatus,
} from "./shipping.js";
import { ideas, learn, setTaste } from "./recommendations.js";
import { giftName } from "./public/products.js";
import { security, idle, trimChat } from "./security.js";
import { calendar, canVisit } from "./calendar.js";
import { prices } from "./prices.js";
import { indiaDate } from "./public/dates.js";
import { occasions, excerpt } from "./public/occasions.js";
import { awards } from "./awards.js";
import { openVault } from "./vault.js";
import { community } from "./community.js";
import {
  splitOffer,
  paise,
  total,
  advanceEvent,
  moveEvent,
  endOfDay,
  describe,
  updateWish,
  recordProgress,
} from "./gifting.js";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { pageHead, pageInfo, escapeHtml } from "./public/metadata.js";
import { randomUUID as id, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { OAuth2Client } from "google-auth-library";
import { check, preview, productKey } from "./preview.js";
import { photos, portrait } from "./photos.js";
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
const portraits = photos(db, vault, people.areFriends);
const honors = awards(db, vault);
const auth = security(db, vault);
const schedule = calendar(db, vault, people);
schedule.atomic(people.initializeUsernames);
const shop = prices(db, schedule, people);
const reads = ["read", "conversation", "watch"];
function occasion(b) {
  if (!b.occasion) return "";
  check(
    typeof b.occasion === "string" && Object.hasOwn(occasions, b.occasion),
    "Choose an event preset.",
  );
  return b.occasion;
}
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
    if (!g.purchased && removed.has(g.solo)) delete g.solo;
    if (g.renewals) g.renewals = g.renewals.filter((p) => !removed.has(p.name));
    if (!g.purchased && !g.upi) removeContributors(g, removed);
  }
}
function chatMember(e, m) {
  return (
    m &&
    m.access !== "blocked" &&
    (e.live || m.key === e.invite) &&
    (m.invitedToChat ||
      e.gifts.some(
        (g) => g.solo === m.name || g.team.some((p) => p.name === m.name),
      ))
  );
}
function conversation(e, m) {
  return (e.chat ?? []).slice(m.chatStart ?? 0);
}
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", "loopback");
app.use((req, res, next) => {
  if (
    ["/api", "/config", "/profile-photo"].includes(req.path) ||
    req.path.startsWith("/profile-photo/")
  )
    res.set("X-Robots-Tag", "noindex, nofollow");
  if (origin.startsWith("https:"))
    res.set("Strict-Transport-Security", "max-age=31536000");
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; img-src 'self' https: data:",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  next();
});
const shell = readFileSync(
  new URL("./public/index.html", import.meta.url),
  "utf8",
);
app.get("/index.html", (req, res) => {
  const query = new URL(req.originalUrl, origin).search;
  res.redirect(308, "/" + query);
});
app.get("/", (req, res) => {
  const params = new URL(req.originalUrl, origin).searchParams;
  const event = params.get("event");
  let listing;
  if (event) {
    const row = q("SELECT id,body FROM events WHERE id=?").get(event);
    if (row) {
      const e = vault.read(row.id, row.body);
      if (e.live)
        listing = {
          live: true,
          title: e.title,
          host: e.host || people.profile(e.owner).publicName,
          description: e.description,
        };
    }
  }
  const page = pageInfo(params, listing);
  if (!page.type) res.set("X-Robots-Tag", "noindex, nofollow");
  const introduction =
    page.path === "/" ? "Shared wishlists and group gifts" : page.title;
  const link =
    page.path === "/"
      ? `<a href="/?view=events&amp;section=public">Browse public events</a>`
      : "";
  const intro = `<h1>${escapeHtml(introduction)}</h1><p>${escapeHtml(page.description)}</p>${link}`;
  res.send(
    shell
      .replace("<!-- metadata -->", () => pageHead(page, origin))
      .replace("<!-- introduction -->", () => intro),
  );
});
app.get("/badge/:code", (req, res) => {
  res.set("X-Robots-Tag", "noindex, nofollow");
  const image = req.params.code.endsWith(".png");
  const code = image ? req.params.code.slice(0, -4) : req.params.code;
  const badge = honors.shared(code);
  if (!badge) return res.status(404).send("Badge unavailable.");
  if (image) return res.sendFile(badge.id + ".png", { root: "cards" });
  const path = "/badge/" + code;
  const page = {
    title: badge.name + " · Wishmallow",
    description: "Badge unlocked on Wishmallow",
    path,
    image: path + ".png",
    alt: "Badge unlocked · " + badge.name,
  };
  res.send(`<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    ${pageHead(page, origin)}
    <link rel="icon" href="/mallow.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="stylesheet" href="/style.css"></head><body><main class="publicBadge"><img src="${page.image}" width="1200" height="630" alt="${escapeHtml(page.alt)}"><a class="button" href="/">Explore Wishmallow →</a></main></body></html>`);
});
app.use(express.static("public", { index: false }));
for (const font of ["chakra-petch", "space-grotesk"])
  app.use(
    "/" + font,
    express.static("node_modules/@fontsource/" + font + "/files"),
  );
app.get("/config", (_, res) => res.json({ origin, google, idle }));
app.use(express.json({ limit: "16kb" }));
function rateLimited(req, res) {
  console.warn(
    "API rate limit reached",
    reads.includes(req.body?.action) ? "read" : "write",
  );
  res.status(429).json({ error: "Too many requests. Wait a minute." });
}
function sessionToken(req) {
  return req.headers.cookie?.match(/(?:^|; *)sid=([\da-f-]+)/)?.[1] || "";
}
app.get("/profile-photo/:id", (req, res) => {
  res.set({
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  const me = auth.session(sessionToken(req), "watch");
  const photo = me && portraits.get(me, req.params.id);
  if (!photo) return res.sendStatus(404);
  res.type("image/webp").send(photo);
});
app.put(
  "/profile-photo",
  rateLimit({ limit: 12, windowMs: 60000, handler: rateLimited }),
  (req, res, next) => {
    check(req.headers.origin === origin, "Invalid request origin.");
    check(auth.session(sessionToken(req), "watch"), "Sign in first.");
    check(
      req.is(["image/jpeg", "image/png", "image/webp"]),
      "Choose a JPEG, PNG or WebP photo.",
    );
    next();
  },
  express.raw({ type: "image/*", limit: "5mb", inflate: false }),
  async (req, res) => {
    const token = sessionToken(req);
    const image = await portrait(req.body);
    const me = auth.session(token, "photo");
    check(me, "Sign in first.");
    portraits.save(me, image);
    res.json({ ok: true });
  },
);
app.post(
  "/api",
  rateLimit({
    limit: 100,
    handler: rateLimited,
    windowMs: 60000,
    skip: (req) => reads.includes(req.body?.action),
  }),
  rateLimit({
    limit: 300,
    handler: rateLimited,
    windowMs: 60000,
    skip: (req) => !reads.includes(req.body?.action),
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
    const token = sessionToken(req);
    const me = auth.session(
      token,
      action === "read" && b.background === true ? "watch" : action,
    );
    function updates() {
      if (!me) return { signedIn: false };
      const { unread } = q(
        "SELECT COUNT(*) AS unread FROM (SELECT seen FROM inbox WHERE recipient=? ORDER BY created DESC LIMIT 100) WHERE seen=0",
      ).get(me);
      return { signedIn: true, unread };
    }
    if (action === "watch" && !b.event) return res.json(updates());
    const reply = () => res.json({ ok: true });
    if (["register", "login", "google"].includes(action)) {
      let name;
      if (action === "google") {
        check(google, "Google sign-in needs a client ID.");
        const ticket = await new OAuth2Client().verifyIdToken({
          idToken: b.credential,
          audience: google,
        });
        name = auth.googleAccount(ticket.getPayload());
      } else {
        const username = field("name").replace(/^@/, "").toLowerCase();
        check(
          /^[a-z0-9_-]{3,30}$/.test(username) &&
            typeof b.password === "string" &&
            b.password.length >= 12,
          "Use 3–30 letters, digits, underscores or hyphens and a password of 12 or more characters.",
        );
        name = action === "register" ? username : people.account(username);
        check(name, "Check your username and password.");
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
        if (action === "register") {
          const profile = {};
          if (b.ageBand !== undefined || b.interest !== undefined)
            setTaste(profile, b);
          schedule.atomic(() => {
            people.available(username);
            check(
              q("INSERT OR IGNORE INTO users VALUES(?,?)").run(name, hash)
                .changes,
              "Username taken.",
            );
            if (profile.ageBand || profile.interest)
              people.saveProfile(name, profile);
          });
        } else
          check(
            people.account(username) === name &&
              timingSafeEqual(row.hash, hash),
            "Check your username and password.",
          );
      }
      const sid = auth.issue(name, token);
      res.cookie("sid", sid, {
        httpOnly: true,
        secure: origin.startsWith("https:"),
        sameSite: "lax",
        maxAge: 604800000,
      });
      return reply();
    }
    if (action === "logout") {
      auth.revoke(token);
      res.clearCookie("sid");
      return reply();
    }
    if (!["read", "watch"].includes(action)) check(me, "Sign in first.");
    if (action === "logoutAll") {
      const { changes } = q("DELETE FROM sessions WHERE name=?").run(me);
      console.info("All sessions revoked", changes);
      res.clearCookie("sid");
      return reply();
    }
    if (action === "removePhoto") {
      portraits.remove(me);
      return reply();
    }
    if (action === "identity") {
      schedule.atomic(() => people.changeIdentity(me, b, field));
      return reply();
    }
    if (action === "taste") {
      const profile = people.profile(me);
      setTaste(profile, b);
      people.saveProfile(me, profile);
      return reply();
    }
    if (action === "activity") return reply();
    if (action === "claimBadges") return res.json(honors.claim(me));
    if (action === "profile" && b.syncBirthdays === true) {
      check(b.birthday, "Choose a birthday before updating events.");
      schedule.atomic(() => {
        people.handle(me, action, b, field);
        schedule.syncBirthdays(me, b.birthday);
        schedule.invalidate();
      });
      return reply();
    }
    if (me && people.handle(me, action, b, field)) {
      if (["profile", "settings", "accept", "disconnect"].includes(action))
        schedule.invalidate();
      return reply();
    }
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
      check(
        b.yearly === undefined || typeof b.yearly === "boolean",
        "Check the repeat setting.",
      );
      const e = {
        id: id(),
        owner: me,
        title: field("title"),
        description: b.description === undefined ? "" : description(),
        date: field("date"),
        yearly: b.yearly === true,
        occasion: occasion(b),
        invite: id(),
        live: false,
        address: "",
        members: [],
        gifts: [],
      };
      advanceEvent(e);
      check(!e.needsDate, "Set the next festival date first.");
      q("INSERT INTO events VALUES(?,?)").run(e.id, vault.seal(e.id, e));
      schedule.invalidate();
      return res.json({ id: e.id });
    }
    if (me && action === "read" && !b.event) schedule.dueEvents();
    const contacts = me && action !== "watch" ? people.contacts(me) : null;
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
      const birthdays = new Map();
      const lists = [],
        tasks = [];
      for (const r of q("SELECT id,body FROM events").all()) {
        const e = schedule.read(r);
        const owner = e.owner === me;
        const member = e.members.find((m) => m.name === me);
        if (b.directory && e.live && member?.access !== "blocked") {
          if (!hosts.has(e.owner))
            hosts.set(e.owner, people.profile(e.owner).publicName);
          directory.push({
            id: e.id,
            title: e.title,
            date: e.date,
            yearly: !!e.yearly,
            host: e.host || hosts.get(e.owner),
            excerpt: excerpt(e.description),
            owner,
            following: followed.has(e.id),
            count: e.gifts.filter((g) => !g.archived).length,
          });
        }
        if (!me) continue;
        if (
          !owner &&
          e.occasion === "My birthday" &&
          e.date >= indiaDate() &&
          contacts.friends.includes(e.owner) &&
          canVisit(e, me)
        ) {
          if (!birthdays.has(e.owner)) birthdays.set(e.owner, []);
          birthdays.get(e.owner).push(e);
        }
        if (
          !owner &&
          (!member ||
            member.access === "blocked" ||
            (!e.live && member.key !== e.invite))
        )
          continue;
        const { id, title, date } = e;
        lists.push({
          occasion: owner ? e.occasion : undefined,
          shippingPending: owner
            ? e.members.filter(
                (m) =>
                  m.shipping?.status === "pending" &&
                  shippingStatus(e, m, people.areFriends) === "pending",
              ).length
            : undefined,
          needsDate: e.needsDate,
          yearly: !!e.yearly,
          id,
          title,
          date,
          owner,
          chat: !owner && !!chatMember(e, member),
          count: e.gifts.filter((g) => !g.archived).length,
          live: e.live,
        });
        if (owner) continue;
        for (const g of e.gifts) {
          const pledge = g.team.find((p) => p.name === me);
          const renewal = g.renewals?.find((p) => p.name === me);
          if (g.solo !== me && !pledge && !renewal) continue;
          tasks.push({
            id,
            title,
            gift: g.title,
            giftId: g.id,
            thanks: g.thanks,
            image: g.image,
            date: g.previousDate ?? date,
            recipient:
              g.delivered && contacts.friends.includes(e.owner)
                ? e.owner
                : undefined,
            expiresAt: g.expiresAt,
            deadline: g.deadline,
            amount: pledge?.amount ?? renewal?.amount,
            status: g.delivered
              ? "Delivered"
              : g.purchased
                ? "Purchased"
                : g.archived && !g.previousDate
                  ? "Archived"
                  : renewal
                    ? "Confirm pledge"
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
        photo: portraits.id(me),
        profile: people.profile(me),
        people: b.people === true ? people.directory(me) : undefined,
        identities: people.identities([
          me,
          ...contacts.friends,
          ...contacts.incoming,
          ...contacts.outgoing,
          ...inbox.flatMap((n) => [n.from, n.to].filter(Boolean)),
        ]),
        roster: contacts.friends.map((name) => {
          const { look, birthday } = people.profile(name);
          const links = birthday
            ? (birthdays.get(name) ?? [])
                .filter((e) => e.date.slice(5) === birthday)
                .map(({ id, date, title }) => ({ id, date, title }))
            : [];
          return { name, look, birthday, links, photo: portraits.id(name) };
        }),
        contacts,
        inbox,
        unread,
      });
    }
    const row = q("SELECT id,body FROM events WHERE id=?").get(field("event"));
    check(row, "List unavailable.");
    const e = schedule.read(row),
      owner = e.owner === me;
    const previous = { date: e.date, title: e.title, yearly: !!e.yearly };
    const member = e.members.find((m) => m.name === me);
    const invited = b.invite === e.invite || member?.key === e.invite;
    if (action === "watch" && !owner && !e.live && !invited)
      return res.json({ private: true });
    check(owner || e.live || invited, "This list is private.");
    if (action === "shippingAddress")
      return res.json({
        address: approvedAddress(e, member, b, people.areFriends),
      });
    if (action === "watch")
      return res.json({
        shippingVersion: shippingState(e, member, owner, people.areFriends)
          .shippingVersion,
        ...previous,
        day: indiaDate(),
        ...updates(),
        shopRevision: e.shopRevision,
      });
    if (["follow", "unfollow"].includes(action)) {
      check(
        e.live && !owner && member?.access !== "blocked",
        "This event is unavailable.",
      );
      if (action === "follow")
        q("INSERT OR IGNORE INTO follows VALUES(?,?)").run(me, e.id);
      else q("DELETE FROM follows WHERE name=? AND event=?").run(me, e.id);
      schedule.invalidate();
      return reply();
    }
    const joined = !owner && chatMember(e, member);
    function chatVersion() {
      return [
        me,
        member.chatStart,
        e.chatRevision,
        e.chat?.length ?? 0,
        ...e.gifts.flatMap((g) => {
          const mine = g.team.find((p) => p.name === me);
          return mine ? [g.id, g.messages.length, mine.joinedAtMessage] : [];
        }),
      ].join(":");
    }
    function labelMessages(messages) {
      const names = new Map();
      return messages.map((m) => {
        if (!names.has(m.name)) names.set(m.name, people.username(m.name));
        return { ...m, username: names.get(m.name) };
      });
    }
    function sendConversation(version) {
      const retained = {};
      function changes(id, messages) {
        const after = b.after?.[id];
        if (!after) return messages;
        const index = messages.findIndex((m) => m.created === after);
        if (index < 0 || messages[index + 1]?.created === after)
          return messages;
        retained[id] = index + 1;
        return messages.slice(index + 1);
      }
      const main = changes("main", conversation(e, member));
      return res.json({
        version,
        main: labelMessages(main),
        retained: b.after ? retained : undefined,
        threads: e.gifts.flatMap((g) => {
          const mine = g.team.find((p) => p.name === me);
          return mine
            ? [
                {
                  id: g.id,
                  title: g.title,
                  messages: labelMessages(
                    changes(g.id, g.messages.slice(mine.joinedAtMessage)),
                  ),
                },
              ]
            : [];
        }),
      });
    }
    if (action === "conversation") {
      check(joined, "Event chat unavailable. Refresh the event.");
      const version = chatVersion();
      if (b.version === version) return res.json({ unchanged: true });
      return sendConversation(version);
    }
    const notices = new Map();
    function notify(name, text, thread) {
      if (name !== me)
        notices.set(name, { event: e.id, title: e.title, text, thread });
    }
    function shippingNotice(name, text) {
      notices.set(name, { event: e.id, title: e.title, text, shipping: true });
    }
    const posting = action === "chat" || action === "eventChat";
    const currentChat = posting && joined && b.version === chatVersion();
    const save = () => {
      const trimmed = posting && trimChat(e);
      if (!owner && !member)
        e.members.push({
          name: me,
          access: "guest",
          key: invited ? e.invite : null,
        });
      else if (member && invited) member.key = e.invite;
      if (
        !owner &&
        ["reserve", "pledge", "confirmPledge"].includes(action) &&
        !joined
      )
        e.members.find((m) => m.name === me).chatStart = e.chat?.length ?? 0;
      const groupActions = {
        pledge: "A new pledge arrived.",
        confirmPledge: "A contributor confirmed a pledge.",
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
          if (name)
            notify(
              name,
              giftName(gift.title) + " · " + groupActions[action],
              action === "chat" ? gift.id : undefined,
            );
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
        schedule.write(e);
        if (owner && ["repeat", "schedule"].includes(action))
          schedule.announce(e, previous, me);
        if (action === "publish" && !e.live)
          q("DELETE FROM follows WHERE event=?").run(e.id);
        if (action === "access" && b.access === "blocked")
          q("DELETE FROM follows WHERE name=? AND event=?").run(b.name, e.id);
        if (action === "add" && owner) {
          const profile = people.profile(me);
          learn(profile, e.gifts.at(-1));
          people.saveProfile(me, profile);
        }
        honors.record(e);
        for (const [name, content] of notices) people.notify(name, content);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      if (joined && posting && b.includeConversation) {
        const version = chatVersion();
        if (currentChat && !trimmed) {
          const messages = action === "eventChat" ? e.chat : gift.messages;
          return res.json({ version, appended: messages.at(-1) });
        }
        return sendConversation(version);
      }
      return reply();
    };
    const gift = e.gifts.find((g) => g.id === b.gift);
    if (action === "checkPrice") {
      check(
        gift &&
          !gift.archived &&
          member?.access !== "blocked" &&
          e.date >= indiaDate(),
        "Gift unavailable.",
      );
      if (gift.purchased || gift.upi) {
        const product = await preview(gift.link);
        return res.json({
          price: product.price,
          outOfStock: product.outOfStock,
        });
      }
      await shop.refresh(row, e, gift);
      return res.json({ price: gift.price, outOfStock: gift.outOfStock });
    }
    if (action === "read") {
      const { title, date, live } = e;
      const profile = me && people.profile(me);
      const result = {
        me,
        ...(me && honors.status(me)),
        host:
          e.live || owner
            ? e.host || people.profile(e.owner).publicName
            : undefined,
        chatVersion: joined ? chatVersion() : undefined,
        chat: joined ? conversation(e, member) : undefined,
        following:
          me &&
          e.live &&
          !!q("SELECT 1 FROM follows WHERE name=? AND event=?").get(me, e.id),
        description: e.description,
        excerpt: owner ? excerpt(e.description) : undefined,
        photo: me ? portraits.id(me) : undefined,
        look: profile?.look,
        title,
        date,
        yearly: !!e.yearly,
        occasion: owner ? e.occasion : undefined,
        needsDate: e.needsDate,
        shopRevision: e.shopRevision,
        live,
        owner,
        unread,
        access:
          member?.access === "blocked"
            ? "blocked"
            : member
              ? "guest"
              : undefined,
        ...shippingState(e, member, owner, people.areFriends),
        friends: owner ? contacts.friends : undefined,
        circles: owner ? contacts.circles : undefined,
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
          ideas: ideas(e, profile),
          taste: { ageBand: profile.ageBand, interest: profile.interest },
          members: e.members
            .filter((m) => m.note)
            .map((m) => ({
              ...requestDetails(m, shippingStatus(e, m, people.areFriends)),
              invitedDirectly: !!m.invitedToChat && m.key === e.invite,
              usedInvite: m.key === e.invite,
            })),
          invite: e.invite,
          address: e.address,
        });
      result.gifts = e.gifts
        .map((g) =>
          describe(g, me, owner, member?.access === "blocked", e.date),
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
      result.identities = people.identities(
        [
          ...(result.friends ?? []),
          ...(result.members ?? []),
          ...(result.missions ?? []),
          ...result.gifts.flatMap((g) => g.team ?? []),
        ].map((person) => (typeof person === "string" ? person : person.name)),
      );
      if (result.chat) {
        result.chat = labelMessages(result.chat);
        for (const gift of result.gifts)
          if (gift.messages) gift.messages = labelMessages(gift.messages);
      }
      return res.json(result);
    }
    if (action === "eventChat") {
      check(joined, "Join this event before sending messages.");
      (e.chat ??= []).push({
        name: me,
        text: field("message", 500),
        created: Date.now(),
      });
      for (const m of e.members)
        if (chatMember(e, m)) notify(m.name, "New event chat message.", "main");
      return save();
    }
    if (owner) {
      switch (action) {
        case "schedule": {
          const date = field("date");
          endOfDay(date);
          check(
            !e.yearly || date >= indiaDate(),
            "Choose today or a later date for a yearly event.",
          );
          e.title = field("title");
          if (b.occasion !== undefined) e.occasion = occasion(b);
          moveEvent(e, date);
          delete e.needsDate;
          break;
        }
        case "repeat":
          check(typeof b.yearly === "boolean", "Check the repeat setting.");
          e.yearly = b.yearly;
          delete e.needsDate;
          advanceEvent(e);
          check(!e.needsDate, "Set the next festival date first.");
          break;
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
            if (m) {
              if (!chatMember(e, m)) m.chatStart = e.chat?.length ?? 0;
              m.invitedToChat = true;
              m.key = e.invite;
            } else
              e.members.push({
                name,
                key: e.invite,
                access: "guest",
                invitedToChat: true,
                chatStart: e.chat?.length ?? 0,
              });
            notify(name, "You have an event invitation.");
          }
          break;
        }
        case "reply": {
          const m = e.members.find((m) => m.name === b.name);
          replyToRequest(
            e,
            m,
            b,
            true,
            field("message", 500),
            shippingNotice,
            people.areFriends,
          );
          break;
        }
        case "host":
        case "publish":
          if (action === "host" || !e.live) {
            if (action === "host" || b.host !== undefined) {
              const name = field("host", 60);
              check(
                !name.includes("@"),
                "Use a public name without an email address.",
              );
              e.host = name;
            }
            check(
              e.host || people.profile(me).publicName,
              "Set a public host name before publishing.",
            );
          }
          if (action === "publish") e.live = !e.live;
          break;
        case "rotate":
          e.invite = id();
          break;
        case "address":
          saveAddress(e, field("address", 500), shippingNotice);
          break;
        case "removeAddress":
          saveAddress(e, "", shippingNotice);
          break;
        case "access":
          reviewRequest(
            e,
            e.members.find((m) => m.name === b.name),
            b,
            shippingNotice,
            people.areFriends,
          );
          break;
        case "deleteWish":
          check(gift && !gift.previousDate, "Wish unavailable.");
          check(
            !gift.solo &&
              !gift.team.length &&
              !gift.renewals?.length &&
              !gift.upi &&
              !gift.purchased &&
              !gift.delivered,
            "This wish has a reservation, pledge or purchase. You can archive it.",
          );
          e.gifts.splice(e.gifts.indexOf(gift), 1);
          e.shopRevision = (e.shopRevision ?? 0) + 1;
          break;
        case "add": {
          const product = await preview(field("link", 2048));
          check(
            row.body === q("SELECT body FROM events WHERE id=?").get(e.id).body,
            "List changed. Refresh and try again.",
          );
          if (b.suggested)
            check(!product.outOfStock, "This gift is out of stock.");
          const key = productKey(product.link);
          check(
            !e.gifts.some((g) => !g.previousDate && productKey(g.link) === key),
            "This gift is already on the list.",
          );
          e.gifts.push({
            ...product,
            checkedAt: Date.now(),
            id: id(),
            team: [],

            messages: [],
          });
          break;
        }
        default:
          updateWish(gift, action, b, field, e.date);
      }
      if (["access", "rotate", "publish"].includes(action)) {
        releaseInaccessible(e);
        for (const m of e.members)
          if (m.access === "blocked" || (!e.live && m.key !== e.invite)) {
            delete m.chatStart;
            delete m.invitedToChat;
          }
      }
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
      requestShipping(
        e,
        member,
        field("note", 300),
        shippingNotice,
        people.areFriends,
      );
      return save();
    }
    if (action === "reply") {
      replyToRequest(
        e,
        member,
        b,
        false,
        field("message", 500),
        shippingNotice,
        people.areFriends,
      );
      return save();
    }
    check(member?.access !== "blocked" && gift, "Request access first.");
    const g = gift;
    const renewal = g.renewals?.find((p) => p.name === me);
    if (action === "declinePledge") {
      check(renewal, "No pledge to decline.");
      g.renewals = g.renewals.filter((p) => p.name !== me);
      return save();
    }
    if (["reserve", "pledge", "change", "confirmPledge"].includes(action)) {
      check(
        e.date >= indiaDate(),
        "This event has ended. New reservations and pledges are closed.",
      );
      check(
        b.eventDate === undefined || b.eventDate === e.date,
        "The event date changed. Refresh before you commit.",
      );
      check(
        !g.archived && !g.purchased && !g.upi && !g.solo,
        "This gift is no longer available.",
      );
      if (action === "reserve") check(!g.team.length, "Group already started.");
      else {
        check(!g.buyer, "The group has a buyer.");
        if (g.deadline)
          check(Date.now() <= endOfDay(g.deadline), "Pledges are closed.");
      }
      if (action === "confirmPledge") check(renewal, "No pledge to confirm.");
      const changed = await shop.refresh(row, e, g);
      if (
        changed ||
        g.outOfStock ||
        (b.price !== undefined && b.price !== g.price)
      )
        return res.status(409).json({
          refresh: true,
          error: g.outOfStock
            ? "This item is out of stock."
            : "The price changed to ₹" +
              g.price +
              ". Review the new price before you commit.",
        });
    }
    if (recordProgress(g, me, action, b, field)) return save();
    if (g.purchased)
      check(["chat", "payment"].includes(action), "Already purchased.");
    if (g.archived)
      check(
        ["chat", "leave", "release"].includes(action) ||
          (g.purchased && action === "payment"),
        "The owner archived this gift.",
      );

    if (action === "release" && g.solo === me) {
      delete g.expiresAt;
      delete g.solo;
      return save();
    }
    check(!g.solo, "Already reserved.");
    if (action === "reserve") {
      check(!g.team.length, "Group already started.");
      delete g.renewals;
      g.solo = me;
      g.expiresAt = Date.now() + 48 * 3600000;
      return save();
    }
    const mine = g.team.find((p) => p.name === me);
    if (["pledge", "change", "confirmPledge"].includes(action)) {
      const input = action === "confirmPledge" ? renewal.amount : b.amount;
      const amount = Number(input);
      if (b.equal) {
        check(
          paise(amount) === splitOffer(g, mine).share,
          "The split changed. Close this form and refresh before pledging.",
        );
      }
      check(
        !g.buyer &&
          (action === "change" ? !!mine : !mine) &&
          /^\d+(\.\d{1,2})?$/.test(String(input)) &&
          amount > 0 &&
          paise(amount) + total(g) - (mine ? paise(mine.amount) : 0) <=
            paise(g.price),
        "Check pledge amount or refresh this list.",
      );
      if (g.renewals) g.renewals = g.renewals.filter((p) => p.name !== me);
      if (mine) {
        mine.amount = amount;
        resetElection(g);
      } else
        g.team.push({ name: me, amount, joinedAtMessage: g.messages.length });
      if (total(g) === paise(g.price)) delete g.renewals;
      return save();
    }
    check(mine, "Join the group first.");
    if (action === "chat")
      g.messages.push({
        name: me,
        text: field("message", 500),
        created: Date.now(),
      });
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
  console.error(
    "Request failed",
    req.method,
    req.path,
    typeof req.body?.action === "string" &&
      /^[a-zA-Z]{1,30}$/.test(req.body.action)
      ? req.body.action
      : "unknown",
    err.status ?? 500,
    err.stack,
  );
  res.status(err.status || 500).json({
    refresh: err.refresh,
    error:
      err.status === 413 && req.path === "/profile-photo"
        ? "Choose a photo of 5 MB or less."
        : err.status === 400
          ? err.message
          : "Request failed. Check the server log.",
  });
});
schedule.dueEvents();
setInterval(schedule.dueEvents, 60000).unref();
async function updatePrices() {
  await shop.checkDue();
  setTimeout(updatePrices, 3600000).unref();
}
app.listen(3548, "127.0.0.1", updatePrices);
