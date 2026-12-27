import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const site = "https://wishmallow.xyz";
const browser = await chromium.launch({ channel: "msedge" });
const errors = [];
async function profile(width, age, interest) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(e.message));
  const name = "ideas-" + randomUUID().slice(0, 8);
  console.log(name, age, interest);
  await p.goto(site);
  await p.click("[data-action=register]");
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await p.click("dialog .taste summary");
  await p.selectOption("dialog [name=ageBand]", { index: age });
  await p.selectOption("dialog [name=interest]", interest);
  await p.click("[data-op=register] button");
  await p.waitForSelector("header .tabs");
  return p;
}
async function event(p, preset) {
  await p.goto(site + "/?view=events");
  await p.locator(".presets button").filter({ hasText: preset }).click();
  await p.fill(
    ".create [name=date]",
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  );
  await p.click("[data-op=create] button");
  await p.waitForSelector(".idea");
  const id = new URL(p.url()).searchParams.get("event");
  console.log(
    preset,
    id,
    await p.locator(".idea-grid").first().locator("a").allTextContents(),
  );
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  return id;
}
async function read(p, event, invite) {
  const r = await p.request.post(site + "/api", {
    headers: { Origin: site },
    data: { action: "read", event, invite },
  });
  assert(r.ok());
  return r.json();
}
async function add(p) {
  const card = p.locator(".idea").first();
  const link = await card.locator("a").getAttribute("href");
  const response = p.waitForResponse(
    (r) =>
      r.url() === site + "/api" && r.request().postDataJSON().action === "add",
  );
  await card.locator("button").click();
  const result = await (await response).json();
  assert(result.ok, result.error);
  await p.waitForFunction(
    (link) =>
      ![...document.querySelectorAll(".idea a")].some((a) => a.href === link),
    link,
  );
  const list = await read(p, new URL(p.url()).searchParams.get("event"));
  const gift = list.gifts.find((g) => g.link === link);
  assert(gift?.price > 0);
  console.log("Added", gift.id, gift.price);
}
async function tune(p, interest, reset) {
  await p.click(".taste summary");
  await p.selectOption(".taste [name=interest]", interest);
  if (reset) await p.check(".taste [name=reset]");
  await p.click("[data-op=taste] button");
  await p.waitForSelector(".taste:not([open])");
}
try {
  const a = await profile(1280, 2, "Gaming");
  const b = await profile(390, 4, "Cooking");
  const first = await event(a, "My birthday");
  assert.match(await a.locator(".idea a").first().innerText(), /keyboard/);
  await a.locator(".gift-ideas").scrollIntoViewIfNeeded();
  await a.waitForTimeout(1500);
  await a.locator(".gift-ideas").screenshot({ path: "ideas-birthday.png" });
  await add(a);
  const second = await event(b, "My birthday");
  assert.match(await b.locator(".idea a").first().innerText(), /mixer/);
  const owner = await read(a, first);
  const guest = await read(b, first, owner.invite);
  for (const key of ["ideas", "taste", "profile", "recentTopics"])
    assert(!Object.hasOwn(guest, key));
  await tune(a, "", false);
  const later = await event(a, "My birthday");
  assert.match(await a.locator(".idea a").first().innerText(), /keyboard/);
  assert.equal(
    await a.locator(".idea small").first().innerText(),
    "Past picks",
  );
  await tune(a, "", true);
  assert.match(await a.locator(".idea a").first().innerText(), /headphones/);
  const wedding = await event(b, "Wedding");
  const picks = await b.locator(".idea-grid").first().innerText();
  assert.match(picks, /mixer/);
  assert.match(picks, /refrigerator/);
  assert.match(picks, /washing machine/);
  await b.locator(".gift-ideas").scrollIntoViewIfNeeded();
  await b.waitForTimeout(1200);
  await b.locator(".gift-ideas").screenshot({ path: "ideas-wedding.png" });
  await add(b);
  assert.deepEqual(errors, []);
  console.log("PASS", first, second, later, wedding);
} finally {
  await browser.close();
}
