import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { privateAfterTest } from "./publication-cleanup.mjs";
const site = "https://wishmallow.xyz";
const browser = await chromium.launch({ channel: "msedge" });
const errors = [];
async function call(p, action, data = {}, expected = 200) {
  const r = await p.request.post(site + "/api", {
    headers: { Origin: site },
    data: { ...data, action },
  });
  const result = await r.json();
  assert.equal(r.status(), expected, action + " " + result.error);
  return result;
}
async function account(width) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
  });
  const p = await context.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(10000);
  p.username = "chat-" + randomUUID().slice(0, 8);
  await call(p, "register", { name: p.username, password: randomUUID() });
  console.log(p.username);
  return p;
}
async function send(p, text) {
  await p.fill(".chat input", text);
  await p.click(".chat form button");
  await p.locator(".bubble").filter({ hasText: text }).waitFor();
}
try {
  const [host, a, b] = await Promise.all([
    account(1280),
    account(1280),
    account(390),
  ]);
  const { id: event } = await call(host, "create", {
    title: "Wishmallow conversation check",
    date: new Date().toISOString().slice(0, 10),
  });
  console.log(event);
  const url = site + "/?event=" + event;
  await host.goto(url);
  const restore = privateAfterTest(host);
  const name = "Host " + event.slice(0, 8);
  try {
    await host.click("[data-action=publish]");
    await host.fill("dialog [name=host]", name);
    await host.click("[data-op=publish] button");
    await host.waitForSelector("[data-action=share]");
    const listing = (await call(b, "read", { directory: true })).directory.find(
      (e) => e.id === event,
    );
    assert.equal(listing.host, name);
    await b.goto(url);
    await b
      .locator(".eventtitle")
      .getByText("Hosted by " + name)
      .waitFor();
    await call(
      b,
      "eventChat",
      { event, message: "Check access before joining" },
      400,
    );
  } finally {
    await restore();
  }
  for (const link of [
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
    "https://www.boat-lifestyle.com/products/airdopes-141",
  ])
    await call(host, "add", { event, link });
  const { invite, gifts } = await call(host, "read", { event });
  const [first, second] = gifts;
  console.log(first.id, second.id);
  const details = { event, invite, gift: first.id };
  const card = '[data-gift="' + first.id + '"]';
  const amount = "dialog [name=amount]",
    equal = "dialog [name=equal]";
  await a.goto(url + "#" + invite);
  await a.click(card + " [data-action=pitch]");
  await a.fill(amount, "125");
  await a.check(equal);
  assert.equal(await a.isEditable(amount), false);
  const share = Math.ceil(first.price * 50) / 100;
  assert.equal(Number(await a.inputValue(amount)), share);
  await a.uncheck(equal);
  assert.equal(await a.inputValue(amount), "125");
  await a.check(equal);
  assert(
    await a.evaluate(
      () =>
        document.querySelector("dialog form + .hint").getBoundingClientRect()
          .top >
        document.querySelector("dialog form button").getBoundingClientRect()
          .bottom,
    ),
  );
  await a.screenshot({ path: "split-check.png" });
  await a.click("[data-op=pledge] button");
  await a.waitForSelector(".chat-toggle");
  const firstPoll = await a.waitForResponse(
    (r) =>
      r.url() === site + "/api" &&
      r.request().postDataJSON().action === "conversation",
  );
  assert.deepEqual(await firstPoll.json(), { unchanged: true });
  const sent = a.waitForResponse(
    (r) =>
      r.url() === site + "/api" &&
      r.request().postDataJSON().action === "eventChat",
  );
  const composer = a.locator(".chat input");
  await composer.fill("Before another guest joins");
  await a.keyboard.press("Enter");
  await a.keyboard.type("Next draft");
  await a.getByText("Before another guest joins", { exact: true }).waitFor();
  assert.equal(await composer.inputValue(), "Next draft");
  assert.equal(
    (await (await sent).json()).appended.text,
    "Before another guest joins",
  );
  await b.goto(url + "#" + invite);
  await b.click(card + " [data-action=pitch]");
  await b.check(equal);
  assert.equal(
    Number(await b.inputValue(amount)),
    Math.ceil((first.price - share) * 50) / 100,
  );
  await call(b, "pledge", { ...details, equal: true, amount: share }, 400);
  await b.uncheck(equal);
  await b.fill(amount, "1");
  await b.click("[data-op=pledge] button");
  await b.click(".chat-toggle");
  assert.equal(await b.locator(".bubble").count(), 0);
  const firstBubble = await a.locator(".bubble").first().elementHandle();
  await send(a, "Coordinate our gift delivery");
  assert(await composer.evaluate((el) => el === document.activeElement));
  assert(await firstBubble.evaluate((el) => el.isConnected));
  await b.getByText("Coordinate our gift delivery").waitFor();
  await b.fill(".chat input", "Event draft");
  await b.click('[data-room="' + first.id + '"]');
  await send(b, "Check the AirPods contribution");
  await a.click(".chat-toggle");
  await a.getByText("Group chat (1)", { exact: false }).waitFor();
  const oldToggle = await a.locator(".chat-toggle").elementHandle();
  await a.click("[data-action=refresh]");
  await oldToggle.waitForElementState("hidden");
  assert.match(await a.innerText(".chat-toggle"), /\(1\)/);
  await a.click(card + " [data-action=openThread]");
  await a.getByText("Check the AirPods contribution").waitFor();
  await b.click("[data-room=main]");
  assert.equal(await b.inputValue(".chat input"), "Event draft");
  assert.equal(await b.locator(".bubble").count(), 1);
  assert(
    await b.evaluate(
      () =>
        document.querySelector(".chat form button").offsetHeight <=
        document.querySelector(".chat input").offsetHeight + 4,
    ),
  );
  await b.click("[data-action=refresh]");
  await b.waitForFunction(
    () =>
      document.querySelector(".chat input")?.value === "Event draft" &&
      !document.querySelector("[data-action=refresh]").disabled,
  );
  await b.screenshot({ path: "chat-mobile.png" });
  await call(a, "pledge", { event, invite, gift: second.id, amount: 1 });
  await a.reload();
  await a.waitForSelector('[data-room="' + first.id + '"][aria-pressed=true]');
  await a.getByText("Check the AirPods contribution").waitFor();
  await a.fill(".chat input", "   ");
  await a.click(".chat form button");
  assert.match(
    await a.locator(".chat input").evaluate((el) => el.validationMessage),
    /Spaces/,
  );
  await a.click("[data-room=main]");
  assert.equal(new URL(a.url()).searchParams.get("thread"), "main");
  await a.reload();
  await a.waitForSelector("[data-room=main][aria-pressed=true]");
  for (const [width, height] of [
    [667, 320],
    [568, 260],
  ]) {
    await a.setViewportSize({ width, height });
    await a.waitForFunction(() => {
      const log = document.querySelector(".chat [role=log]");
      return log.scrollHeight - log.scrollTop - log.clientHeight < 1;
    });
    await a.screenshot({ path: "chat-" + width + ".png" });
    const log = await a.locator(".chat [role=log]").boundingBox();
    const bubble = await a.locator(".bubble").last().boundingBox();
    const sendButton = await a.locator(".chat form button").boundingBox();
    assert(log.height >= bubble.height, "Show a complete message");
    assert(log.y + log.height <= sendButton.y);
    assert(sendButton.y + sendButton.height <= height);
  }
  const log = a.locator(".chat [role=log]");
  await log.press("Home");
  await a.waitForFunction(() => {
    const list = document.querySelector(".chat [role=log]");
    return list.scrollTop === 0 && list.scrollHeight > list.clientHeight + 32;
  });
  const original = await a.locator(".bubble").first().elementHandle();
  const receipt = a.waitForResponse(
    async (r) =>
      r.url() === site + "/api" &&
      r.request().postDataJSON().action === "conversation" &&
      (await r.json()).main?.length === 1,
  );
  await send(b, "Which day works for delivery?");
  const result = await (await receipt).json();
  assert.equal(result.retained.main, 2);
  assert.equal(result.main[0].text, "Which day works for delivery?");
  await a.getByText("Group chat (1)", { exact: false }).waitFor();
  assert(await original.evaluate((el) => el.isConnected));
  assert.equal(await log.evaluate((el) => el.scrollTop), 0);
  await a.setViewportSize({ width: 667, height: 320 });
  await a.locator("[data-action=refresh]").press("Enter");
  await original.waitForElementState("hidden");
  assert.equal(await log.evaluate((el) => el.scrollTop), 0);
  assert.match(await a.innerText(".chat-toggle"), /\(1\)/);
  await log.press("End");
  await a.waitForFunction(
    () => !document.querySelector(".chat-toggle").textContent.includes("(1)"),
  );
  const tab = await a.context().newPage();
  tab.setDefaultTimeout(12000);
  await tab.goto(url + "&thread=main");
  await tab.fill(".chat input", "Separate draft");
  await a.bringToFront();
  await a.fill(".chat input", "First draft");
  await send(b, "Check both tabs for the delivery time");
  await a.getByText("Check both tabs for the delivery time").waitFor();
  await tab.bringToFront();
  await tab.getByText("Check both tabs for the delivery time").waitFor();
  for (const page of [tab, a]) {
    assert.equal(
      await page.getByText("Check both tabs for the delivery time").count(),
      1,
    );
  }
  assert.equal(await tab.inputValue(".chat input"), "Separate draft");
  assert.equal(await a.inputValue(".chat input"), "First draft");
  await tab.close();
  await a.bringToFront();
  await a.setViewportSize({ width: 1280, height: 900 });
  assert.equal(await a.locator("[data-room]").count(), 3);
  await a.click(".chat-toggle");
  await a.click('[data-gift="' + second.id + '"] [data-price]');
  await a.waitForSelector('[data-room="' + second.id + '"][aria-pressed=true]');
  await send(a, "Discuss the second gift here");
  assert.equal((await call(b, "conversation", details)).threads.length, 1);
  await call(
    b,
    "chat",
    { event, invite, gift: second.id, message: "Check thread access" },
    400,
  );
  await call(host, "conversation", { event }, 400);
  assert.equal((await call(host, "read", { event })).chat, undefined);
  await a.screenshot({ path: "chat-desktop.png" });
  await call(b, "connect", { name: a.username });
  await call(a, "accept", { name: b.username });
  await call(b, "direct", {
    name: a.username,
    message: "Private delivery question",
  });
  await a.click('nav a[href*="inbox"]');
  await a.getByText("Private delivery question", { exact: false }).waitFor();
  await a.click('a[href*="filter=events"]');
  await a.waitForSelector(".chat-links");
  assert.equal(await a.getByText("Private delivery question").count(), 0);
  await a.click('a[href*="filter=personal"]');
  await a.getByText("Private delivery question", { exact: false }).waitFor();
  assert.equal(await a.locator(".chat-links").count(), 0);
  await a.click('a[href*="filter=events"]');
  await a.waitForSelector(".chat-links");
  await a.screenshot({ path: "events-inbox.png" });
  await a.click('a[href*="thread=' + first.id + '"]');
  await a.getByText("Check the AirPods contribution").waitFor();
  await a.click('nav a[href*="inbox"]');
  await a.waitForSelector(".chat-links");
  await a.getByText("Private delivery question", { exact: false }).waitFor();
  await a.click(".chat-links a");
  await a.waitForSelector("[data-room=main][aria-pressed=true]");
  await a.getByText("Coordinate our gift delivery").waitFor();
  await a.click('[data-room="' + second.id + '"]');
  await a.fill(".chat input", "Private gift question");
  await call(a, "leave", { ...details, gift: second.id });
  for (const reload of [false, true]) {
    if (reload) await a.reload();
    await a.waitForSelector(".chat input:disabled");
    assert(await a.isDisabled(".chat form button"));
    assert.equal(await a.locator(".chat [aria-pressed=true]").count(), 0);
    assert.equal(await a.locator(".bubble").count(), 0);
  }
  await a.click("[data-room=main]");
  assert.equal(await a.inputValue(".chat input"), "");
  assert(await a.isEnabled(".chat input"));
  const { version } = await call(a, "conversation", details);
  await call(b, "eventChat", { event, message: "Confirm the delivery time" });
  const sync = await call(a, "eventChat", {
    event,
    version,
    includeConversation: true,
    message: "I will check the delivery time",
  });
  assert.deepEqual(
    sync.main.slice(-2).map((m) => m.text),
    ["Confirm the delivery time", "I will check the delivery time"],
  );
  await call(b, "leave", details);
  await call(b, "conversation", details, 400);
  assert.deepEqual(errors, []);
  console.log("Host, split, chat, membership, inbox PASS");
} finally {
  await browser.close();
}
