import assert from "node:assert/strict";

export async function checkFriendShipping({
  host,
  buyer,
  visitor,
  anon,
  event,
  gift,
  initial,
  office,
  otherOffice,
}) {
  const { invite } = initial;
  const show = buyer.p.locator(".slot [data-action=showAddress]");
  const dialog = buyer.p.locator("dialog[open] .delivery-address");
  const hidden = async () => {
    await dialog.waitFor({ state: "detached" });
    assert.equal(await buyer.p.locator(".delivery-address").textContent(), "");
  };
  const details = async (person) => (await person.api("read")).shipping;
  const pendingCount = async () =>
    (await host.api("read", { event: null })).lists.find((e) => e.id === event)
      .shippingPending;
  const blocked = async (person, data = {}) =>
    person.api("shippingAddress", data, 400);
  const reveal = async (person, address, data = {}) =>
    assert.equal((await person.api("shippingAddress", data)).address, address);
  const friendAccess = async (person) => {
    assert.deepEqual(await details(person), { status: "friend" });
    assert.equal((await person.api("watch")).shipping, undefined);
    await reveal(person, office);
  };
  await host.api("address", { address: office });
  for (const person of [anon, visitor, buyer]) {
    assert.equal((await person.api("read", { invite })).shipping, undefined);
    await blocked(person, { invite });
  }
  await buyer.open();
  await buyer.click("Reserve solo");
  await show.waitFor();
  assert.equal(await buyer.p.locator("[data-op=request]").count(), 0);
  await friendAccess(buyer);
  await buyer.api("request", { note: "Check shipping access." }, 400);
  assert.deepEqual((await host.api("read")).members, []);
  assert.equal(await pendingCount(), 0);
  await show.click();
  assert.equal(await dialog.innerText(), office);
  await buyer.fit("friend-shipping-390");
  const version = (await buyer.api("watch")).shippingVersion;
  await host.api("address", { address: otherOffice });
  assert.notEqual((await buyer.api("watch")).shippingVersion, version);
  await hidden();
  await buyer.p
    .getByText("Shipping details changed. Check the event.", { exact: true })
    .waitFor();
  await show.click();
  assert.equal(await dialog.innerText(), otherOffice);
  await host.api("removeAddress");
  await blocked(buyer);
  await hidden();
  await buyer.p.locator(".slot [data-action=shipping]").waitFor();
  await host.api("address", { address: office });
  await show.click();
  assert.equal(await dialog.innerText(), office);
  await host.api("disconnect", { name: buyer.name });
  await blocked(buyer);
  await hidden();
  assert.equal((await details(buyer)).status, "available");
  console.log(
    "Solo friend, private invitation, address change, removal and unfriend PASS",
  );

  await buyer.click("Ask for shipping details");
  await buyer.p.fill("[name=note]", "Please confirm the delivery address.");
  await buyer.click("Request shipping details");
  await buyer.p.getByText("Request sent", { exact: true }).waitFor();
  const pending = await details(buyer);
  assert.equal(pending.status, "pending");
  await blocked(buyer, { requestId: pending.requestId });
  await host.api("connect", { name: buyer.name });
  await blocked(buyer);
  assert.equal(await pendingCount(), 1);
  await host.open("?event=" + event + "&shipping=1");
  const panel = host.p.locator("#shipping-panel");
  await panel.locator("[data-status=pending]").waitFor();
  await buyer.api("accept", { name: host.name });
  await friendAccess(buyer);
  assert.equal(await pendingCount(), 0);
  await panel.locator("[data-status=friend]").waitFor();
  await show.waitFor();
  await buyer.api("disconnect", { name: host.name });
  await blocked(buyer);
  assert.equal(await pendingCount(), 1);
  await panel.locator("[data-status=pending]").waitFor();
  await host.click("Approve address");
  await host.p.click("#decision [value=approve]");
  await panel.locator("[data-status=approved]").waitFor();
  const approval = await details(buyer);
  assert.equal(approval.status, "approved");
  await reveal(buyer, office, { requestId: approval.requestId });
  for (const person of [visitor, anon])
    await blocked(person, { invite, requestId: approval.requestId });
  await host.click("Revoke address");
  await panel.locator("[data-status=revoked]").waitFor();
  await blocked(buyer, { requestId: approval.requestId });
  await buyer.api("connect", { name: host.name });
  await host.api("accept", { name: buyer.name });
  await blocked(buyer);
  await buyer.api("release", { gift });
  await buyer.api("reserve", { gift });
  await blocked(buyer);
  assert.equal((await details(buyer)).status, "available");
  await buyer.api("request", { note: "Please review this reservation." });
  const decide = async (access) =>
    host.api("access", {
      name: buyer.name,
      access,
      requestId: (await details(buyer))?.requestId,
    });
  await decide("denied");
  assert.equal((await details(buyer)).status, "denied");
  await blocked(buyer);
  await decide("approved");
  const restored = await details(buyer);
  await reveal(buyer, office, { requestId: restored.requestId });
  await buyer.api("release", { gift });
  await buyer.api("reserve", { gift });
  await friendAccess(buyer);
  await decide("blocked");
  await blocked(buyer);
  await decide("guest");
  await buyer.api("reserve", { gift });
  await blocked(buyer);
  assert.equal((await details(buyer)).status, "available");
  await buyer.api("release", { gift });
  console.log(
    "Pending friendship, live queue, approval, revocation, denial, block and unblock PASS",
  );

  await host.api("publish", { host: "Wishmallow delivery check" });
  try {
    await anon.api("read");
    await blocked(anon);
    await visitor.api("follow");
    await blocked(visitor);
    await visitor.api("reserve", { gift });
    assert.equal((await details(visitor)).status, "available");
    await blocked(visitor);
    await visitor.api("connect", { name: host.name });
    await blocked(visitor);
    await host.api("accept", { name: visitor.name });
    await friendAccess(visitor);
    await visitor.api("release", { gift });
    await blocked(visitor);
  } finally {
    if ((await host.api("read")).live) await host.api("publish");
  }
  console.log(
    "Public visitor, follower, stranger reservation and accepted friendship PASS",
  );

  await host.api("inviteFriends", { name: visitor.name });
  const price = initial.gifts[0].price;
  const first = Math.floor(price / 2);
  await visitor.api("pledge", { gift, amount: first });
  await buyer.api("pledge", { gift, amount: price - first });
  await blocked(visitor);
  await visitor.api("volunteer", { gift });
  await blocked(visitor);
  await buyer.api("pass", { gift });
  await friendAccess(visitor);
  await blocked(buyer);
  await visitor.api("withdraw", { gift });
  await blocked(visitor);
  await visitor.api("leave", { gift });
  await buyer.api("leave", { gift });
  console.log("Group contributors, elected friend and buyer withdrawal PASS");
}
