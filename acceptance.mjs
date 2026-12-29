import { privateAfterTest } from "./publication-cleanup.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const site = "https://wishmallow.xyz";
const browser = await chromium.launch({ channel: "msedge" });
const click = (p, text) =>
  p.getByRole("button", { name: text, exact: true }).click();
const fill = (p, k, v) => p.locator('[name="' + k + '"]').fill(v);
const see = (p, text) => p.getByText(text, { exact: false }).first().waitFor();
async function account() {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(30000);
  p.on("pageerror", console.error);
  await p.goto(site);
  await click(p, "Create my event");
  const name = "accept-" + randomUUID().slice(0, 10);
  await fill(p, "name", name);
  await fill(p, "password", randomUUID());
  await p.frameLocator("aside iframe").getByRole("button").waitFor();
  await click(p, "Create account");
  await see(p, "Achievements");
  console.log(name);
  return p;
}
let restorePrivacy;
try {
  const a = await account();
  await a.getByRole("link", { name: "My events" }).click();
  await a.getByRole("button", { name: "Wedding" }).click();
  const description = await a.inputValue("textarea[name=description]");
  assert(description.includes("married"));
  await fill(a, "title", "Wishmallow acceptance");
  await fill(
    a,
    "date",
    new Date(Date.now() + 19800000).toISOString().slice(0, 10),
  );
  await click(a, "Create private list");
  await a.waitForSelector("[data-op=add]");
  console.log(a.url());
  assert.equal(await a.locator("[name=price]").count(), 0);
  await fill(a, "link", "https://www.apple.com/in/airpods-pro/");
  await click(a, "Import gift");
  await see(a, "No price found");
  assert.equal(await a.locator("[data-gift]").count(), 0);
  await fill(
    a,
    "link",
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
  );
  await click(a, "Import gift");
  await see(a, "AirPods Pro");
  console.log(await a.locator("article").getAttribute("data-gift"));
  const price = Number(
    await a.locator("[data-price]").getAttribute("data-price"),
  );
  assert(price > 0);
  console.log("Imported INR", price);
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await fill(
    a,
    "link",
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
  );
  await click(a, "Import gift");
  await see(a, "This gift is already on the list.");
  assert.equal(await a.locator("[data-gift]").count(), 1);
  await a.getByText("Edit wish", { exact: true }).click();
  await a.selectOption("[name=priority]", "Must have");
  await a.fill("[name=note]", "Wishmallow wishlist acceptance");
  await click(a, "Save wish");
  await a.locator("[data-gift] > p").filter({ hasText: "Must have" }).waitFor();
  await a.getByText("Edit wish", { exact: true }).click();
  await click(a, "Archive wish");
  await a.click("#decision [value=approve]");
  await see(a, "Archived by owner");
  await a.getByText("Edit wish", { exact: true }).click();
  await click(a, "Restore wish");
  await see(a, "Wishlist · 1");
  const b = await account(),
    c = await account();
  const publicPage = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await publicPage.goto(a.url());
  await see(publicPage, "This list is private");
  assert(!(await publicPage.locator("body").innerText()).includes(description));
  await a.bringToFront();
  await a.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await click(a, "Copy private invite");
  await see(a, "Link copied");
  const url = await a.evaluate(() => navigator.clipboard.readText());
  assert(url.startsWith(a.url() + "#"));
  await b.goto(url.replace(site, "https://wishmallow.aayushman.dev"));
  assert(b.url() === url, "The redirect must keep the private invite.");
  await see(b, "Reserve solo");
  await see(b, description);
  assert.equal(await b.locator("[data-op=description]").count(), 0);
  restorePrivacy = privateAfterTest(a);
  await click(a, "Publish list");
  await a.fill("dialog [name=host]", "Wishmallow acceptance");
  await click(a, "Publish with this name");
  await see(a, "Copy public link");
  const opened = Date.now();
  await publicPage.goto(a.url());
  await see(publicPage, "AirPods Pro");
  await publicPage.screenshot({ path: "inventory.png" });
  const start = Date.now();
  await click(publicPage, "Sign in to reserve");
  await publicPage.locator('dialog [data-action="register"]').click();
  const newGuest = "guest-" + randomUUID().slice(0, 9);
  console.log(newGuest);
  await fill(publicPage, "name", newGuest);
  await fill(publicPage, "password", randomUUID());
  await publicPage.frameLocator("aside iframe").getByRole("button").waitFor();
  await click(publicPage, "Create account");
  await publicPage.locator(".picked [data-action=reserve]").waitFor();
  await click(publicPage, "Reserve solo");
  await see(publicPage, "Reserved until");
  console.log(
    "Account creation and reservation in ms",
    Date.now() - start,
    "from navigation",
    Date.now() - opened,
  );
  await click(publicPage, "Release reservation");
  await see(publicPage, "Reserve solo");
  await c.goto(a.url());
  await see(c, "Reserve solo");
  await click(b, "Reserve solo");
  await see(b, "Release reservation");
  await see(b, "Reserved until");
  await see(b, "Wishmallow wishlist acceptance");
  await click(b, "Mark purchased");
  await b.click("#decision [value=cancel]");
  await c.reload();
  await see(c, "Reserved");
  await click(b, "Release reservation");
  await see(b, "Reserve solo");
  for (const p of [b, c]) {
    await p.reload();
    await p.getByText("Pitch in", { exact: true }).click();
    const amount = (
      p === b
        ? Math.floor(price / 2) + 0.25
        : price - Math.floor(price / 2) - 0.25
    ).toFixed(2);
    if (p === b) {
      await p.getByText("Split equally", { exact: true }).click();
      assert.equal(await p.isEditable("dialog [name=amount]"), false);
      assert.equal(
        Number(await p.inputValue("[data-op=pledge] [name=amount]")),
        Math.ceil(price * 50) / 100,
      );
      await p.uncheck("dialog [name=equal]");
    }
    await p.fill("[data-op=pledge] [name=amount]", amount);
    const field = p.locator("[data-op=pledge] [name=amount]");
    await field.hover();
    await p.mouse.wheel(0, 150);
    assert.equal(await field.inputValue(), amount);
    await click(p, "Pledge");
    await see(p, "Group chat");
    await p.locator(".contributor .sprite").first().waitFor();
  }
  await click(c, "Volunteer to buy");
  await see(c, "Pass");
  await b.reload();
  await click(b, "Volunteer to buy");
  await see(b, "Vote for");
  await c.reload();
  await c.locator("[data-action=vote]").last().click();
  await c
    .locator("[data-action=vote]")
    .last()
    .filter({ hasText: "· 1" })
    .waitFor();
  await b.reload();
  await b.locator("[data-action=vote]").first().click();
  await b
    .locator("[data-action=vote]")
    .first()
    .filter({ hasText: "· 1" })
    .waitFor();
  await b.locator("[data-action=vote]").last().click();
  await see(b, "Buyer ·");
  await c.reload();
  await see(c, "Share with group");
  await click(c, "Share with group");
  await see(c, "Enter bank details or a UPI ID.");
  await a.reload();
  await see(a, "AirPods Pro");
  assert(
    !(await a
      .locator("article[data-gift]")
      .innerText()
      .then((t) => /votes|Reserved|pledged/.test(t))),
  );
  assert.equal(await a.locator("section details article").count(), 0);
  await click(c, "Ask for shipping details");
  await fill(c, "note", "Wishmallow shipping access check");
  await click(c, "Request shipping details");
  await see(c, "Request sent");
  await a.reload();
  await a.getByText("Event access and shipping").click();
  await see(a, "Wishmallow shipping access check");
  await a.fill("[data-op=reply] [name=message]", "Private request check");
  await click(a, "Reply privately");
  await see(a, "Private request check");
  await c.reload();
  await click(c, "Pending approval");
  await see(c, "Private request check");
  assert.equal(await a.locator('[data-access="approved"]').count(), 0);
  await click(a, "Deny address");
  await see(a, "Address denied");
  await see(c, "Address denied");
  assert.equal(await c.locator('[data-action="showAddress"]').count(), 0);
  await click(a, "Make private");
  await a.click("#decision [value=approve]");
  await see(a, "Publish list");
  await publicPage.reload();
  await see(publicPage, "This list is private");
  console.log("PASS");
} finally {
  try {
    await restorePrivacy?.();
  } finally {
    await browser.close();
  }
}
