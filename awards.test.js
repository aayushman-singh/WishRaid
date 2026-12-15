import assert from "node:assert/strict";
import test from "node:test";
import { collection } from "./awards.js";
import { emblem, achievementGrid } from "./public/badges.js";

test("Each badge in the initial collection has distinct artwork", () => {
  const badges = collection([]);
  const images = badges.map(emblem);
  assert.equal(new Set(images).size, 8);
  for (const image of images) {
    assert.match(image, /<svg [^>]*>.*<path /s);
    assert.doesNotMatch(image, /undefined|NaN/);
  }
});

test("Secret badges have silhouettes and no title or goal in the initial collection", () => {
  const badges = collection([]);
  const secrets = badges.filter((b) => b.secret);
  assert.equal(secrets.length, 3);
  for (const badge of secrets) {
    assert(!Object.hasOwn(badge, "name"));
    assert(!Object.hasOwn(badge, "goal"));
    assert.match(emblem(badge), /shadow mystery/);
  }
  assert.equal(
    achievementGrid(badges).match(/<strong>\?\?\?<\/strong>/g).length,
    secrets.length,
  );
});
