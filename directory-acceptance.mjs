import { privateAfterTest } from "./publication-cleanup.mjs";
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const site = "https://wishmallow.xyz/";
const browser = await chromium.launch({ channel: "msedge" });
async function account(width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const name = "browse-" + randomUUID().slice(0, 8);
  await page.goto(site);
  await page.locator("[data-action=register]").click();
  await page.fill("dialog [name=name]", name);
  await page.fill("dialog [name=password]", randomUUID());
  await page.locator("[data-op=register] button").click();
  await page.waitForSelector(".camp");
  console.log(name);
  return page;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const link = (p, name) => p.getByRole("link", { name, exact: true }).click();
let restorePrivacy;
try {
  const h = await account(1280),
    g = await account(390);
  const host = "Directory check " + randomUUID().slice(0, 8),
    title = "Public search " + randomUUID().slice(0, 8);
  await h.locator(".account summary").click();
  await link(h, "Account settings");
  await h.fill("[name=publicName]", host);
  await click(h, "Save settings");
  await h.getByText("Settings saved").waitFor();
  await link(h, "My events");
  await h.getByRole("button", { name: "Wedding", exact: true }).click();
  await h.fill("[name=title]", title);
  await h.fill(
    "[name=date]",
    new Date(Date.now() + 19800000).toISOString().slice(0, 10),
  );
  await click(h, "Create private list");
  await h.waitForSelector(".addwish");
  const id = new URL(h.url()).searchParams.get("event");
  console.log(id, host);
  const item = '[data-list="' + id + '"]';
  const anon = await browser.newPage();
  await anon.goto(site);
  await anon.locator(".browse").click();
  await anon.waitForSelector("#results");
  assert.equal(await anon.locator(item).count(), 0);
  console.log("Existing listings", await anon.locator(".public-event").count());
  const excerpt = await h.locator(".listing-preview .excerpt").innerText();
  assert(excerpt.length <= 100 && excerpt.includes("married"));
  const code = id.slice(0, 8).toUpperCase();
  assert(
    (await h.locator(".listing-preview .code").innerText()).includes(code),
  );
  restorePrivacy = privateAfterTest(h);
  await click(h, "Publish list");
  await h.waitForSelector("[data-action=share]");
  await anon.reload();
  await anon.fill("#search-events", host.toUpperCase());
  await anon.waitForSelector(item);
  assert.equal(await anon.locator(".public-event").count(), 1);
  assert.equal(await anon.locator(item + " .excerpt").innerText(), excerpt);
  await anon.setViewportSize({ width: 390, height: 400 });
  await anon.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await anon.evaluate(() => document.fonts.ready);
  const rowTop = await anon
    .locator(item)
    .evaluate((el) => el.getBoundingClientRect().top);
  assert(await anon.evaluate(() => scrollY > 0));
  await anon.locator(item + " a").click();
  await anon.waitForSelector(".eventtitle");
  assert((await anon.locator(".eventtitle").innerText()).includes(host));
  await anon.goBack();
  await anon.waitForSelector(item);
  assert.equal(await anon.inputValue("#search-events"), host.toUpperCase());
  await anon.waitForFunction(
    ({ item, rowTop }) =>
      Math.abs(
        document.querySelector(item).getBoundingClientRect().top - rowTop,
      ) < 4,
    { item, rowTop },
  );
  await anon.setViewportSize({ width: 390, height: 844 });
  await anon.fill("#search-events", code);
  assert.equal(await anon.locator(".public-event").count(), 1);
  await anon.locator(item + " button").click();
  await anon.locator("dialog [data-action=register]").click();
  const follower = "follow-" + randomUUID().slice(0, 8);
  await anon.fill("dialog [name=name]", follower);
  await anon.fill("dialog [name=password]", randomUUID());
  await anon.locator("[data-op=register] button").click();
  await anon.waitForSelector(item + " [data-action=follow]:focus");
  console.log("Pending confirmation", follower);
  assert.equal(await anon.inputValue("#search-events"), code);
  await click(anon, "Confirm follow");
  await anon.waitForSelector(item + " [data-action=unfollow]");
  await link(g, "My gifts");
  await link(g, "Browse public events");
  await g.fill("#search-events", title.toLowerCase());
  await g.waitForSelector(item);
  assert.equal(await g.locator(".public-event").count(), 1);
  await g.screenshot({ path: "directory.png" });
  await click(g, "Follow");
  await g.waitForSelector(item + " [data-action=unfollow]");
  await link(g, "Following");
  await g.waitForSelector(item);
  await click(g, "Unfollow");
  await g.waitForSelector(item, { state: "detached" });
  await link(g.locator(".event-tabs"), "Public events");
  await g.locator(item + " [data-action=follow]").click();
  await g.waitForSelector(item + " [data-action=unfollow]");
  await g.locator(item + " a").click();
  await g.waitForSelector(".followbar [data-action=unfollow]");
  await h.getByText("Edit event", { exact: true }).click();
  await h.fill(
    "[data-op=schedule] [name=date]",
    new Date(Date.now() + 19800000 - 86400000).toISOString().slice(0, 10),
  );
  await click(h, "Save event");
  await h.getByText("Event saved").waitFor();
  await g.locator(".event-ended").waitFor();
  await anon.reload();
  await anon.waitForSelector("#results");
  assert(!(await anon.isChecked("#include-past")));
  assert.equal(await anon.locator(item).count(), 0);
  await anon.check("#include-past");
  await anon.waitForSelector(item);
  await anon.locator(item + " a").click();
  await anon.waitForSelector(".event-ended");
  await anon.goBack();
  await anon.waitForSelector(item);
  assert(await anon.isChecked("#include-past"));
  await click(h, "Make private");
  await h.click("#decision [value=approve]");
  await h.waitForSelector("[data-action=invite]");
  await g.getByText("This list is private.", { exact: true }).waitFor();
  assert.equal(await g.locator(".eventtitle").count(), 0);
  await g.goto(site + "?view=events&section=following");
  await g.waitForSelector("#results");
  await g.check("#include-past");
  assert.equal(await g.locator(item).count(), 0);
  const visitor = await browser.newPage();
  await visitor.goto(site + "?view=events&section=public");
  await visitor.waitForSelector("#results");
  await visitor.check("#include-past");
  assert.equal(await visitor.locator(item).count(), 0);
  console.log("Directory PASS");
} finally {
  try {
    await restorePrivacy?.();
  } finally {
    await browser.close();
  }
}
