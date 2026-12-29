import { characterIndex } from "./public/characters.js";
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
  function initializeUsernames() {
    db.exec(`
      CREATE TABLE IF NOT EXISTS usernames(
        username TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS current_username ON usernames(name) WHERE active=1;
      INSERT INTO usernames SELECT name,name,1 FROM users
        WHERE NOT EXISTS (SELECT 1 FROM usernames WHERE usernames.name=users.name AND active=1);
      CREATE TRIGGER IF NOT EXISTS assign_username AFTER INSERT ON users
        BEGIN INSERT INTO usernames VALUES(NEW.name,NEW.name,1); END;
    `);
  }
  function account(username) {
    return q("SELECT name FROM usernames WHERE username=? AND active=1").get(
      username,
    )?.name;
  }
  function username(name) {
    return q("SELECT username FROM usernames WHERE name=? AND active=1").get(
      name,
    ).username;
  }
  function identities(names) {
    return Object.fromEntries(
      [...new Set(names)].map((name) => [
        name,
        { username: username(name), displayName: profile(name).displayName },
      ]),
    );
  }
  function directory(me) {
    const members = [];
    const rows = q(`SELECT usernames.name, profiles.content, usernames.username
      FROM usernames LEFT JOIN profiles ON profiles.name=usernames.name
      WHERE usernames.active=1 AND usernames.name<>? ORDER BY usernames.username`);
    for (const { name, content, username } of rows.iterate(me)) {
      const {
        discoverable,
        displayName,
        look = characterIndex(name),
      } = content === null ? {} : vault.read("profile:" + name, content);
      if (discoverable !== false) members.push({ username, displayName, look });
    }
    return members;
  }
  function available(username, me) {
    const owner = q("SELECT name FROM usernames WHERE username=?").get(
      username,
    );
    check(!owner || owner.name === me, "Username taken.");
  }
  function changeIdentity(me, b, field) {
    const next = field("username", 31).replace(/^@/, "").toLowerCase();
    check(
      /^[a-z0-9_-]{3,30}$/.test(next),
      "Use 3–30 letters, numbers, hyphens or underscores.",
    );
    const displayName = b.displayName === "" ? "" : field("displayName", 40);
    check(!displayName.includes("@"), "Use a display name without @.");
    available(next, me);
    q("UPDATE usernames SET active=0 WHERE name=? AND active=1").run(me);
    q(
      "INSERT INTO usernames VALUES(?,?,1) ON CONFLICT(username) DO UPDATE SET active=1",
    ).run(next, me);
    const data = profile(me);
    if (b.discoverable !== undefined) {
      check(
        typeof b.discoverable === "boolean",
        "Choose whether to appear in Find people.",
      );
      data.discoverable = b.discoverable;
    }
    saveProfile(me, { ...data, displayName });
  }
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
    const name = field("name", 254);
    const target =
      action === "connect"
        ? account(name.replace(/^@/, "").toLowerCase())
        : name;
    check(
      target,
      "No account has that username. Check the spelling with your friend.",
    );
    check(target !== me, "Choose another account.");
    if (action === "direct" || action === "wall") {
      check(friends.includes(target), "Add this friend first.");
      const message = field("message", 500);
      notify(target, { from: me, text: message, wall: action === "wall" });
      notify(me, { to: target, text: message, wall: action === "wall" });
    } else if (action === "connect") {
      check(
        ![...friends, ...incoming, ...outgoing].includes(target),
        "Check your current requests and friends.",
      );
      q("INSERT INTO connections VALUES(?,?,0)").run(me, target);
      notify(target, {
        from: me,
        text: "Friend request received.",
        friendRequest: true,
      });
    } else if (action === "accept") {
      check(incoming.includes(target), "Request unavailable.");
      q("UPDATE connections SET accepted=1 WHERE sender=? AND recipient=?").run(
        target,
        me,
      );
      notify(target, { from: me, text: "Friend request accepted." });
    } else
      q(
        "DELETE FROM connections WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
      ).run(me, target, target, me);
    return true;
  }
  return {
    directory,
    initializeUsernames,
    account,
    username,
    identities,
    available,
    changeIdentity,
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
