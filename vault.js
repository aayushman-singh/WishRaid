import {
  createHmac,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

export function openVault(db, path) {
  db.exec("CREATE TABLE IF NOT EXISTS vault(version INTEGER PRIMARY KEY)");
  const initial = !db.prepare("SELECT version FROM vault").get();
  if (initial && !existsSync(path))
    writeFileSync(path, randomBytes(32), { flag: "wx", mode: 0o600 });
  const key = readFileSync(path);
  if (key.length !== 32) throw Error("Invalid encryption key");
  function seal(id, data) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(Buffer.from(id));
    return Buffer.concat([
      nonce,
      cipher.update(JSON.stringify(data)),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64");
  }
  function read(id, value) {
    const buffer = Buffer.from(value, "base64");
    const cipher = createDecipheriv("aes-256-gcm", key, buffer.subarray(0, 12));
    cipher.setAAD(Buffer.from(id));
    cipher.setAuthTag(buffer.subarray(-16));
    return JSON.parse(
      Buffer.concat([
        cipher.update(buffer.subarray(12, -16)),
        cipher.final(),
      ]).toString(),
    );
  }
  if (initial) {
    db.exec("PRAGMA secure_delete=ON; BEGIN IMMEDIATE");
    try {
      for (const { id, body } of db
        .prepare("SELECT id,body FROM events")
        .all()) {
        db.prepare("UPDATE events SET body=? WHERE id=?").run(
          seal(id, JSON.parse(body)),
          id,
        );
      }
      db.exec("INSERT INTO vault VALUES(1); COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  for (const { id, body } of db.prepare("SELECT id,body FROM events").all())
    read(id, body);
  const identity = (value) =>
    createHmac("sha256", key)
      .update("identity:" + value)
      .digest("hex");
  return { seal, read, identity };
}
