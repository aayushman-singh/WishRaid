import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { festivalNames, indiaDate } from "./public/dates.js";
import { occasions } from "./public/occasions.js";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 950 } });
  const name = "preset-" + randomUUID().slice(0, 8);
  await p.goto("https://wishmallow.xyz/");
  await p.locator("[data-action=register]").click();
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await p.locator("[data-op=register] button").click();
  const events = p.getByRole("link", { name: "My events" });
  const links = p.locator("header .tabs a");
  await events.waitFor();
  const labels = await links.allTextContents();
  assert.deepEqual(labels, [
    "Home",
    "My events",
    "My gifts",
    "Friends",
    "Inbox · 0",
  ]);
  const start = await p.evaluate(() => performance.timeOrigin);
  await events.click();
  await p.waitForSelector(".create");
  assert.equal(await p.evaluate(() => performance.timeOrigin), start);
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
    assert.equal(
      await p.inputValue("[name=repeat]"),
      ["My birthday", "Anniversary", ...festivalNames].includes(preset)
        ? "yearly"
        : "once",
    );
    if (festivalNames.includes(preset))
      assert((await p.inputValue("[name=date]")) >= indiaDate(), preset);
    assert.equal(await p.inputValue("textarea[name=description]"), description);
  }
  await p.getByRole("button", { name: "Change preset" }).click();
  await p.getByRole("button", { name: "Anniversary" }).click();
  assert.equal(await p.inputValue("[name=repeat]"), "yearly");
  await p.selectOption("[name=repeat]", "once");
  await p.fill(
    "[name=date]",
    new Date(Date.now() + 19800000 - 86400000).toISOString().slice(0, 10),
  );
  await p.locator("[data-op=create] button").click();
  await p.waitForSelector(".eventtitle");
  const url = p.url();
  console.log(name, url);
  assert.deepEqual(await links.allTextContents(), labels);
  assert.equal(await p.locator("header .account summary .sprite").count(), 1);
  assert.equal(await p.locator("header .account summary").innerText(), "");
  const eventStart = await p.evaluate(() => performance.timeOrigin);
  await p.evaluate(() => {
    const main = document.querySelector("main");
    const observer = new MutationObserver(() => {
      if (main.querySelector(".loading")) performance.mark("loading");
      if (main.querySelector(".events")) {
        performance.mark("events");
        observer.disconnect();
      }
    });
    observer.observe(main, { childList: true });
    document
      .querySelector('header a[href="/?view=events"]')
      .addEventListener("click", () => performance.mark("click"), {
        once: true,
      });
  });
  await events.click();
  const item = p.locator(".past .eventlink");
  await item.waitFor();
  assert.equal(await p.evaluate(() => performance.timeOrigin), eventStart);
  console.log(
    await p.evaluate(() => ({
      loadingMs: performance.measure("feedback", "click", "loading").duration,
      eventsMs: performance.measure("content", "click", "events").duration,
    })),
  );
  for (const width of [320, 390, 720, 971, 1280]) {
    await p.setViewportSize({ width, height: 950 });
    await p.locator(".account summary").click();
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [
            ...document.querySelectorAll("header .tabs a, .account > div"),
          ].every(
            (el) =>
              el.getBoundingClientRect().left >= 0 &&
              el.getBoundingClientRect().right <= innerWidth,
          ),
      ),
    );
    await p.keyboard.press("Escape");
  }
  assert.equal(await item.locator("xpath=ancestor::details").count(), 0);
  await p.screenshot({ path: "past.png", fullPage: true });
  await item.click();
  await p.waitForURL(url);
  assert.equal(await p.locator(".about p").innerText(), occasions.Anniversary);
  assert.equal(await p.evaluate(() => performance.timeOrigin), eventStart);
  await p.goBack();
  await item.waitFor();
  await p.goForward();
  await p.waitForSelector(".eventtitle");
  const repeat = p.locator("[data-action=repeat]");
  await repeat.click();
  await p.getByText("Repeats yearly", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("Repeats yearly", { exact: true }).waitFor();
  await events.click();
  await p.locator(".eventlink:has-text('Yearly')").waitFor();
  assert.equal(await item.count(), 0);
  await p.locator(".eventlink").click();
  await repeat.click();
  await p.getByText("One-time event", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("One-time event", { exact: true }).waitFor();
  await p.locator('header a[href="/?view=inbox"]').click();
  await p.locator('header a[href="/?view=friends"]').click();
  await p.waitForSelector(".roster");
  assert.equal(
    await p.locator("header .tabs [aria-current]").innerText(),
    "Friends",
  );
  console.log(Object.keys(occasions).length, "presets and past event PASS");
} finally {
  await browser.close();
}
