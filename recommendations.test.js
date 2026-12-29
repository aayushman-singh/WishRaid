import assert from "node:assert/strict";
import test from "node:test";
import catalog from "./gift-catalog.json" with { type: "json" };
import { interests } from "./public/gift-options.js";
import { productKey } from "./preview.js";

test("Each gift idea has a distinct shop link and a supported interest", () => {
  const links = catalog.map((item) => productKey(item.link));
  assert.equal(new Set(links).size, links.length);
  for (const item of catalog) {
    assert(interests.includes(item.topic));
    assert.equal(new URL(item.image).protocol, "https:");
    assert.equal(new URL(item.link).protocol, "https:");
  }
  assert.deepEqual(
    new Set(catalog.map((item) => item.topic)),
    new Set(interests),
  );
});
