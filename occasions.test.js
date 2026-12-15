import test from "node:test";
import assert from "node:assert/strict";
import { occasions } from "./public/occasions.js";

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
