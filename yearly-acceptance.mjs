import { indiaDate } from "./public/dates.js";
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
  buyer = await client(true);
const yesterday = new Date(Date.now() + 19800000 - 86400000)
  .toISOString()
  .slice(0, 10);
event = (await host("create", { title: "Yearly wishlist", date: indiaDate() }))
  .id;
invite = (await host("read")).invite;
console.log(host.nameId, buyer.nameId, event);
await host("add", {
  link: "https://www.apple.com/in/shop/buy-airpods/airpods-pro-3",
});
gift = (await host("read")).gifts[0].id;
console.log("History", gift);
await buyer("reserve");
await buyer("purchase");
await buyer("deliver");
await host("add", {
  link: "https://www.boat-lifestyle.com/products/airdopes-141",
});
const wish = (await host("read")).gifts.find((g) => g.id !== gift);
console.log("Active", wish.id);
await host("edit", {
  gift: wish.id,
  priority: "Would love",
  note: "",
  deadline: indiaDate(),
});
await host("schedule", { title: "Yearly wishlist", date: yesterday });
await buyer("reserve", { gift: wish.id }, 400);
await buyer("pledge", { gift: wish.id, amount: wish.price }, 400);
await buyer("repeat", { yearly: true }, 400);
await host("repeat", { yearly: true });
const current = await host("read");
assert.equal(current.yearly, true);
assert.equal(current.invite, invite);
assert(current.date > yesterday);
assert.equal(current.date.slice(5), yesterday.slice(5));
assert.equal(current.gifts.length, 2);
const old = current.gifts.find((g) => g.id === gift);
assert.equal(old.previousDate, yesterday);
assert(old.archived && old.reveal);
assert.equal(
  current.gifts.find((g) => g.id === wish.id).deadline,
  current.date,
);
await host("restore", {}, 400);
await host("open");
await host("thanks", { message: "Thank you" });
assert.equal(
  (await buyer("read")).gifts.find((g) => g.id === gift).thanks,
  "Thank you",
);
const list = (await host("read", { event: null })).lists.find(
  (e) => e.id === event,
);
assert.equal(list.count, 1);
assert.equal(list.date, current.date);
assert.equal(list.yearly, true);
console.log("Yearly wishlist PASS", list.date);
