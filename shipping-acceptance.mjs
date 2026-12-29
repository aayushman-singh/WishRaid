import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { indiaDate } from "./public/dates.js";
import { checkFriendShipping } from "./friend-shipping.mjs";

const origin = "https://wishmallow.xyz";
// India Post publishes both offices at https://www.indiapost.gov.in/help%26Support/contactus.
const office = "Department of Posts, Dak Bhavan, Sansad Marg, New Delhi 110001";
const otherOffice =
  "Directorate of Postal Life Insurance, Chanakyapuri Post Office Complex, 1st Floor, New Delhi 110021";
const browser = await chromium.launch({ channel: "msedge" });
let event, gift, host;
const errors = [];
async function account(width, register = true) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.setDefaultTimeout(20000);
  p.on("pageerror", (error) => errors.push(error.message));
  const api = async (action, data = {}, status = 200) => {
    const response = await p.request.post(origin + "/api", {
      headers: { Origin: origin },
      data: { action, event, ...data },
    });
    assert.match(
      response.headers()["content-type"] ?? "",
      /^application\/json/,
      action +
        " returned HTTP " +
        response.status() +
        " without a JSON response",
    );
    const body = await response.json();
    assert.equal(response.status(), status, action + " " + body.error);
    if (status !== 200 || (action !== "shippingAddress" && p !== host?.p)) {
      assert(!JSON.stringify(body).includes(office));
      assert(!JSON.stringify(body).includes(otherOffice));
    }
    return body;
  };
  const name = "shipping-" + randomUUID().slice(0, 8);
  if (register) {
    await api("register", { name, password: randomUUID() });
    console.log(name);
  }
  const open = async (route = "?event=" + event, selector = ".eventtitle") => {
    await p.goto(origin + "/" + route, { waitUntil: "domcontentloaded" });
    await p.locator(selector).first().waitFor();
  };
  const click = (label) =>
    p.getByRole("button", { name: label, exact: true }).click();
  const fit = async (file) => {
    await p.evaluate(() => document.fonts.ready);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      file,
    );
    await p.screenshot({
      path: join(tmpdir(), "wish-" + file + ".png"),
      fullPage: !(await p.locator("dialog[open]").count()),
      animations: "disabled",
    });
  };
  return { p, api, name, open, click, fit };
}

async function run() {
  host = await account(390);
  const buyer = await account(390);
  const visitor = await account(1280);
  const anon = await account(320, false);
  await buyer.api("connect", { name: host.name });
  await host.api("accept", { name: buyer.name });
  event = (
    await host.api("create", {
      title: "Private shipping review",
      date: indiaDate(),
    })
  ).id;
  await host.api("add", { link: "https://www.amazon.in/dp/B09XS7JWHH" });
  const initial = await host.api("read");
  const { invite } = initial;
  gift = initial.gifts[0].id;
  console.log("Event", event, "Gift", gift);
  await host.api("inviteFriends", { name: buyer.name });
  if (process.argv.includes("--friends")) {
    return checkFriendShipping({
      host,
      buyer,
      visitor,
      anon,
      event,
      gift,
      initial,
      office,
      otherOffice,
    });
  }
  await host.api("disconnect", { name: buyer.name });
  await visitor.api("read", {}, 400);
  for (const client of [anon, visitor, buyer]) {
    const data = await client.api("read", { invite });
    assert.equal(data.shipping, undefined);
    assert.equal(data.members, undefined);
    await client.api(
      "request",
      { invite, note: "Request delivery information" },
      400,
    );
    await client.api("shippingAddress", { invite }, 400);
  }
  await buyer.open();
  const title = await buyer.p.locator(".slot h3").innerText();
  assert(Array.from(title).length <= 48);
  assert.match(title, /WH-1000XM5/);
  const destination = buyer.p.locator(".shop-link");
  assert.equal(await destination.getAttribute("href"), initial.gifts[0].link);
  if (initial.gifts[0].title.length > 48) {
    await buyer.p.locator(".product-name summary").click();
    assert.equal(
      await buyer.p.locator(".product-name p").innerText(),
      initial.gifts[0].title,
    );
    await buyer.p.locator(".product-name summary").click();
  }
  const [shop] = await Promise.all([
    buyer.p.waitForEvent("popup"),
    destination.click(),
  ]);
  try {
    await shop.locator("#productTitle").first().waitFor();
    assert.match(new URL(shop.url()).pathname, /B09XS7JWHH/);
    assert.match(
      await shop.locator("#productTitle").first().innerText(),
      /WH-1000XM5/i,
    );
    assert(
      await shop.evaluate(
        () => window.opener === null && document.referrer === "",
      ),
    );
    assert.equal(new URL(buyer.p.url()).searchParams.get("event"), event);
    console.log("Amazon product and original wishlist tab PASS");
  } finally {
    await shop.close();
  }
  await buyer.click("Reserve solo");
  await buyer.click("Ask for shipping details");
  await buyer.p.fill(
    "[name=note]",
    "Please confirm delivery details for my reservation.",
  );
  await buyer.click("Request shipping details");
  await buyer.p.getByText("Request sent", { exact: true }).waitFor();
  const pending = await buyer.api("read");
  assert.equal(pending.shipping.status, "pending");
  const oldRequest = pending.shipping.requestId;
  await buyer.api("shippingAddress", { requestId: oldRequest }, 400);
  await buyer.api("request", { note: "Please confirm delivery details." }, 400);
  const hostView = await host.api("read");
  assert.equal(hostView.members.length, 1);
  assert.equal(hostView.members[0].status, "pending");
  assert(!JSON.stringify(hostView.members).includes(gift));
  assert.equal(hostView.gifts[0].reserved, undefined);
  await host.api(
    "access",
    { name: buyer.name, access: "approved", requestId: oldRequest },
    400,
  );
  await host.open("?view=events", ".create");
  await host.p.getByText("1 shipping request pending", { exact: true }).click();
  const panel = host.p.locator("#shipping-panel");
  await panel.locator(".shipping-request").waitFor();
  await panel.getByText(/Outside your friends list.*Invited by you/).waitFor();
  assert.equal(await panel.locator('[data-access="approved"]').count(), 0);
  await host.p.fill("textarea[name=address]", office);
  await host.click("Save address");
  await host.p.getByText("Address saved privately", { exact: true }).waitFor();
  await panel.locator('[data-access="approved"]').waitFor();
  await host.api(
    "access",
    { name: buyer.name, access: "approved", requestId: oldRequest },
    400,
  );
  await buyer.api(
    "shippingAddress",
    { requestId: (await buyer.api("read")).shipping.requestId },
    400,
  );
  await host.p.locator("output").waitFor({ state: "hidden" });
  for (const width of [320, 390]) {
    await host.p.setViewportSize({ width, height: 900 });
    const status = await panel.locator(".request-state").boundingBox();
    const relationship = await panel
      .locator(".shipping-request .hint")
      .boundingBox();
    assert(
      relationship.y >= status.y + status.height,
      "Request status overlaps the relationship",
    );
    await host.fit("shipping-host-" + width);
  }
  await host.p.fill(
    "[data-op=reply] [name=message]",
    "Can you confirm you will arrange delivery?",
  );
  await host.click("Reply privately");
  await buyer.p.getByText(/Host .*Can you confirm/).waitFor();
  await buyer.p.fill(
    "[data-op=reply] [name=message]",
    "I can arrange delivery.",
  );
  await buyer.click("Reply privately");
  await panel.getByText(/Guest .*I can arrange/).waitFor();
  console.log(
    "Private invitation, nonfriend approval gate, owner queue and replies PASS",
  );

  const approve = async () => {
    await host.click("Approve address");
    await host.p.click("#decision [value=approve]");
    await panel.locator('[data-status="approved"]').waitFor();
  };
  await approve();
  const approved = (await buyer.api("read")).shipping;
  assert.equal(approved.status, "approved");
  const requestId = approved.requestId;
  await anon.api("shippingAddress", { invite, requestId }, 400);
  await visitor.api("shippingAddress", { invite, requestId }, 400);
  await buyer.api("watch");
  await buyer.open("?view=inbox", ".unread");
  const link = buyer.p
    .locator("section")
    .filter({ hasText: "The host approved your shipping request." })
    .getByRole("link", { name: /Open shipping/ });
  await link.click();
  const guestPanel = buyer.p.locator("#shipping-panel[open]");
  await guestPanel.locator("[data-action=showAddress]").click();
  const address = buyer.p.locator("dialog[open] .delivery-address");
  assert.equal(await address.innerText(), office);
  await buyer.fit("shipping-approved-390");
  await host.click("Revoke address");
  await panel.locator('[data-status="revoked"]').waitFor();
  await buyer.api("shippingAddress", { requestId }, 400);
  await address.waitFor({ state: "detached" });
  await buyer.p.getByRole("button", { name: "Access revoked" }).waitFor();
  assert(
    !(await buyer.p.evaluate(
      (value) => document.body.textContent.includes(value),
      office,
    )),
  );
  await approve();
  const beforeChange = (await buyer.api("read")).shipping.requestId;
  await panel.getByText("Edit private address", { exact: true }).click();
  await host.p.fill("textarea[name=address]", otherOffice);
  await host.click("Save address");
  await host.p.click("#decision [value=approve]");
  await panel.locator('[data-status="pending"]').waitFor();
  await buyer.api("shippingAddress", { requestId: beforeChange }, 400);
  const afterChange = (await buyer.api("read")).shipping;
  assert.equal(afterChange.status, "pending");
  await buyer.api("shippingAddress", { requestId: afterChange.requestId }, 400);
  await approve();
  const current = (await buyer.api("read")).shipping.requestId;
  assert.equal(
    (await buyer.api("shippingAddress", { requestId: current })).address,
    otherOffice,
  );
  await buyer.api("release", { gift });
  await buyer.api("shippingAddress", { requestId: current }, 400);
  await buyer.api("reserve", { gift });
  assert.equal((await buyer.api("read")).shipping.status, "available");
  await buyer.api("shippingAddress", { requestId: current }, 400);
  await buyer.api("release", { gift });
  console.log(
    "Address reveal, inbox link, live revocation, address change and release PASS",
  );

  await host.api("publish", { host: "Wishmallow shipping review" });
  try {
    await anon.api("read");
    await anon.api("read", { event: null, directory: true });
    await visitor.api("follow");
    await visitor.api("request", { note: "Where can I send a gift?" }, 400);
    await visitor.api("reserve", { gift });
    assert.equal((await visitor.api("read")).shipping.status, "available");
    await visitor.api("shippingAddress", {}, 400);
    await visitor.api("request", {
      note: "Please approve my public list reservation.",
    });
    const review = (await visitor.api("read")).shipping;
    await visitor.api("shippingAddress", { requestId: review.requestId }, 400);
    await host.open("?view=inbox", ".unread");
    await host.p
      .locator("section")
      .filter({ hasText: visitor.name + " requested your shipping address." })
      .getByRole("link", { name: /Open shipping/ })
      .click();
    await panel.getByText(/Outside your friends list.*Public list/).waitFor();
    await host.click("Deny address");
    await panel.locator('[data-status="denied"]').waitFor();
    const denied = (await visitor.api("read")).shipping;
    assert.equal(denied.status, "denied");
    await visitor.api("shippingAddress", { requestId: denied.requestId }, 400);
    await approve();
    const publicApproval = (await visitor.api("read")).shipping.requestId;
    assert.equal(
      (await visitor.api("shippingAddress", { requestId: publicApproval }))
        .address,
      otherOffice,
    );
    await buyer.api("shippingAddress", { requestId: publicApproval }, 400);
    await anon.api("read");
    await panel.getByText("Edit private address", { exact: true }).click();
    await host.click("Remove address");
    await host.p.click("#decision [value=approve]");
    await host.p.getByText("Address removed", { exact: true }).waitFor();
    assert.equal(await host.p.inputValue("[name=address]"), "");
    assert.equal(await panel.locator('[data-access="approved"]').count(), 0);
    await visitor.api("shippingAddress", { requestId: publicApproval }, 400);
    assert.equal((await visitor.api("read")).shipping.status, "pending");
    await host.api("access", { name: visitor.name, access: "blocked" });
    assert.equal((await visitor.api("read")).shipping, undefined);
    await visitor.api("shippingAddress", { requestId: publicApproval }, 400);
    console.log(
      "Public directory, anonymous visitor, follower, stranger, denial, approval, removal and block PASS",
    );
  } finally {
    if ((await host.api("read")).live) await host.api("publish");
  }
  await host.api("access", { name: visitor.name, access: "guest" });
  await host.api("address", { address: office });
  const price = (await host.api("read")).gifts[0].price;
  const first = Math.floor(price / 2);
  await buyer.api("pledge", { gift, amount: first });
  await visitor.api("pledge", { gift, invite, amount: price - first });
  const note = "Request shipping information as the group buyer.";
  await buyer.api("request", { note }, 400);
  const elect = async () => {
    await buyer.api("volunteer", { gift });
    await visitor.api("pass", { gift });
    assert.equal((await buyer.api("read")).gifts[0].buyer, buyer.name);
    await visitor.api("request", { note }, 400);
  };
  const grant = async () => {
    await buyer.api("request", { note });
    const pending = (await buyer.api("read")).shipping;
    assert.equal(pending.status, "pending");
    await host.api("access", {
      name: buyer.name,
      requestId: pending.requestId,
      access: "approved",
    });
    const { requestId } = (await buyer.api("read")).shipping;
    assert.equal(
      (await buyer.api("shippingAddress", { requestId })).address,
      office,
    );
    await visitor.api("shippingAddress", { requestId }, 400);
    return requestId;
  };
  await elect();
  const elected = await grant();
  await buyer.api("withdraw", { gift });
  await buyer.api("shippingAddress", { requestId: elected }, 400);
  await elect();
  await buyer.api("shippingAddress", { requestId: elected }, 400);
  const prior = await grant();
  const tomorrow = new Date(Date.parse(indiaDate()) + 86400000)
    .toISOString()
    .slice(0, 10);
  await host.api("schedule", { title: initial.title, date: tomorrow });
  await buyer.api("shippingAddress", { requestId: prior }, 400);
  const shipment = await grant();
  await buyer.api("purchase", { gift });
  assert.equal(
    (await buyer.api("shippingAddress", { requestId: shipment })).address,
    office,
  );
  await buyer.api("deliver", { gift });
  await buyer.api("shippingAddress", { requestId: shipment }, 400);
  await buyer.api("request", { note }, 400);
  await host.api("rotate");
  await buyer.api("read", {}, 400);
  console.log(
    "Group buyer, contributor limits, new election, rescheduling and delivery PASS",
  );
}
try {
  await run();
  assert.deepEqual(errors, []);
} finally {
  try {
    if (event && host) {
      const state = await host.api("read");
      if (state.live) await host.api("publish");
      if (state.address) await host.api("removeAddress");
      const final = await host.api("read");
      assert.equal(final.address, "");
      assert.equal(final.live, false);
      console.log("Private event with no saved address", event);
    }
  } finally {
    await browser.close();
  }
}
