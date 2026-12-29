import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { portrait } from "./photos.js";

test("Profile uploads produce square WebP photos without source metadata", async () => {
  const icon = await readFile(
    new URL("public/apple-touch-icon.png", import.meta.url),
  );
  const image = await portrait(icon);
  const { width, height, format, exif, xmp, iptc } =
    await sharp(image).metadata();
  assert.equal(width, 320);
  assert.equal(height, 320);
  assert.equal(format, "webp");
  assert.equal(exif, undefined);
  assert.equal(xmp, undefined);
  assert.equal(iptc, undefined);
});

test("Profile uploads reject SVG files before conversion", async () => {
  const svg = await readFile(new URL("public/mallow.svg", import.meta.url));
  await assert.rejects(portrait(svg), {
    status: 400,
    message: "Choose a JPEG, PNG or WebP photo.",
  });
});
