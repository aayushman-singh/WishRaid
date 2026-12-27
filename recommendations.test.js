import assert from "node:assert/strict";
import test from "node:test";
import catalog from "./gift-catalog.json" with { type: "json" };
import { interests } from "./public/gift-options.js";
import { preview, productKey } from "./preview.js";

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

test("The shop importer reads rupee prices on the recommended wedding appliances", async () => {
  for (const kind of ["washer", "fridge", "mixer"]) {
    const item = catalog.find((product) => product.kind === kind);
    const product = await preview(item.link);
    assert(product.price > 0);
    assert.equal(productKey(product.link), productKey(item.link));
    assert(product.title.length > 0);
  }
});
