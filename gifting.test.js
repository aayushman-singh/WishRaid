import { indiaDate, nextAnnualDate } from "./public/dates.js";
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

test("An annual event stays current through its event day in India", () => {
  const today = indiaDate();
  assert.equal(nextAnnualDate(today.slice(5)), today);
});

test("An annual date uses the nearest valid occurrence after yesterday", () => {
  const today = indiaDate();
  const yesterday = new Date(Date.parse(today) - 86400000)
    .toISOString()
    .slice(5, 10);
  const next = nextAnnualDate(yesterday);
  assert(next >= today);
  assert.equal(next.slice(5), yesterday);
  if (yesterday !== "02-29")
    assert(Date.parse(next) - Date.parse(today) <= 365 * 86400000);
});

test("Leap day repeats on the next valid leap day", () => {
  const next = nextAnnualDate("02-29");
  assert.equal(new Date(next).toISOString().slice(5, 10), "02-29");
  assert(next >= indiaDate());
  for (
    let year = Number(indiaDate().slice(0, 4));
    year < Number(next.slice(0, 4));
    year++
  ) {
    const last = new Date(Date.UTC(year, 2, 0)).toISOString().slice(0, 10);
    assert(last < indiaDate() || last.endsWith("02-28"));
  }
});
