import assert from "node:assert/strict";
import { chromium } from "playwright";

const site = "https://wishmallow.xyz";

export async function checkPolling(page) {
  await page.locator(".eventtitle").waitFor();
  const actions = [];
  const api = (response) => response.url() === site + "/api";
  const action = (response) => response.request().postDataJSON().action;
  page.on("response", (response) => {
    if (api(response)) actions.push(action(response));
  });
  async function next(expected) {
    const response = await page.waitForResponse(api, { timeout: 16000 });
    const bytes = (await response.body()).length;
    console.log(
      new Date().toISOString(),
      action(response),
      response.status(),
      bytes,
    );
    assert.equal(action(response), expected);
    assert.equal(response.status(), 200);
    const data = await response.json();
    assert(!data.me && !data.signedIn);
    if (expected === "watch") {
      const gap = await page.evaluate(() => {
        const entries = performance.getEntriesByName(location.origin + "/api");
        return entries.at(-1).startTime - entries.at(-2).responseEnd;
      });
      console.log("Delay after the last reply in ms", Math.round(gap));
      assert(gap >= 9900, "Early or duplicate event check");
    }
  }
  await Promise.all([
    next("read"),
    page.getByRole("button", { name: "Refresh", exact: true }).click(),
  ]);
  await next("watch");
  await next("watch");
  assert.deepEqual(actions, ["read", "watch", "watch"]);
  assert.equal(await page.locator("output").isVisible(), false);
}

if (import.meta.main) {
  const event = process.argv[2];
  assert.match(event, /^[a-f0-9-]{36}$/, "Supply a public event ID.");
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage();
    await page.goto(site + "/?event=" + event);
    await checkPolling(page);
  } finally {
    await browser.close();
  }
}
