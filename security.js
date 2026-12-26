import { createHash, randomBytes } from "node:crypto";
import { check } from "./preview.js";

const day = 86400000;
export const idle = 30 * 60000;
const digest = (value) => createHash("sha256").update(value).digest("hex");
const handle = () => "mallow-" + randomBytes(8).toString("hex");

export function security(db, vault) {
  const q = (sql) => db.prepare(sql);
  function atomic(work) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  db.exec(
    "PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS google_accounts(subject TEXT UNIQUE, legacy TEXT UNIQUE, name TEXT PRIMARY KEY)",
  );
  atomic(() => {
    if (
      !q("PRAGMA table_info(sessions)")
        .all()
        .some((c) => c.name === "active")
    ) {
      db.exec("ALTER TABLE sessions ADD COLUMN active INTEGER");
      for (const { token } of q("SELECT token FROM sessions").all())
        q("UPDATE sessions SET token=?,active=? WHERE token=?").run(
          digest(token),
          Date.now(),
          token,
        );
    }
    const aliases = new Map();
    for (const { name } of q(
      "SELECT name FROM users WHERE hash IS NULL AND instr(name,'@')>0",
    ).all()) {
      check(
        name.toLowerCase().endsWith("@gmail.com"),
        "Google account requires verified migration.",
      );
      const alias = handle();
      aliases.set(name, alias);
      q("INSERT INTO google_accounts(legacy,name) VALUES(?,?)").run(
        vault.identity(name.toLowerCase()),
        alias,
      );
      for (const [table, prefix] of [
        ["profiles", "profile:"],
        ["awards", "awards:"],
      ]) {
        const row = q(`SELECT content FROM ${table} WHERE name=?`).get(name);
        if (row)
          q(`UPDATE ${table} SET content=?, name=? WHERE name=?`).run(
            vault.seal(prefix + alias, vault.read(prefix + name, row.content)),
            alias,
            name,
          );
      }
      for (const [table, column] of [
        ["users", "name"],
        ["sessions", "name"],
        ["follows", "name"],
        ["connections", "sender"],
        ["connections", "recipient"],
        ["inbox", "recipient"],
        ["circles", "owner"],
      ])
        q(`UPDATE ${table} SET ${column}=? WHERE ${column}=?`).run(alias, name);
    }
    if (!aliases.size) return;
    for (const row of q("SELECT rowid,members FROM circles").all())
      q("UPDATE circles SET members=? WHERE rowid=?").run(
        JSON.stringify(JSON.parse(row.members).map((n) => aliases.get(n) ?? n)),
        row.rowid,
      );
    for (const [table, column] of [
      ["events", "body"],
      ["inbox", "content"],
    ]) {
      for (const row of q(`SELECT id,${column} FROM ${table}`).all()) {
        const data = vault.read(row.id, row[column]);
        const before = JSON.stringify(data);
        const updated = JSON.stringify(data, (k, v) =>
          ["name", "from", "to", "owner", "vote", "buyer", "solo"].includes(
            k,
          ) && aliases.has(v)
            ? aliases.get(v)
            : v,
        );
        const result = JSON.parse(updated);
        if (table === "inbox" && !result.from && !result.to)
          for (const [name, alias] of aliases)
            for (const end of [
              " sent a friend request.",
              " accepted your friend request.",
            ])
              if (result.text === name + end) result.text = alias + end;
        if (JSON.stringify(result) !== before)
          q(`UPDATE ${table} SET ${column}=? WHERE id=?`).run(
            vault.seal(row.id, result),
            row.id,
          );
      }
    }
    console.info("Migrated Google accounts", aliases.size);
  });
  function googleAccount(p) {
    check(p.email_verified && p.sub && p.email, "Verify your Google email.");
    const subject = vault.identity("sub:" + p.sub);
    return atomic(() => {
      const account = q("SELECT name FROM google_accounts WHERE subject=?").get(
        subject,
      );
      if (account) return account.name;
      if (p.email.toLowerCase().endsWith("@gmail.com")) {
        const legacy = vault.identity(p.email.toLowerCase());
        const old = q("SELECT name FROM google_accounts WHERE legacy=?").get(
          legacy,
        );
        if (old) {
          q(
            "UPDATE google_accounts SET subject=?,legacy=NULL WHERE legacy=?",
          ).run(subject, legacy);
          return old.name;
        }
      }
      const name = handle();
      q("INSERT INTO users(name) VALUES(?)").run(name);
      q("INSERT INTO google_accounts(subject,name) VALUES(?,?)").run(
        subject,
        name,
      );
      return name;
    });
  }
  function session(token, action) {
    if (!token) return;
    const now = Date.now(),
      key = digest(token);
    const row = q(
      "SELECT name,active FROM sessions WHERE token=? AND expires>? AND active>?",
    ).get(key, now, now - idle);
    if (
      row &&
      action !== "conversation" &&
      action !== "claimBadges" &&
      action !== "watch"
    )
      q("UPDATE sessions SET active=? WHERE token=?").run(now, key);
    return row?.name;
  }
  function issue(name, previous) {
    const token = randomBytes(32).toString("hex");
    atomic(() => {
      revoke(previous);
      q("INSERT INTO sessions(token,name,expires,active) VALUES(?,?,?,?)").run(
        digest(token),
        name,
        Date.now() + 7 * day,
        Date.now(),
      );
    });
    return token;
  }
  function revoke(token) {
    q("DELETE FROM sessions WHERE token=?").run(digest(token));
  }
  function cleanup() {
    const now = Date.now();
    const { changes } = q(
      "DELETE FROM sessions WHERE expires<=? OR active<=?",
    ).run(now, now - idle);
    if (changes) console.info("Expired sessions removed", changes);
  }
  function prune() {
    atomic(() => {
      for (const row of q("SELECT id,body FROM events").all()) {
        const event = vault.read(row.id, row.body);
        if (trimChat(event))
          q("UPDATE events SET body=? WHERE id=?").run(
            vault.seal(row.id, event),
            row.id,
          );
      }
    });
  }
  prune();
  setInterval(prune, day).unref();
  cleanup();
  setInterval(cleanup, 600000).unref();
  return { googleAccount, session, issue, revoke };
}

export function trimChat(event) {
  let changed = false;
  const now = Date.now();
  function trim(messages, participants, field) {
    if (!messages?.length) return;
    const excess = Math.max(0, messages.length - 500);
    const removed = [0];
    let keep = 0;
    for (const [i, m] of messages.entries()) {
      if (!m.created && !m.expires) {
        m.expires = now + 90 * day;
        changed = true;
      }
      if (i >= excess && (m.expires ?? m.created + 90 * day) > now)
        messages[keep++] = m;
      removed.push(i + 1 - keep);
    }
    const remove = messages.length - keep;
    if (!remove) return;
    messages.length = keep;
    for (const p of participants)
      if (p[field] != null) p[field] -= removed[p[field]];
    changed = true;
  }
  trim(event.chat, event.members, "chatStart");
  for (const g of event.gifts) trim(g.messages, g.team, "joinedAtMessage");
  if (changed) event.chatRevision = (event.chatRevision ?? 0) + 1;
  return changed;
}
