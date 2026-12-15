export const catalog = [
  ["Wish maker", "Add your first wish."],
  ["Team player", "Pledge to a group gift."],
  ["Party leader", "Become the group buyer."],
  ["Gift courier", "Help deliver a gift."],
  ["Treasure trove", "Have three active wishes on one list."],
  ["First dibs", "Reserve a gift on your own.", true],
  ["High five", "Join a gift with five contributors.", true],
  ["Heartfelt", "Send a thank-you card.", true],
];
export function collection(earned) {
  return catalog.map(([name, goal, secret], id) => {
    const won = earned.includes(id);
    return secret && !won ? { id, won, secret: true } : { id, won, name, goal };
  });
}
export function awards(db, vault) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS awards(name TEXT PRIMARY KEY,content TEXT NOT NULL)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS badge_links(id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL)",
  );
  const register = db.prepare(
    "INSERT OR IGNORE INTO badge_links(id,code) VALUES(?,?)",
  );
  const codes = catalog.map((_, i) => {
    register.run(i, crypto.randomUUID());
    return db.prepare("SELECT code FROM badge_links WHERE id=?").get(i).code;
  });
  function shared(code) {
    const id = codes.indexOf(code);
    return id < 0 ? null : { id, name: catalog[id][0] };
  }
  function display(earned) {
    return collection(earned).map((b) =>
      b.won ? { ...b, path: "/badge/" + codes[b.id] } : b,
    );
  }
  const get = db.prepare("SELECT content FROM awards WHERE name=?");
  const put = db.prepare("INSERT OR REPLACE INTO awards VALUES (?,?)");
  function read(name) {
    const row = get.get(name);
    return row
      ? vault.read("awards:" + name, row.content)
      : { earned: [], pending: [] };
  }
  function write(name, record) {
    put.run(name, vault.seal("awards:" + name, record));
  }
  function record(event, historical = false) {
    const changes = new Map();
    function grant(name, id) {
      if (!changes.has(name)) changes.set(name, read(name));
      const data = changes.get(name);
      if (data.earned.includes(id)) return;
      data.earned.push(id);
      if (!historical || id >= 4) data.pending.push(id);
      write(name, data);
    }
    if (event.gifts.length) grant(event.owner, 0);
    if (event.gifts.filter((g) => !g.archived).length >= 3)
      grant(event.owner, 4);
    for (const gift of event.gifts) {
      if (gift.solo) grant(gift.solo, 5);
      if (gift.buyer) grant(gift.buyer, 2);
      if (gift.thanks) grant(event.owner, 7);
      for (const player of gift.team) {
        grant(player.name, 1);
        if (gift.team.length >= 5) grant(player.name, 6);
        if (gift.delivered) grant(player.name, 3);
      }
      if (gift.solo && gift.delivered) grant(gift.solo, 3);
    }
  }
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const row of db.prepare("SELECT id,body FROM events").all())
      record(vault.read(row.id, row.body), true);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  function status(name, full = false) {
    const { earned, pending } = read(name);
    return {
      badges: full ? display(earned) : undefined,
      hasAwards: pending.length > 0,
    };
  }
  function claim(name) {
    const data = read(name);
    if (!data.pending.length) return { more: false };
    const id = data.pending.shift();
    write(name, data);
    return {
      badge: display(data.earned)[id],
      more: data.pending.length > 0,
    };
  }
  return { record, status, claim, shared };
}
