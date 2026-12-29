import test from "node:test";
import { paise } from "./gifting.js";
import catalog from "./gift-catalog.json" with { type: "json" };
import assert from "node:assert/strict";
import { giftName, shopName } from "./public/products.js";
import { preview, productKey } from "./preview.js";
test("Apple publishes an INR offer and an accessible image", async () => {
  const data = await preview(
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
  );
  assert(data.price > 0);
  assert.match(data.title, /AirPods/);
  assert.equal(shopName(data.link), "apple.com");
  if (Array.from(data.title).length <= 48)
    assert.equal(giftName(data.title), data.title);
  const photo = await fetch(data.image);
  assert.equal(photo.ok, true);
  assert.match(photo.headers.get("content-type"), /^image\//);
  await photo.body.cancel();
});
test("The product importer rejects the application loopback address", async () => {
  await assert.rejects(preview("https://127.0.0.1/"), /public shop/);
});

test("An Apple overview page without an offer cannot create a target", async () => {
  await assert.rejects(
    preview("https://www.apple.com/in/airpods-pro/"),
    /No price found/,
  );
});
test("boAt provides a price and a secure product photo", async () => {
  const product = await preview(
    "https://www.boat-lifestyle.com/products/airdopes-141",
  );
  assert.match(product.title, /Airdopes 141/);
  assert.equal(new URL(product.image).protocol, "https:");
  assert(product.price > 0);
});

test("Amazon India identifies the same item in a full and short product URL", async () => {
  const full =
    "https://www.amazon.in/Maybelline-Matte-Poreless-Liquid-Foundation/dp/B07L3PBX8W";
  const short = "https://www.amazon.in/dp/B07L3PBX8W";
  assert.equal(productKey(full), productKey(short));
  assert.notEqual(
    productKey(full),
    productKey("https://www.amazon.in/dp/B0D9VMXFRL"),
  );
});
test("Blinkit publishes an INR offer for Amul chocolate", async () => {
  const product = await preview("https://blinkit.com/prn/x/prid/541457");
  assert.match(product.title, /Amul/i);
  assert(product.price > 0);
});

test("The Amazon gift label keeps the model and fits a short card", async () => {
  const product = await preview("https://www.amazon.in/dp/B09XS7JWHH");
  const label = giftName(product.title);
  assert.equal(shopName(product.link), "Amazon");
  assert.match(label, /WH-1000XM5/i);
  assert(Array.from(label).length <= 48);
  if (product.title.length > 48) {
    assert(label.endsWith("\u2026"));
    assert(product.title.startsWith(label.slice(0, -1) + " "));
  }
});

test("A shop price can split into five shares without losing a paisa", async () => {
  const item = await preview(
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
  );
  const share = Math.floor(paise(item.price) / 5);
  assert.equal(
    4 * share + paise(item.price - (4 * share) / 100),
    paise(item.price),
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
