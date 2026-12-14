import test from "node:test";
import assert from "node:assert/strict";
import { preview } from "./preview.js";
test("Apple publishes a product title and an accessible image", async () => {
  const data = await preview("https://www.apple.com/in/airpods-pro/");
  assert.match(data.title, /AirPods/);
  const photo = await fetch(data.image);
  assert.equal(photo.ok, true);
  assert.match(photo.headers.get("content-type"), /^image\//);
  await photo.body.cancel();
});
test("The product importer rejects the application loopback address", async () => {
  await assert.rejects(preview("https://127.0.0.1/"), /public shop/);
});
