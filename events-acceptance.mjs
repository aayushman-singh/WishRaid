import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { occasions } from "./public/occasions.js";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 950 } });
  const name = "preset-" + randomUUID().slice(0, 8);
  await p.goto("https://wishmallow.aayushman.dev/");
  await p.locator("[data-action=register]").click();
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await p.locator("[data-op=register] button").click();
  const events = p.getByRole("link", { name: "My events" });
  await events.click();
  await p.waitForSelector(".create");
  assert.equal(await p.locator(".camp").count(), 0);
  for (const [preset, description] of Object.entries(occasions)) {
    if (await p.locator(".presets").isHidden())
      await p.getByRole("button", { name: "Change preset" }).click();
    const quick = p.locator(".presets button").filter({ hasText: preset });
    if (await quick.count()) await quick.click();
    else await p.selectOption("#occasion", { label: preset });
    assert(await p.locator(".presets").isHidden());
    assert.equal(await p.locator(".preset-summary strong").innerText(), preset);
    assert.equal(await p.inputValue("[name=title]"), preset);
    assert.equal(await p.inputValue("textarea[name=description]"), description);
  }
  await p.getByRole("button", { name: "Change preset" }).click();
  await p.getByRole("button", { name: "Anniversary" }).click();
  await p.fill(
    "[name=date]",
    new Date(Date.now() + 19800000 - 86400000).toISOString().slice(0, 10),
  );
  await p.locator("[data-op=create] button").click();
  await p.waitForSelector(".eventtitle");
  const url = p.url();
  console.log(name, url);
  await events.click();
  const item = p.locator(".past .eventlink");
  await item.waitFor();
  assert.equal(await item.locator("xpath=ancestor::details").count(), 0);
  await p.screenshot({ path: "past.png", fullPage: true });
  await item.click();
  await p.waitForURL(url);
  assert.equal(await p.locator(".about p").innerText(), occasions.Anniversary);
  console.log(Object.keys(occasions).length, "presets and past event PASS");
} finally {
  await browser.close();
}
