import assert from "node:assert/strict";
import { chromium } from "playwright";
const site = "https://wishmallow.xyz";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  const path = "/?view=events&section=public";
  for (const host of [
    "www.wishmallow.xyz",
    "wishmallow.aayushman.dev",
    "dibsondat.aayushman.dev",
    "wishraid.aayushman.dev",
  ]) {
    const response = await page.goto("https://" + host + path);
    assert.equal(response.status(), 200);
    assert.equal(page.url(), site + path);
    console.log(host, "redirect PASS");
  }
  const config = await page.request.get(site + "/config");
  assert.equal((await config.json()).origin, site);
  await page.waitForSelector(".directory");
  await page.locator(".brand").click();
  for (const [action, width] of [
    ["login", 1280],
    ["register", 390],
  ]) {
    await page.setViewportSize({ width, height: 850 });
    const [response] = await Promise.all([
      page.waitForResponse((r) =>
        r.url().startsWith("https://accounts.google.com/gsi/button"),
      ),
      page.locator(`[data-action="${action}"]:visible`).click(),
    ]);
    assert.equal(response.status(), 200);
    await page
      .frameLocator("dialog aside iframe")
      .getByRole("button")
      .waitFor();
    assert.equal(await page.locator("dialog aside a").count(), 0);
    assert.equal(
      await page.locator("dialog [name=password]").isVisible(),
      true,
    );
    assert.equal(new URL(page.url()).origin, site);
    await page.locator("dialog .close").click();
    console.log(action, width, "PASS");
  }
} finally {
  await browser.close();
}
