import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const site = "https://wishmallow.aayushman.dev/";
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
  await click(h, "Publish list");
  await h.waitForSelector("[data-action=share]");
  await anon.reload();
  await anon.fill("#search-events", host.toUpperCase());
  await anon.waitForSelector(item);
  assert.equal(await anon.locator(".public-event").count(), 1);
  await anon.locator(item + " a").click();
  await anon.waitForSelector(".eventtitle");
  assert((await anon.locator(".eventtitle").innerText()).includes(host));
  await link(g, "My events");
  await link(g.locator(".event-tabs"), "Public events");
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
  h.once("dialog", (d) => d.accept());
  await click(h, "Make private");
  await h.waitForSelector("[data-action=invite]");
  await g.goto(site + "?view=events&section=following");
  await g.waitForSelector("#results");
  assert.equal(await g.locator(item).count(), 0);
  await anon.goto(site + "?view=events&section=public");
  await anon.waitForSelector("#results");
  assert.equal(await anon.locator(item).count(), 0);
  console.log("Directory PASS");
} finally {
  await browser.close();
}
