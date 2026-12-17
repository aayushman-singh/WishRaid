import { request } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const baseURL = "https://wishmallow.xyz";
let event, invite, gift;
async function client(register) {
  const ctx = await request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL },
  });
  const call = async (action, data = {}, status = 200) => {
    const r = await ctx.post("/api", {
      data: { event, invite, gift, action, ...data },
    });
    const body = await r.json();
    if (status) assert.equal(r.status(), status, action + " " + body.error);
    return body;
  };
  if (register) {
    call.nameId = "audit-" + randomUUID().slice(0, 8);
    await call("register", { name: call.nameId, password: randomUUID() });
  }
  return call;
}
const host = await client(true),
  anon = await client(false);
const team = await Promise.all(Array.from({ length: 5 }, () => client(true)));
const [a, b, c, d, e] = team;
console.log(
  host.nameId,
  team.map((p) => p.nameId),
);
event = (
  await host("create", {
    title: "Wishmallow group acceptance",
    date: new Date().toISOString().slice(0, 10),
  })
).id;
invite = (await host("read")).invite;
console.log(event);
const link = "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3";
await host("add", { link });
let g = (await host("read")).gifts[0];
gift = g.id;
console.log(gift, g.price);

const view = async (p) => (await p("read")).gifts.find((x) => x.id === gift);
await anon("reserve", {}, 400);
await a("reserve");
await b("purchase", {}, 400);
await a("deliver", {}, 400);
await a("request", { note: "Check address request revocation" });
await host("access", { name: a.nameId, access: "blocked" });
assert.equal((await view(b)).reserved, false);
await a("reserve", {}, 400);
await host("access", { name: a.nameId, access: "guest" });
await b("reserve");
await host("rotate");
await b("read", {}, 400);
invite = (await host("read")).invite;
assert.equal((await view(c)).reserved, false);
await host("publish", { host: "Wishmallow group acceptance" });
try {
  await b("reserve", { invite: null });
} finally {
  await host("publish");
}
assert.equal((await view(c)).reserved, false);
console.log("Released after block, rotation and privacy change");
const part = Math.floor(g.price / 5);
await a("pledge", { amount: part });
await a("change", { amount: part - 1 });
assert.equal((await view(a)).total, part - 1);
await a("change", { amount: part });
await a("chat", { message: "Wishmallow chat access check" });
await b("pledge", { amount: 1 });
assert.equal((await view(b)).messages.length, 0);
await b("chat", { message: "Wishmallow message retention check" });
await b("leave");
assert.equal((await view(a)).messages.length, 2);
for (const p of [b, c, d, e])
  await p("pledge", { amount: p === e ? g.price - 4 * part : part });
assert.equal((await view(b)).messages.length, 0);
await a("volunteer");
await b("volunteer");
for (const p of [a, b, c]) await p("vote", { name: a.nameId });
assert.equal((await view(e)).buyer, a.nameId);
assert.equal((await view(host)).team, undefined);
assert.equal((await view(anon)).buyer, undefined);
console.log("Chat boundaries and majority election passed");
await e("purchase", {}, 400);
await a("sent", {}, 400);
await host("open", {}, 400);
await host("rotate");
invite = (await host("read")).invite;
assert.equal((await view(b)).total, 0);
console.log("Expired pledges released");
const dashboard = async (p) => p("read", { event: null });
const awards = (await dashboard(a)).badges;
assert.deepEqual(
  awards.filter((badge) => badge.won).map((badge) => badge.name),
  ["Team player", "Party leader", "First dibs", "High five"],
);
assert.deepEqual(
  (await dashboard(host)).badges
    .filter((badge) => badge.won)
    .map((badge) => badge.name),
  ["Wish maker"],
);
assert.equal(
  (await dashboard(host)).badges.filter(
    (badge) => badge.secret && !badge.name && !badge.goal,
  ).length,
  3,
);
const revealed = [];
for (let i = 0; i < 4; i++) {
  const { badge, more } = await a("claimBadges");
  revealed.push(badge.name);
  assert.equal(more, i < 3);
}
assert.deepEqual(revealed, [
  "First dibs",
  "Team player",
  "High five",
  "Party leader",
]);
assert.deepEqual(await a("claimBadges"), { more: false });
assert.equal((await dashboard(a)).hasAwards, false);
console.log("Permanent badges, secret goals and one-time reveals passed");
