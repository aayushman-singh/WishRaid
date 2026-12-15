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
