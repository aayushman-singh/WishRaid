import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const site = "https://wishmallow.xyz";
const browser = await chromium.launch({ channel: "msedge" });
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const see = (p, name) => p.getByText(name, { exact: false }).first().waitFor();
async function account(width) {
  const p = await browser.newPage({ viewport: { width, height: 850 } });
  const name = "social-" + randomUUID().slice(0, 8);
  await p.goto(site);
  await p.waitForSelector(".treasure");
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await p.locator(".brand").innerText(), "Wishmallow");
  assert(
    await p
      .locator(".brand img")
      .evaluate(
        (image) =>
          image.naturalWidth > 0 &&
          image.clientHeight <= 40 &&
          image.clientWidth === image.clientHeight,
      ),
  );
  await p.locator("[data-action=register]").click();
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await click(p, "Create account");
  await see(p, "Achievements");
  console.log(name);
  return { p, name };
}
try {
  const { p: h, name: host } = await account(390);
  const { p: g, name: guest } = await account(1280);
  const go = (p, view) => p.goto(site + "/?view=" + view);
  for (const page of [h, g]) {
    await page.locator(".account summary").click();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".account[open]").count(), 0);
    await page.locator(".account summary").click();
    await page.getByRole("link", { name: "Character & birthday" }).click();
    await page.waitForSelector(".picker");
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll(".picker label")].every(
            (el) => el.getBoundingClientRect().right <= innerWidth,
          ),
      ),
    );
    await page.screenshot({
      path: "profile-" + page.viewportSize().width + ".png",
    });
  }
  await h.locator(".picker input[value='3']").check();
  await click(h, "Save profile");
  await see(h, "Profile saved");
  await h.reload();
  await h.waitForSelector(".picker");
  assert(await h.locator(".picker input[value='3']").isChecked());
  await go(g, "friends");
  await g.fill("main [name=name]", host);
  await click(g, "Send request");
  await see(g, "Pending");
  await go(h, "friends");
  await click(h, "Accept");
  await see(h, "Remove friend");
  await h.fill("[name=label]", "Acceptance group");
  await h.check("[name=names]");
  await click(h, "Save group");
  await see(h, "Delete group");
  await h.getByText("Private message", { exact: true }).click();
  await h.fill("[data-op=direct] [name=message]", "Checking private delivery");
  await click(h, "Send privately");
  await h.locator("output").filter({ hasText: /^Sent$/ }).waitFor();
  await h.getByText("Write a wall note").click();
  await h.fill("[data-op=wall] [name=message]", "Checking wall delivery");
  await click(h, "Send note");
  await h.waitForSelector("[data-op=wall]", { state: "hidden" });
  await g.goto(site);
  await see(g, "Checking wall delivery");
  assert(
    !(await g.locator("main").innerText()).includes(
      "Checking private delivery",
    ),
  );
  await g.screenshot({ path: "wall.png", fullPage: true });
  await g.locator(".account summary").click();
  await g.getByRole("link", { name: "Account settings" }).click();
  await g.fill("[name=nickname]", guest);
  await g.selectOption("select[name=wall]", "hide");
  await click(g, "Save settings");
  await see(g, "Settings saved");
  await g.goto(site);
  await see(g, "Achievements");
  assert.equal(await g.locator(".wall").count(), 0);
  assert.equal(
    await g
      .locator(".medals")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      ),
    4,
  );
  await go(g, "settings");
  await g.selectOption("select[name=wall]", "show");
  await click(g, "Save settings");
  await see(g, "Settings saved");
  await go(g, "inbox");
  await see(g, "Checking private delivery");
  await click(g, "Mark all read");
  await g.locator("[data-action=seen]").waitFor({ state: "detached" });
  await go(h, "events");
  await h.fill("[name=title]", "Wishmallow invitation check");
  await h.fill(
    "[name=date]",
    new Date(Date.now() + 19800000).toISOString().slice(0, 10),
  );
  await click(h, "Create private list");
  await h.waitForSelector("[data-op=add]");
  console.log(h.url());
  await h.fill(
    "[name=link]",
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
  );
  await click(h, "Import gift");
  await see(h, "AirPods Pro");
  console.log(await h.locator("[data-gift]").getAttribute("data-gift"));
  await h.getByText("Invite friends", { exact: true }).click();
  await click(h, "Invite group · Acceptance group");
  await h.locator("output").filter({ hasText: /^Sent$/ }).waitFor();
  await go(g, "tasks");
  await g.getByRole("link", { name: "View invitations" }).click();
  await g.waitForSelector("#invitations:focus");
  await g
    .locator(".eventlink")
    .filter({ hasText: "Wishmallow invitation check" })
    .waitFor();
  await go(g, "inbox");
  await g
    .locator("section")
    .filter({ hasText: "You have an event invitation." })
    .getByRole("link", { name: "Wishmallow invitation check", exact: true })
    .click();
  await see(g, "Secret missions");
  await g.getByText("Secret missions", { exact: true }).click();
  await g.fill("[data-op=mission] [name=message]", "Private mission check");
  await click(g, "Share idea");
  await g.locator("output").filter({ hasText: /^Sent$/ }).waitFor();
  await see(g, "Private mission check");
  await g.getByText("Gift roulette", { exact: true }).click();
  await g.fill(
    "[data-op=roulette] [name=amount]",
    await g.locator("[data-price]").getAttribute("data-price"),
  );
  await click(g, "Pick an available gift");
  await g.locator(".picked").waitFor();
  await click(g, "Reserve solo");
  await see(g, "Reserved until");
  await h.reload();
  await see(h, "AirPods Pro");
  assert(
    !/Private mission check|Reserved until/.test(
      await h.locator("main").innerText(),
    ),
  );
  await go(g, "tasks");
  await see(g, "Reserved");
  await g.locator("a.quest").click();
  await click(g, "Release reservation");
  await see(g, "Reserve solo");
  await go(h, "friends");
  await see(h, "Delete group");
  assert(
    await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await h.screenshot({ path: "friends.png" });
  await go(h, "events");
  await see(h, "Create an event");
  await h.screenshot({ path: "events.png" });
  console.log("Community PASS");
} finally {
  await browser.close();
}
