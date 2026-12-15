import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 920 } });
  const name = "items-" + randomUUID().slice(0, 8);
  await p.goto("https://dibsondat.aayushman.dev/");
  await p.locator("[data-action=register]").click();
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await p.locator("[data-op=register] button").click();
  await p.fill("[name=title]", "DibsOnDat sorting check");
  await p.fill("[name=date]", new Date().toISOString().slice(0, 10));
  await p.locator("[data-op=create] button").click();
  await p.waitForSelector("[data-op=add]");
  console.log(name, p.url());
  const cards = p.locator("[data-gift]");
  for (const link of [
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
    "https://www.boat-lifestyle.com/products/airdopes-141",
  ]) {
    const count = await cards.count();
    await p.fill("[name=link]", link);
    await p.locator("[data-op=add] button").click();
    await cards.nth(count).waitFor();
    console.log(await cards.nth(count).getAttribute("data-gift"));
  }
  await cards.first().locator("summary").click();
  await cards.first().locator("select").selectOption("Must have");
  await cards.first().locator("[data-op=edit] button").click();
  await p.waitForSelector(".tier3");
  const important = await cards.first().getAttribute("data-gift");
  await p.selectOption("#sort", "price");
  const prices = await p
    .locator("[data-price]")
    .evaluateAll((nodes) => nodes.map((n) => Number(n.dataset.price)));
  assert(prices[0] < prices[1]);
  await p.selectOption("#sort", "priority");
  assert.equal(await cards.first().getAttribute("data-gift"), important);
  await p.screenshot({ path: "sorted.png", fullPage: true });
  console.log("Inventory PASS", prices);
} finally {
  await browser.close();
}
