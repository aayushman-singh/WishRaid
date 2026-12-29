import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { privateAfterTest } from "./publication-cleanup.mjs";
import { indiaDate } from "./public/dates.js";

const site = "https://wishmallow.xyz/";
const directory = site + "?view=events&section=public";
const browser = await chromium.launch({ channel: "msedge" });
const raw = await browser.newPage({ javaScriptEnabled: false });
const p = await browser.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.stack));
const click = (name) => p.getByRole("button", { name, exact: true }).click();
const meta = (page, name) =>
  page
    .locator('meta[property="' + name + '"], meta[name="' + name + '"]')
    .getAttribute("content");
let restore;
async function inspect(url, canonical) {
  const response = await raw.goto(url);
  assert.equal(response.status(), 200);
  const index = canonical === site || canonical === directory;
  assert.equal(
    await raw.locator("link[rel=canonical]").count(),
    canonical ? 1 : 0,
  );
  if (canonical)
    assert.equal(
      await raw.locator("link[rel=canonical]").getAttribute("href"),
      canonical,
    );
  assert.equal(await meta(raw, "og:url"), canonical || site);
  assert.equal(await meta(raw, "og:title"), await raw.title());
  assert.equal(await meta(raw, "twitter:title"), await raw.title());
  assert.equal(
    await meta(raw, "twitter:description"),
    await meta(raw, "description"),
  );
  assert.equal(
    await meta(raw, "og:description"),
    await meta(raw, "description"),
  );
  assert.equal(await meta(raw, "twitter:image"), await meta(raw, "og:image"));
  assert.equal(
    await meta(raw, "twitter:image:alt"),
    await meta(raw, "og:image:alt"),
  );
  assert.equal(
    await raw.locator('script[type="application/ld+json"]').count(),
    index ? 1 : 0,
  );
  assert.equal((await meta(raw, "robots")).includes("noindex"), !index);
  assert.equal(
    !!response.headers()["x-robots-tag"]?.includes("noindex"),
    !index,
  );
}
try {
  await inspect(site, site);
  await inspect(directory, directory);
  await inspect(site + "?view=friends");
  await p.goto(site);
  await p.click(".browse");
  await p.waitForSelector("#results");
  assert.equal(await meta(p, "og:url"), directory);
  await p.goBack();
  await p.waitForSelector(".hero");
  assert.equal(await meta(p, "og:url"), site);
  const name = "preview-" + randomUUID().slice(0, 7);
  await p.click("[data-action=register]");
  await p.frameLocator("dialog aside iframe").getByRole("button").waitFor();
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await click("Create account");
  await p.waitForSelector(".camp");
  console.log("Registered", name);
  await p.goto(site + "?view=friends");
  await click("Edit profile");
  await p.check("[name=hiddenProfile]");
  await click("Save profile");
  await p.locator("output").filter({ hasText: "Saved @" }).waitFor();
  await p.goto(site + "?view=events");
  await p.click("[data-preset=Wedding]");
  const title = "Wishmallow preview & sharing check";
  const host = 'Wishmallow "Preview"';
  await p.fill("[name=title]", title);
  await p.fill("[name=date]", indiaDate());
  await click("Create private list");
  await p.waitForSelector(".addwish");
  const list = p.url();
  console.log("Created", list);
  restore = privateAfterTest(p);
  await inspect(list);
  const privatePage = await raw.content();
  assert(!privatePage.includes(new URL(list).searchParams.get("event")));
  assert(!privatePage.includes(name));
  const privateTitle = await raw.title();
  assert.equal(privateTitle, await p.title());
  await p.fill(
    "[name=link]",
    "https://www.boat-lifestyle.com/products/airdopes-141",
  );
  await click("Import gift");
  await p.waitForSelector("[data-gift]", { timeout: 45000 });
  console.log("Gift", await p.locator("[data-gift]").getAttribute("data-gift"));
  const share = new URL(
    await p
      .locator('.award-pop [aria-label="Share on Facebook"]')
      .getAttribute("href"),
  );
  const badge = share.searchParams.get("u");
  assert(badge.startsWith(site + "badge/"));
  await inspect(badge, badge);
  assert.equal(await meta(raw, "og:image"), badge + ".png");
  assert.equal(
    await raw.locator("img").evaluate((el) => el.naturalWidth),
    1200,
  );
  await click("Publish list");
  await p.fill("dialog [name=host]", host);
  await p.click("[data-op=publish] button");
  await p.waitForSelector("[data-action=share]");
  await inspect(list, list);
  assert.equal(await raw.title(), title + " · Wishmallow");
  assert.equal(await p.title(), await raw.title());
  assert((await meta(raw, "description")).includes(host));
  assert(!(await raw.content()).includes(name));
  await click("Make private");
  await p.click("#decision [value=approve]");
  await p.waitForSelector("[data-action=invite]");
  await inspect(list);
  assert.equal(privatePage, await raw.content());
  assert.equal(await p.title(), privateTitle);
  assert.deepEqual(errors, []);
  console.log(
    "Homepage, navigation, directory, private invite, badge and public preview revocation PASS",
  );
} finally {
  try {
    if (restore) await restore();
  } finally {
    await browser.close();
  }
}
