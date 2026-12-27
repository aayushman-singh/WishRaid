import { reminders } from "./public/dates.js";
import { check } from "./preview.js";
import { randomUUID } from "node:crypto";

export function community(db, vault) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS profiles(name TEXT PRIMARY KEY,content TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS connections(sender TEXT,recipient TEXT,accepted INTEGER,PRIMARY KEY(sender,recipient));
 CREATE TABLE IF NOT EXISTS inbox(id TEXT PRIMARY KEY,recipient TEXT,created INTEGER,seen INTEGER,content TEXT);
 CREATE INDEX IF NOT EXISTS inbox_owner ON inbox(recipient,created);
 CREATE TABLE IF NOT EXISTS circles(owner TEXT,label TEXT,members TEXT,PRIMARY KEY(owner,label))`);
  const q = (sql) => db.prepare(sql);
  function notify(recipient, content) {
    const id = randomUUID();
    q("INSERT INTO inbox VALUES(?,?,?,0,?)").run(
      id,
      recipient,
      Date.now(),
      vault.seal(id, content),
    );
  }
  function syncReminders(reminders) {
    const existing = new Map(
      q("SELECT id,content FROM inbox WHERE id GLOB 'reminder:*'")
        .all()
        .map((row) => [row.id, row.content]),
    );
    for (const [recipient, key, content] of reminders) {
      const id =
        "reminder:" +
        vault.identity(JSON.stringify(["reminder", recipient, ...key]));
      const current = existing.get(id);
      if (!current) {
        q("INSERT INTO inbox VALUES(?,?,?,0,?)").run(
          id,
          recipient,
          Date.now(),
          vault.seal(id, content),
        );
      } else if (
        JSON.stringify(vault.read(id, current)) !== JSON.stringify(content)
      ) {
        q("UPDATE inbox SET content=? WHERE id=?").run(
          vault.seal(id, content),
          id,
        );
      }
      existing.delete(id);
    }
    for (const id of existing.keys()) q("DELETE FROM inbox WHERE id=?").run(id);
  }
  function profile(name) {
    const row = q("SELECT content FROM profiles WHERE name=?").get(name);
    return row ? vault.read("profile:" + name, row.content) : {};
  }
  function saveProfile(name, data) {
    q("INSERT OR REPLACE INTO profiles VALUES(?,?)").run(
      name,
      vault.seal("profile:" + name, data),
    );
  }
  const accepted = q(
    "SELECT 1 FROM connections WHERE accepted=1 AND ((sender=? AND recipient=?) OR (sender=? AND recipient=?))",
  );
  function areFriends(a, b) {
    return !!accepted.get(a, b, b, a);
  }
  function contacts(me) {
    const friends = [],
      incoming = [],
      outgoing = [];
    for (const row of q(
      "SELECT * FROM connections WHERE sender=? OR recipient=?",
    ).all(me, me)) {
      const sent = row.sender === me;
      const target = sent ? row.recipient : row.sender;
      if (row.accepted) friends.push(target);
      else if (sent) outgoing.push(target);
      else incoming.push(target);
    }
    const circles = q("SELECT label,members FROM circles WHERE owner=?")
      .all(me)
      .map((r) => ({
        label: r.label,
        members: JSON.parse(r.members).filter((n) => friends.includes(n)),
      }));
    return { friends, incoming, outgoing, circles };
  }
  function inbox(me) {
    return q(
      "SELECT * FROM inbox WHERE recipient=? ORDER BY created DESC LIMIT 100",
    )
      .all(me)
      .map((r) => ({
        ...vault.read(r.id, r.content),
        created: r.created,
        seen: !!r.seen,
      }));
  }
  function handle(me, action, b, field) {
    if (action === "profile" || action === "settings") {
      const data = profile(me);
      if (action === "settings") {
        data.nickname = b.nickname === "" ? "" : field("nickname", 30);
        if (b.publicName !== undefined) {
          data.publicName = b.publicName === "" ? "" : field("publicName", 60);
          check(
            !data.publicName.includes("@"),
            "Use a public name without an email address.",
          );
        }
        check(["show", "hide"].includes(b.wall), "Choose a wall setting.");
        data.wall = b.wall;
        for (const [key, rule] of Object.entries(reminders)) {
          if (b[key] === undefined) continue;
          check(
            [-1, ...rule.choices].map(String).includes(String(b[key])),
            "Choose a valid reminder time.",
          );
          (data.reminders ??= {})[key] = Number(b[key]);
        }
      } else {
        const { birthday, look } = b;
        check(
          typeof birthday === "string" &&
            (!birthday ||
              (/^\d\d-\d\d$/.test(birthday) &&
                Number.isFinite(Date.parse("2000-" + birthday)) &&
                new Date("2000-" + birthday).toISOString().slice(5, 10) ===
                  birthday)),
          "Choose a valid month and day.",
        );
        check(
          typeof look === "string" && /^[0-5]$/.test(look),
          "Choose a character.",
        );
        Object.assign(data, { birthday, look: Number(look) });
      }
      saveProfile(me, data);
      return true;
    }
    if (action === "seen") {
      q("UPDATE inbox SET seen=1 WHERE recipient=?").run(me);
      return true;
    }
    if (
      ![
        "connect",
        "accept",
        "disconnect",
        "direct",
        "wall",
        "circle",
        "dropCircle",
      ].includes(action)
    )
      return false;
    const { friends, incoming, outgoing } = contacts(me);
    if (action === "circle" || action === "dropCircle") {
      const label = field("label", 40);
      if (action === "dropCircle")
        q("DELETE FROM circles WHERE owner=? AND label=?").run(me, label);
      else {
        check(
          Array.isArray(b.names) &&
            b.names.length &&
            b.names.every((n) => friends.includes(n)),
          "Choose at least one friend.",
        );
        q("INSERT OR REPLACE INTO circles VALUES(?,?,?)").run(
          me,
          label,
          JSON.stringify([...new Set(b.names)]),
        );
      }
      return true;
    }
    const target = field("name", 254);
    check(target !== me, "Choose another account.");
    if (action === "direct" || action === "wall") {
      check(friends.includes(target), "Add this friend first.");
      const message = field("message", 500);
      notify(target, { from: me, text: message, wall: action === "wall" });
      notify(me, { to: target, text: message, wall: action === "wall" });
    } else if (action === "connect") {
      check(
        q("SELECT 1 FROM users WHERE name=?").get(target),
        "No account with this name.",
      );
      check(
        ![...friends, ...incoming, ...outgoing].includes(target),
        "Check your current requests and friends.",
      );
      q("INSERT INTO connections VALUES(?,?,0)").run(me, target);
      notify(target, { text: me + " sent a friend request." });
    } else if (action === "accept") {
      check(incoming.includes(target), "Request unavailable.");
      q("UPDATE connections SET accepted=1 WHERE sender=? AND recipient=?").run(
        target,
        me,
      );
      notify(target, { text: me + " accepted your friend request." });
    } else
      q(
        "DELETE FROM connections WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
      ).run(me, target, target, me);
    return true;
  }
  return {
    notify,
    syncReminders,
    areFriends,
    contacts,
    inbox,
    handle,
    profile,
    saveProfile,
  };
}
