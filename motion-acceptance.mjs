import assert from "node:assert/strict";
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    reducedMotion: "no-preference",
    viewport: { width: 1240, height: 900 },
  });
  const site = "https://wishmallow.aayushman.dev/";
  await page.goto(site);
  const names = () =>
    page.evaluate(() => document.getAnimations().map((a) => a.animationName));
  await page.waitForSelector(".peek");
  const motion = await names();
  console.log("Landing", motion);
  for (const effect of ["twinkle", "drift", "lookAround"])
    assert(motion.includes(effect));
  const cloud = page.locator(".clouds");
  const x = (await cloud.boundingBox()).x;
  await page.waitForFunction(
    (start) =>
      Math.abs(
        document.querySelector(".clouds").getBoundingClientRect().x - start,
      ) > 0.5,
    x,
  );
  await page.locator(".treasure").screenshot({ path: "motion.png" });
  await page.locator("[data-action=register]").click();
  const name = "motion-" + randomUUID().slice(0, 8);
  await page.fill("dialog [name=name]", name);
  await page.fill("dialog [name=password]", randomUUID());
  await page.locator("[data-op=register] button").click();
  await page.waitForSelector(".champ");
  console.log(name);
  assert((await names()).includes("breathe"));
  await page.locator(".account summary").click();
  await page.getByRole("link", { name: "Character & birthday" }).click();
  await page.waitForSelector(".picker");
  await page.locator(".picker label:not(:has(:checked))").first().click();
  await page.waitForFunction(() =>
    document
      .querySelector(".picker label:has(:checked) .sprite")
      .getAnimations()
      .some((a) => a.animationName === "hop"),
  );
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.getByText("Profile saved").waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(site);
  await page.waitForSelector(".champ");
  assert.deepEqual(await names(), []);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".account summary").click();
  await page.locator(".account[open]").waitFor();
  assert.deepEqual(await names(), []);
  console.log("Profile motion and reduced motion PASS");
} finally {
  await browser.close();
}
