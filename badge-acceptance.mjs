import { privateAfterTest } from "./publication-cleanup.mjs";
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const site = "https://wishmallow.xyz/";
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
let restorePrivacy;
try {
  const p = await account(1280, "no-preference");
  await p.locator(".medal").last().click();
  await p.locator("dialog .shadow").waitFor();
  assert.equal(await p.locator("dialog[open] h2").innerText(), "???");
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
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const shortcuts = await pop
    .locator(".social a")
    .evaluateAll((a) => a.map((x) => x.href));
  assert.deepEqual(
    shortcuts.map((s) => new URL(s).hostname),
    ["wa.me", "t.me", "twitter.com", "www.facebook.com"],
  );
  await pop.locator(".more-share").click();
  await p.locator("dialog .more-share").click();
  await p.getByText("Badge link copied").waitFor();
  const card = await p.evaluate(() => navigator.clipboard.readText());
  assert(
    card.startsWith(site + "badge/") &&
      !card.includes("?") &&
      !card.includes("#"),
  );
  for (const href of shortcuts) assert(decodeURIComponent(href).includes(card));
  const download = p.waitForEvent("download");
  await p.locator("dialog a[download]").click();
  assert.equal(await (await download).failure(), null);
  await p.keyboard.press("Escape");
  const publicCard = await browser.newPage();
  await publicCard.goto(card);
  assert.equal(
    await publicCard
      .locator('meta[property="og:image"]')
      .getAttribute("content"),
    card + ".png",
  );
  assert.equal(
    await publicCard.locator("img").evaluate((img) => img.naturalWidth),
    1200,
  );
  assert(
    !(await publicCard.content()).includes(
      new URL(list).searchParams.get("event"),
    ),
  );
  console.log(card);
  await publicCard.close();
  restorePrivacy = privateAfterTest(p);
  await p.getByRole("button", { name: "Publish list" }).click();
  await p.fill("dialog [name=host]", "Badge acceptance");
  await p.click("[data-op=publish] button");
  await p.waitForSelector("[data-action=share]");
  await p.goto(site);
  await p.waitForSelector(".medal.won");
  assert.equal(await p.locator(".xp .earned").count(), 1);
  assert.equal(await p.locator(".award-pop").count(), 0);
  await p.locator(".medals").screenshot({ path: "medals.png" });
  assert.equal(await p.locator(".medals .social").count(), 1);
  assert.deepEqual(
    await p
      .locator(".medals .social a")
      .evaluateAll((a) => a.map((x) => x.href)),
    shortcuts,
  );
  await p.locator(".medals .more-share").click();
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
  await g.screenshot({ path: "mobile-share.png" });
  await g.locator(".award-pop .more-share").click();
  await g.locator("dialog .social").waitFor();
  await g.screenshot({ path: "share-dialog.png" });
  await g.keyboard.press("Escape");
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
    await item
      .or(p.locator('.toast[data-kind="error"] output:visible'))
      .first()
      .waitFor();
    if (!(await item.isVisible()))
      throw new Error(await p.locator("output").innerText());
    console.log(await item.getAttribute("data-gift"));
  }
  await pop.waitFor();
  assert.equal(await pop.locator("strong").innerText(), "Treasure trove");
  await p.locator(".award-pop .dismiss").click();
  await p.getByRole("button", { name: "Make private" }).click();
  await p.click("#decision [value=approve]");
  await p.waitForSelector("[data-action=invite]");
  console.log("Badge PASS");
} finally {
  try {
    await restorePrivacy?.();
  } finally {
    await browser.close();
  }
}
