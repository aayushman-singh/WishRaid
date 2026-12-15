import test from "node:test";
import assert from "node:assert/strict";
import { endOfDay, paise } from "./gifting.js";
import { preview } from "./preview.js";
test("The event day ends at midnight in India", () => {
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const deadline = endOfDay(day);
  assert.equal(new Date(deadline).toISOString(), day + "T18:29:59.999Z");
  assert(deadline >= Date.now());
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
