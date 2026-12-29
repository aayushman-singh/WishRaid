import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
const site = "https://wishmallow.xyz";
const name = "session-" + randomUUID().slice(0, 8),
  password = randomUUID();
console.log(name);
const errors = [];
try {
  async function enter(action) {
    const p = await browser.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" && /Content Security Policy/i.test(m.text()))
        errors.push(m.text().slice(0, 160));
    });
    const r = await p.goto(site);
    const h = r.headers();
    assert(!h["x-powered-by"]);
    assert.match(h["strict-transport-security"], /max-age=31536000/);
    assert.match(h["content-security-policy"], /frame-ancestors 'none'/);
    await p.click("[data-action=" + action + "]");
    await p.frameLocator("dialog aside iframe").getByRole("button").waitFor();
    await p.fill("dialog [name=name]", name);
    await p.fill("dialog [name=password]", password);
    await p.click("[data-op=" + action + "] button");
    await p.waitForSelector(".camp");
    const cookie = (await p.context().cookies(site)).find(
      (c) => c.name === "sid",
    );
    assert(cookie.httpOnly && cookie.secure && cookie.sameSite === "Lax");
    return p;
  }
  const first = await enter("register"),
    second = await enter("login");
  await first.click(".account summary");
  await first.click('.account a[href*="settings"]');
  await first.waitForSelector("[data-action=logoutAll]");
  await first.click("[data-action=logoutAll]");
  await first.click("#decision [value=approve]");
  await first.waitForSelector(".hero");
  await second.reload();
  await second.waitForSelector(".hero");
  assert.deepEqual(errors, []);
  console.log(
    "Headers, Google button, session cookies and two-device revocation passed",
  );
} finally {
  await browser.close();
}
