import { chromium, request } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const site = "https://wishmallow.xyz/";
const browser = await chromium.launch({ channel: "msedge" });
const anon = await request.newContext();
const errors = [];
async function account(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(e.stack));
  p.on("dialog", (d) => {
    errors.push("Native " + d.type());
    d.dismiss();
  });
  await p.goto(site, { waitUntil: "domcontentloaded" });
  await p.click("[data-action=register]");
  await p.frameLocator("dialog aside iframe").getByRole("button").waitFor();
  const name = "profile-" + randomUUID().slice(0, 7);
  await p.fill("dialog [name=name]", name);
  await p.fill("dialog [name=password]", randomUUID());
  await p.click("[data-op=register] button");
  await p.waitForSelector(".camp");
  console.log("Registered", name);
  return { p, name };
}
const friends = async (p) => {
  await p.goto(site + "?view=friends", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".roster");
};
const toast = (p, text) =>
  p.locator("output").filter({ hasText: text }).waitFor();
async function access(context, url, status) {
  const response = await context.get(url);
  assert.equal(response.status(), status);
  assert.match(response.headers()["cache-control"], /no-store/);
  if (status === 200)
    assert.equal(response.headers()["content-type"], "image/webp");
}
async function upload(p, path) {
  await p.click("[data-action=photoEditor]");
  await p.setInputFiles("[name=file]", path);
  await p.click("[data-op=photo] button");
  await toast(p, "Profile photo saved");
  const img = p.locator(".identity img");
  await img.evaluate((el) => el.decode());
  assert.equal(await img.evaluate((el) => el.naturalWidth), 320);
  return img.evaluate((el) => el.src);
}
const search = async (p, term) => p.fill("[data-op=connect] input", term);
const hide = async (p, hidden) => {
  await p.click("[data-action=editIdentity]");
  await p.locator("[name=hiddenProfile]").setChecked(hidden);
  await p.click("[data-op=identity] button");
  await toast(p, "Saved @");
};
try {
  const { p, name } = await account(1280);
  const { p: q, name: guest } = await account(390);
  await friends(p);
  await friends(q);
  await search(q, "@" + name);
  assert.equal(await q.locator(".person").count(), 1);
  await hide(p, true);
  await friends(q);
  await search(q, "@" + name);
  await q.waitForSelector(".no-people");
  await q.click("[data-op=connect] button");
  await toast(q, "Friend request sent");
  assert(await q.isDisabled("[data-op=connect] button"));
  await q.click("[data-action=disconnect]");
  await q.waitForSelector("[data-action=disconnect]", { state: "detached" });
  await hide(p, false);
  await p.click("[data-action=editIdentity]");
  await p.fill("[name=username]", "@" + guest.toUpperCase());
  await p.click("[data-op=identity] button");
  await toast(p, "Username taken");
  const username = "gift-" + name;
  await p.fill("[name=username]", username);
  await p.fill("[name=displayName]", "Profile Review");
  await p.click("[data-op=identity] button");
  await toast(p, "Saved @" + username);
  console.log("Changed username", username);
  const url = await upload(p, "public/apple-touch-icon.png");
  await access(anon, url, 404);
  await access(q.request, url, 404);
  await access(p.request, url, 200);
  await friends(q);
  await search(q, "Profile Review");
  const card = q.locator(".person").filter({ hasText: "@" + username });
  await card.waitFor();
  assert.equal(await card.locator("img").count(), 0);
  await card.getByRole("button", { name: "Add @" + username }).click();
  await toast(q, "Friend request sent");
  assert.equal(await q.inputValue("[data-op=connect] input"), "Profile Review");
  assert.equal(await card.locator("small").innerText(), "Pending");
  await access(q.request, url, 404);
  await friends(p);
  await p.click("[data-action=accept]");
  await toast(p, "Friend request accepted");
  await access(q.request, url, 200);
  await friends(q);
  await search(q, "@" + username.toUpperCase());
  assert(await q.isDisabled("[data-op=connect] button"));
  assert.equal(await card.locator("small").innerText(), "Friends");
  const img = q.locator(".friend img");
  await img.evaluate((el) => el.decode());
  assert.equal(await img.evaluate((el) => el.src), url);
  assert.equal(
    await q.locator(".friend .portrait svg").innerHTML(),
    await p.locator(".identity .portrait svg").innerHTML(),
  );
  const original = await p.locator(".identity .portrait svg").innerHTML();
  await p.goto(site + "?view=profile", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".picker img");
  assert.equal(await p.locator(".picker img").count(), 6);
  const previews = await p
    .locator(".picker .portrait svg")
    .evaluateAll((frames) => frames.map((svg) => svg.innerHTML));
  assert.equal(new Set(previews).size, 6);
  const value = await p.locator(".picker input:checked").inputValue();
  assert.equal(previews[Number(value)], original);
  await p
    .locator('.picker input[value="' + ((Number(value) + 1) % 6) + '"]')
    .check();
  await p.click("[data-op=profile] button");
  await toast(p, "Profile saved");
  await friends(p);
  await friends(q);
  const changed = await p.locator(".identity .portrait svg").innerHTML();
  assert.notEqual(changed, original);
  assert.equal(previews[(Number(value) + 1) % 6], changed);
  assert.equal(await q.locator(".friend .portrait svg").innerHTML(), changed);
  const replacement = await upload(p, "public/wishmallow.png");
  assert.notEqual(url, replacement);
  await access(q.request, url, 404);
  await access(q.request, replacement, 200);
  await q.click(".friend [data-action=disconnect]");
  await q.waitForSelector(".friend", { state: "detached" });
  await access(q.request, replacement, 404);
  await p.click("[data-action=photoEditor]");
  await p.click("[data-action=removePhoto]");
  await p.click("#decision [value=approve]");
  await toast(p, "Profile photo removed");
  await access(p.request, replacement, 404);
  assert.equal(await p.locator(".identity img").count(), 0);
  await hide(p, true);
  await hide(q, true);
  assert.deepEqual(errors, []);
  console.log(
    "Directory, profile photos, character frames and access revocation PASS",
  );
} finally {
  await anon.dispose();
  await browser.close();
}
