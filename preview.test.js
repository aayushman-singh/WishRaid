import test from "node:test";
import assert from "node:assert/strict";
import { preview, productKey } from "./preview.js";
test("Apple publishes an INR offer and an accessible image", async () => {
  const data = await preview(
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
  );
  assert(data.price > 0);
  assert.match(data.title, /AirPods/);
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
