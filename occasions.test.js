import { annualPreset, festivalNames, nextFestival } from "./public/dates.js";
import test from "node:test";
import assert from "node:assert/strict";
import { occasions, excerpt } from "./public/occasions.js";

test("Preset titles and descriptions fit the event form", () => {
  const descriptions = new Set();
  for (const [title, description] of Object.entries(occasions)) {
    assert(title.trim() && title.length <= 120);
    assert(description.trim() && description.length <= 2000, title);
    assert(!descriptions.has(description), title);
    descriptions.add(description);
  }
  for (const title of [
    "My birthday",
    "Wedding",
    "Anniversary",
    "Valentine’s Day",
    "Diwali",
  ]) {
    assert(Object.hasOwn(occasions, title), title);
  }
});

test("Public previews keep preset wording and fit the directory", () => {
  for (const [title, description] of Object.entries(occasions)) {
    const preview = excerpt(description);
    assert(preview.length > 0 && Array.from(preview).length <= 100, title);
    const text = preview.replace(/…$/, "");
    assert(description.startsWith(text), title);
    assert(text === description || description[text.length] === " ", title);
  }
  assert.equal(excerpt(), "");
});

test("The event form repeats birthdays, anniversaries and festival presets", () => {
  const presets = Object.keys(occasions);
  assert.deepEqual(presets.filter(annualPreset), [
    "My birthday",
    "Anniversary",
    ...presets.slice(presets.indexOf("Valentine’s Day")),
  ]);
  for (const name of festivalNames) assert(Object.hasOwn(occasions, name));
});

test("The India calendar includes today and changes the date each year", () => {
  assert.equal(nextFestival("Diwali", "2026-11-08"), "2026-11-08");
  assert.equal(nextFestival("Diwali", "2026-11-09"), "2027-10-29");
  assert.equal(nextFestival("Holi", "2026-12-26"), "2027-03-22");
  assert.equal(nextFestival("Christmas", "2026-12-26"), "2027-12-25");
  assert.equal(nextFestival("New Year", "2026-12-26"), "2027-01-01");
  assert.equal(nextFestival("Mother’s Day", "2026-12-26"), "2027-05-09");
  assert.equal(nextFestival("Father’s Day", "2026-12-26"), "2027-06-20");
  assert.equal(nextFestival("Friendship Day", "2026-12-26"), "2027-08-01");
  assert.equal(nextFestival("Eid", "2033-01-04"), "2033-12-24");
  assert.equal(nextFestival("Pongal", "2030-01-01"), "2030-01-14");
});

test("The calendar does not invent a date outside the published range", () => {
  for (const name of [
    "Pongal",
    "Onam",
    "Holi",
    "Raksha Bandhan",
    "Diwali",
    "Eid",
  ]) {
    for (let year = 2026; year <= 2035; year++) {
      const d = nextFestival(name, year + "-01-01");
      assert.equal(new Date(d).toISOString().slice(0, 10), d);
      assert(d.startsWith(String(year)));
    }
    assert.equal(nextFestival(name, "2036-01-01"), null);
  }
  assert.throws(() => nextFestival("Wedding", "2026-12-26"), /festival/);
});
