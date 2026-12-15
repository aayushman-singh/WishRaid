import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const site = "https://dibsondat.aayushman.dev/";
const browser = await chromium.launch({ channel: "msedge" });
async function account(width, motion) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: motion,
  });
  const name = "badge-" + randomUUID().slice(0, 8);
  await page.goto(site);
  await page.locator("[data-action=register]").click();
  await page.fill("dialog [name=name]", name);
  await page.fill("dialog [name=password]", randomUUID());
  await page.locator("[data-op=register] button").click();
  await page.waitForSelector(".medal");
  console.log(name);
  assert.equal(await page.locator(".medal").count(), 8);
  assert.equal(await page.locator(".medal .shadow").count(), 8);
  assert.equal(await page.getByText("???", { exact: true }).count(), 3);
  return page;
}
try {
  const p = await account(1280, "no-preference");
  await p.locator(".medal").last().click();
  await p.locator("dialog .shadow").waitFor();
  assert.equal(await p.locator("dialog h2").innerText(), "???");
  await p.keyboard.press("Escape");
  await p.locator(".next").click();
  await p.locator("[data-preset=Wedding]").click();
  await p.fill(
    "[name=date]",
    new Date(Date.now() + 19800000).toISOString().slice(0, 10),
  );
  await p.locator("[data-op=create] button").click();
  await p.waitForSelector(".addwish");
  const list = p.url();
  console.log(list);
  await p.fill(
    "[name=link]",
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
  );
  await p.locator("[data-op=add] button").click();
  const pop = p.locator(".award-pop");
  await pop.waitFor();
  assert.equal(await pop.locator("strong").innerText(), "Wish maker");
  assert(
    await pop.evaluate((el) => el.getAnimations({ subtree: true }).length > 1),
  );
  console.log(await p.locator("[data-gift]").getAttribute("data-gift"));
  await p.waitForTimeout(930);
  await p.screenshot({ path: "award.png" });
  await pop.waitFor({ state: "detached" });
  await p.getByRole("button", { name: "Publish list" }).click();
  await p.waitForSelector("[data-action=share]");
  await p.goto(site);
  await p.waitForSelector(".medal.won");
  assert.equal(await p.locator(".xp .earned").count(), 1);
  assert.equal(await p.locator(".award-pop").count(), 0);
  await p.locator(".medals").screenshot({ path: "medals.png" });
  await p.locator(".medal.won").click();
  await p.waitForSelector(".showcase .bright");
  await p.keyboard.press("Escape");
  const g = await account(390, "reduce");
  assert.equal(
    await g
      .locator(".medals")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await g.goto(list);
  await g.locator("[data-action=reserve]").click();
  await g.waitForSelector(".award-pop");
  assert.equal(await g.locator(".award-pop strong").innerText(), "First dibs");
  assert.equal(
    await g
      .locator(".award-pop")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await g.getByRole("button", { name: "Release reservation" }).click();
  await g.waitForSelector("[data-action=reserve]");
  await g.goto(site);
  await g.waitForSelector(".medal.won");
  assert.equal(await g.locator(".medal.won strong").innerText(), "First dibs");
  assert.equal(
    await g.locator(".medal").getByText("???", { exact: true }).count(),
    2,
  );
  assert(
    await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await g.locator(".medals").screenshot({ path: "medals-mobile.png" });
  await g.reload();
  await g.waitForSelector(".medal.won");
  assert.equal(await g.locator(".award-pop").count(), 0);
  await p.goto(list);
  for (const [index, url] of [
    "https://www.boat-lifestyle.com/products/airdopes-141",
    "https://blinkit.com/prn/x/prid/541457",
  ].entries()) {
    await p.fill("[name=link]", url);
    await p.locator("[data-op=add] button").click();
    const item = p.locator("[data-gift]").nth(index + 1);
    await item.or(p.locator("output:visible")).first().waitFor();
    if (!(await item.isVisible()))
      throw new Error(await p.locator("output").innerText());
    console.log(await item.getAttribute("data-gift"));
  }
  await pop.waitFor();
  assert.equal(await pop.locator("strong").innerText(), "Treasure trove");
  console.log("Badge PASS");
} finally {
  await browser.close();
}
