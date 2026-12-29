import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { character, names, photoFrame } from "./public/characters.js";

test("Each character choice has a distinct name and image", () => {
  assert.equal(new Set(names).size, 6);
  const images = names.map((name, index) => character(name, index));
  assert.equal(new Set(images).size, names.length);
  for (const image of images) {
    assert.match(image, /^<svg .*<path .*<\/svg>$/s);
    assert.doesNotMatch(image, /undefined|NaN/);
  }
});

test("Each photo frame uses the matching character colours and accessory", () => {
  const frames = names.map((name, index) => photoFrame(index));
  assert.equal(new Set(frames).size, names.length);
  for (const [index, frame] of frames.entries()) {
    const avatar = character(names[index], index);
    assert.doesNotMatch(frame, /undefined|NaN/);
    const accessory = frame.match(
      /<g transform="translate\([^)]+\)">(.*)<\/g>/,
    )[1];
    assert(avatar.includes(accessory));
    for (const colour of frame.matchAll(/fill="(#[0-9a-f]{6})"/g)) {
      assert(avatar.includes(colour[1]), colour[1]);
    }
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

test("The browser can preload each direct app dependency from the homepage", () => {
  const page = readFileSync(
    new URL("public/index.html", import.meta.url),
    "utf8",
  );
  const app = readFileSync(new URL("public/app.js", import.meta.url), "utf8");
  const imports = Array.from(
    app.matchAll(/from "\.\/([^"]+)"/g),
    (match) => match[1],
  );
  const preloads = Array.from(
    page.matchAll(/rel="modulepreload" href="\/([^"]+)"/g),
    (match) => match[1],
  );
  assert.deepEqual(preloads.sort(), imports.sort());
  for (const file of preloads) {
    assert(readFileSync(new URL("public/" + file, import.meta.url)).length > 0);
  }
});
