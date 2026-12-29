import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { indiaDate } from "./public/dates.js";
const site = "https://wishmallow.xyz";
const browser = await chromium.launch({ channel: "msedge" });
const today = indiaDate();
const relative = (days) =>
  new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10);

async function account(width) {
  const p = await browser.newPage({ viewport: { width, height: 915 } });
  const name = "calendar-" + randomUUID().slice(0, 8);
  const api = async (action, fields = {}, status = 200) => {
    const r = await p.request.post(site + "/api", {
      headers: { Origin: site },
      data: { action, ...fields },
    });
    const b = await r.json();
    assert.equal(r.status(), status, action + " " + b.error);
    return b;
  };
  await api("register", { name, password: randomUUID() });
  console.log("Account", name);
  const go = async (route, selector) => {
    await p.goto(site + "/" + route, { waitUntil: "domcontentloaded" });
    await p.locator(selector).first().waitFor();
  };
  return { p, api, go, name };
}

try {
  const h = await account(1280);
  const g = await account(390);
  await g.api("connect", { name: h.name });
  await h.api("accept", { name: g.name });
  const profile = async (day, moveDates = false) => {
    await h.go("?view=profile", ".picker");
    await h.p.selectOption("[name=month]", day.slice(5, 7));
    await h.p.selectOption("[name=day]", day.slice(8));
    await h.p.click("[data-op=profile] button");
    if (moveDates) await h.p.click("#decision [value=approve]");
    await h.p.getByText("Profile saved").waitFor();
  };
  await profile(today);
  await g.go("?view=settings", ".reminder-options");
  for (const [name, n] of Object.entries({
    eventDays: 0,
    pledgeDays: 0,
    holdHours: 48,
  })) {
    await g.p.selectOption("[name=" + name + "]", String(n));
  }
  await g.p.click("[data-op=settings] button");
  await g.p.getByText("Settings saved").waitFor();
  assert.deepEqual((await g.api("read")).profile.reminders, {
    eventDays: 0,
    pledgeDays: 0,
    holdHours: 48,
  });
  assert.equal(
    (await g.api("read")).inbox.filter((i) =>
      i.text.includes("has a birthday on"),
    ).length,
    1,
  );
  await h.go("?view=events", ".create");
  await h.p.getByRole("button", { name: "My birthday" }).click();
  assert.equal(await h.p.inputValue("[name=date]"), today);
  await h.p.click("[data-op=create] button");
  await h.p.locator(".eventtitle").waitFor();
  const event = new URL(h.p.url()).searchParams.get("event");
  console.log("Private event", event);
  const owner = (action, fields = {}) => h.api(action, { event, ...fields });
  const guest = (action, fields = {}, status) =>
    g.api(action, { event, ...fields }, status);
  const dashboard = () => g.api("read");
  assert.equal((await dashboard()).roster[0].links.length, 0);
  await guest("read", {}, 400);
  await owner("inviteFriends", { name: g.name });
  await g.go("", ".camp");
  const link = g.p.locator('.quest[href="/?event=' + event + '"]');
  await link.waitFor();
  assert.match(await link.innerText(), /birthday wishlist/i);
  await link.click();
  await g.p.locator(".eventtitle").waitFor();
  assert.equal(await g.p.locator("[data-op=schedule]").count(), 0);
  await guest("schedule", { title: "Birthday", date: relative(1) }, 400);
  const date = relative(2);
  await profile(date, true);
  assert.equal((await guest("read")).date, date);
  await g.p
    .locator(".eventtitle")
    .getByText(/2 days left/)
    .waitFor();
  await h.go("?event=" + event, ".eventtitle");
  await h.p.getByText("Edit event", { exact: true }).click();
  await h.p.fill("[data-op=schedule] [name=title]", "Birthday dinner");
  await h.p.fill("[data-op=schedule] [name=date]", today);
  await h.p.click("[data-op=schedule] button");
  await h.p.getByText("Event saved").waitFor();
  await g.p.locator(".eventtitle h1").getByText("Birthday dinner").waitFor();
  assert.match(await g.p.locator(".eventtitle").innerText(), /Today/);
  assert.equal((await dashboard()).roster[0].links.length, 0);
  console.log("Birthday links, date sync and open guest view PASS");

  for (const link of [
    "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
    "https://www.boat-lifestyle.com/products/airdopes-141",
  ])
    await owner("add", { link });
  const [solo, group] = (await guest("read")).gifts;
  console.log("Gifts", solo.id, group.id);
  await g.go("?event=" + event, ".slot");
  const card = g.p.locator('[data-gift="' + solo.id + '"]');
  await card.locator("[data-action=checkPrice]").click();
  await g.p
    .locator("output")
    .getByText(/Shop price/)
    .waitFor();
  const updated = (await guest("read")).gifts[0];
  assert(updated.checkedAt > solo.checkedAt);
  assert.equal(
    updated.price,
    (await g.api("preview", { link: solo.link })).price,
  );
  await card.locator("[data-action=reserve]").click();
  await card.locator("[data-action=release]").waitFor();
  await owner("edit", {
    gift: group.id,
    priority: "Would love",
    note: "",
    deadline: today,
  });
  const amount = group.price / 2;
  await guest("pledge", { gift: group.id, amount });
  for (let i = 0; i < 2; i++) {
    const { inbox } = await dashboard();
    assert(!inbox.some((i) => i.text.includes("has a birthday on")));
    assert(!inbox.some((i) => i.text.includes("My birthday is on")));
    for (const fragment of [
      "reservation for",
      "Pledges for",
      "Birthday dinner is on",
    ]) {
      assert.equal(
        inbox.filter((n) => n.text.includes(fragment)).length,
        1,
        fragment,
      );
    }
  }
  console.log("Shop price and inbox reminders PASS");
  await owner("repeat", { yearly: false });
  await owner("schedule", { title: "Birthday dinner", date: relative(-1) });
  await g.p.locator(".event-ended").waitFor();
  await guest("release", { gift: solo.id });
  await guest("reserve", { gift: solo.id }, 400);
  await guest("pledge", { gift: solo.id, amount: solo.price }, 400);
  await guest("change", { gift: group.id, amount }, 400);
  await g.go("?event=" + event, ".event-ended");
  assert.equal(
    await g.p
      .locator(
        "[data-action=reserve],[data-action=pitch],[data-action=changePledge]",
      )
      .count(),
    0,
  );
  await owner("repeat", { yearly: true });
  const confirm = g.p.locator("[data-action=confirmPledge]");
  await confirm.waitFor();
  const open = (await guest("read")).gifts.find((x) => x.id === group.id);
  assert.equal(open.total, 0);
  assert.equal(open.renewal, amount);
  assert(
    (await dashboard()).inbox.some((i) =>
      i.text.includes("Confirm your pledge again"),
    ),
  );
  await confirm.click();
  await g.p.click("#decision [value=approve]");
  await g.p.getByText("Pledge confirmed", { exact: true }).waitFor();
  assert.equal(
    (await guest("read")).gifts.find((x) => x.id === group.id).total,
    amount,
  );
  await owner("repeat", { yearly: false });
  await owner("schedule", { title: "Birthday dinner", date: relative(-1) });
  await owner("repeat", { yearly: true });
  await g.p.reload();
  await g.p.locator("[data-action=declinePledge]").click();
  await g.p
    .locator("[data-action=declinePledge]")
    .waitFor({ state: "detached" });
  const declined = (await guest("read")).gifts.find((x) => x.id === group.id);
  assert.equal(declined.total, 0);
  assert.equal(declined.renewal, undefined);
  await g.go("?view=settings", ".reminder-options");
  for (const key of ["eventDays", "pledgeDays", "holdHours"])
    await g.p.selectOption("[name=" + key + "]", "-1");
  await g.p.click("[data-op=settings] button");
  await g.p.getByText("Settings saved").waitFor();
  await owner("repeat", { yearly: false });
  await owner("schedule", { title: "Birthday dinner", date: today });
  await guest("reserve", { gift: solo.id });
  const muted = await dashboard();
  assert.deepEqual(muted.profile.reminders, {
    eventDays: -1,
    pledgeDays: -1,
    holdHours: -1,
  });
  assert(
    !muted.inbox.some((n) =>
      /reservation for|Pledges for|Birthday dinner is on|birthday on/.test(
        n.text,
      ),
    ),
  );
  await guest("release", { gift: solo.id });
  assert.equal((await dashboard()).tasks.length, 0);
  console.log(
    "Closure, pledge confirmation, decline, muted reminders and release PASS",
    event,
  );
} finally {
  await browser.close();
}
