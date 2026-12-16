import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { character, names } from "./public/characters.js";

test("Each character choice has a distinct name and image", () => {
  assert.equal(new Set(names).size, 6);
  const images = names.map((name, index) => character(name, index));
  assert.equal(new Set(images).size, names.length);
  for (const image of images) {
    assert.match(image, /^<svg .*<path .*<\/svg>$/s);
    assert.doesNotMatch(image, /undefined|NaN/);
  }
});

test("The home page and badge pages use the same Wishmallow icons", () => {
  for (const file of ["public/index.html", "server.js"]) {
    const page = readFileSync(new URL(file, import.meta.url), "utf8");
    assert(page.includes('rel="icon" href="/mallow.svg"'));
    assert(
      page.includes('rel="apple-touch-icon" href="/apple-touch-icon.png"'),
    );
  }
  const touch = readFileSync(
    new URL("public/apple-touch-icon.png", import.meta.url),
  );
  assert.equal(touch.readUInt32BE(16), 180);
  assert.equal(touch.readUInt32BE(20), 180);
});
