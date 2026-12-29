import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 920 } });
  const name = "items-" + randomUUID().slice(0, 8);
  await p.goto("https://wishmallow.xyz/");
  await p.locator("[data-action=register]").click();
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await p.locator("[data-op=register] button").click();
  await p.locator(".next").click();
  await p.locator("[name=title]:focus").waitFor();
  await p.locator("#occasion").selectOption({ label: "Diwali" });
  assert.match(await p.inputValue("textarea[name=description]"), /Diwali/);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "Change preset" }).click();
  await p.getByRole("button", { name: "My birthday" }).click();
  assert(
    await p
      .locator("[data-op=create] button")
      .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
  );
  assert.equal(await p.inputValue("[name=title]"), "My birthday");
  assert.equal(await p.inputValue("[name=date]"), "");
  await p.fill(
    "[name=date]",
    new Date(Date.now() + 19800000).toISOString().slice(0, 10),
  );
  await p.locator("[data-op=create] button").click();
  await p.waitForSelector("[data-op=add]");
  console.log(name, p.url());
  const list = p.url();
  await p.getByText("Edit description").click();
  await p.fill(
    "textarea[name=description]",
    "Checking edits to the birthday description.",
  );
  await p.getByRole("button", { name: "Save description" }).click();
  await p.waitForSelector(".about:has-text('Checking edits')");
  await p.reload();
  await p.waitForSelector(".about:has-text('Checking edits')");
  const cards = p.locator("[data-gift]");
  for (const link of [
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
    "https://www.boat-lifestyle.com/products/airdopes-141",
  ]) {
    const count = await cards.count();
    await p.setViewportSize({ width: count ? 390 : 1280, height: 844 });
    await p.goto("https://wishmallow.xyz/");
    await p.locator(".next").waitFor();
    assert.equal(await p.locator(".eventlink").count(), 0);
    assert.equal(await p.locator("[name=link]").count(), 0);
    await p.screenshot({ path: "events-" + count + ".png" });
    await p.locator(".next").click();
    await p.waitForURL(list);
    await p.waitForSelector(
      count ? "[data-action=invite]:focus" : "[name=link]:focus",
    );
    await p.getByRole("link", { name: "My events" }).click();
    await p.locator(".eventlink").filter({ hasText: "My birthday" }).click();
    await p.waitForURL(list);
    const submit = p.locator("[data-op=add] button");
    await submit.waitFor();
    assert(
      await submit.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <= innerHeight &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: "event-add-" + count + ".png" });
    await p.fill("[name=link]", link);
    await p.locator("[data-op=add] button").click();
    await p.waitForURL(list);
    await cards.nth(count).waitFor();
    console.log(await cards.nth(count).getAttribute("data-gift"));
  }
  await p.setViewportSize({ width: 1280, height: 920 });
  await p.evaluate(() => document.fonts.ready);
  const rows = await cards.evaluateAll((list) =>
    list.map((card) => [
      card.offsetHeight,
      ...[".buy-row", "[data-action=checkPrice]", ".stack"].map(
        (selector) => card.querySelector(selector).getBoundingClientRect().top,
      ),
    ]),
  );
  assert.deepEqual(rows[0], rows[1]);
  assert.equal(await cards.first().evaluate((card) => card.offsetWidth), 360);
  await cards.first().getByText("Edit wish", { exact: true }).click();
  assert.equal(
    await cards.nth(1).evaluate((card) => card.offsetHeight),
    rows[1][0],
  );
  assert.equal(await cards.nth(1).locator("details[open]").count(), 0);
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
  await p.goto("https://wishmallow.xyz/");
  await p.getByRole("link", { name: "My events" }).click();
  await p.fill("[name=title]", "Second event");
  await p.fill(
    "[name=date]",
    new Date(Date.now() + 19800000).toISOString().slice(0, 10),
  );
  await p.locator("[data-op=create] button").click();
  await p.waitForSelector(".eventtitle");
  const second = p.url();
  assert.notEqual(second, list);
  console.log(second);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("https://wishmallow.xyz/");
  await p.getByRole("link", { name: "My events" }).click();
  await p.locator(".eventlink").nth(1).waitFor();
  await p.screenshot({ path: "two-events.png" });
  await p.locator(".eventlink").filter({ hasText: "Second event" }).click();
  await p.waitForURL(second);
  await p.fill(
    "[name=link]",
    "https://www.boat-lifestyle.com/products/airdopes-141",
  );
  await p.locator("[data-op=add] button").click();
  await p.waitForURL(second);
  await cards.first().waitFor();
  console.log(await cards.first().getAttribute("data-gift"));
  assert.equal(await cards.count(), 1);
  await p.goto(list);
  await cards.first().waitFor();
  assert.equal(await cards.count(), 2);
  const removed = cards.first();
  const id = await removed.getAttribute("data-gift");
  await removed.getByText("Edit wish", { exact: true }).click();
  const dimensions = await removed
    .locator("[data-op=edit] button,[data-action=deleteWish]")
    .evaluateAll((buttons) =>
      buttons.map((b) => [b.offsetWidth, b.offsetHeight]),
    );
  assert.deepEqual(dimensions[0], dimensions[1]);
  await removed.locator("[data-action=deleteWish]").click();
  await p.click("#decision [value=cancel]");
  assert.equal(await cards.count(), 2);
  await removed.locator("[data-action=deleteWish]").click();
  await p.click("#decision [value=approve]");
  await p.locator("output").filter({ hasText: "Wish deleted" }).waitFor();
  await p.reload();
  await cards.first().waitFor();
  assert.equal(await cards.count(), 1);
  assert.notEqual(await cards.first().getAttribute("data-gift"), id);
  console.log("Inventory PASS", prices, "Deleted", id);
} finally {
  await browser.close();
}
