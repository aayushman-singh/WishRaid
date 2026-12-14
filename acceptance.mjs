import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const site = "https://dibsondat.aayushman.dev";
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
  await click(p, "Start my list　 ›");
  const name = "accept-" + randomUUID().slice(0, 10);
  await fill(p, "name", name);
  await fill(p, "password", randomUUID());
  await click(p, "Create account");
  await see(p, "New party");
  console.log(name);
  return p;
}
try {
  const a = await account();
  await fill(a, "title", "DibsOnDat acceptance");
  await fill(a, "date", new Date().toISOString().slice(0, 10));
  await click(a, "Create private list");
  await see(a, "Add a wish");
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
  const b = await account(),
    c = await account();
  const publicPage = await browser.newPage();
  await publicPage.goto(a.url());
  await see(publicPage, "This list is private");
  await a.bringToFront();
  await a.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await click(a, "Copy private invite");
  await see(a, "Link copied");
  const url = await a.evaluate(() => navigator.clipboard.readText());
  assert(url.startsWith(a.url() + "#"));
  await b.goto(url);
  await see(b, "Reserve solo");
  await click(a, "Publish list");
  await see(a, "Copy public link");
  await publicPage.reload();
  await see(publicPage, "AirPods Pro");
  await c.goto(a.url());
  await see(c, "Reserve solo");
  await click(b, "Reserve solo");
  await see(b, "Release reservation");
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
    await fill(p, "amount", amount);
    const field = p.locator("[name=amount]");
    await field.hover();
    await p.mouse.wheel(0, 150);
    assert.equal(await field.inputValue(), amount);
    await click(p, "Pledge");
    await see(p, "Group chat");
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
  assert.equal(await a.locator("details article").count(), 0);
  await fill(c, "note", "DibsOnDat shipping access check");
  await click(c, "Request shipping details");
  await see(c, "Request sent");
  await a.reload();
  await a.locator("summary").click();
  await see(a, "DibsOnDat shipping access check");
  await click(a, "Add friend");
  await see(a, "· friend");
  a.once("dialog", (d) => d.accept());
  await click(a, "Make private");
  await see(a, "Publish list");
  await publicPage.reload();
  await see(publicPage, "This list is private");
  console.log("PASS");
} finally {
  await browser.close();
}
