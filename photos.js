import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { check } from "./preview.js";

export async function portrait(bytes) {
  const header = bytes.subarray(0, 12);
  check(
    header.toString("hex").startsWith("ffd8ff") ||
      header.toString("hex").startsWith("89504e470d0a1a0a") ||
      (header.toString("ascii", 0, 4) === "RIFF" &&
        header.toString("ascii", 8, 12) === "WEBP"),
    "Choose a JPEG, PNG or WebP photo.",
  );
  try {
    const image = sharp(bytes, {
      limitInputPixels: 32000000,
      autoOrient: true,
    });
    const metadata = await image.metadata();
    check(
      ["jpeg", "png", "webp"].includes(metadata.format) &&
        !(metadata.pages > 1),
      "Choose a still JPEG, PNG or WebP photo.",
    );
    return await image
      .resize(320, 320, { fit: "cover" })
      .webp({ quality: 85 })
      .toBuffer();
  } catch (error) {
    if (error.status === 400) throw error;
    console.error("Profile photo conversion failed", bytes.length, error);
    check(
      false,
      "Cannot read the photo. Choose a valid image up to 32 megapixels.",
    );
  }
}

export function photos(db, vault, areFriends) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS photos(name TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, content TEXT NOT NULL)",
  );
  const find = db.prepare("SELECT id FROM photos WHERE name=?");
  const owner = db.prepare("SELECT name FROM photos WHERE id=?");
  const read = db.prepare("SELECT content FROM photos WHERE id=?");
  const save = db.prepare("INSERT OR REPLACE INTO photos VALUES(?,?,?)");
  const remove = db.prepare("DELETE FROM photos WHERE name=?");
  return {
    id(name) {
      return find.get(name)?.id;
    },
    get(viewer, id) {
      const name = owner.get(id)?.name;
      if (!name || (viewer !== name && !areFriends(viewer, name))) return null;
      return Buffer.from(
        vault.read("photo:" + id, read.get(id).content),
        "base64",
      );
    },
    save(name, bytes) {
      const id = randomUUID();
      save.run(name, id, vault.seal("photo:" + id, bytes.toString("base64")));
    },
    remove(name) {
      check(remove.run(name).changes, "This photo has already been removed.");
    },
  };
}
