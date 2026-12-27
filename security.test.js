import test from "node:test";
import assert from "node:assert/strict";
import { idle } from "./security.js";

test("Public event pages and updates omit private shipping data for signed-out visitors", async () => {
  const origin = "https://wishmallow.xyz";
  async function read(data) {
    const response = await fetch(origin + "/api", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    assert.equal(response.status, 200);
    return response.json();
  }
  const { directory } = await read({ action: "read", directory: true });
  assert.ok(directory.length, "This check needs a published event.");
  const event = directory[0].id;
  const page = await read({ action: "read", event });
  const update = await read({ action: "watch", event });
  assert.equal(page.live, true);
  assert.equal(update.signedIn, false);
  for (const item of [...directory, page, update]) {
    for (const field of ["address", "members", "shipping", "shippingVersion"])
      assert.equal(Object.hasOwn(item, field), false, field);
  }
});

test("The production browser and server use the same inactivity limit", async () => {
  const response = await fetch("https://wishmallow.xyz/config");
  assert.equal(response.status, 200);
  const config = await response.json();
  assert.equal(config.idle, idle);
  assert.equal(idle, 1800000);
});

test("The live homepage restricts scripts and embedding", async () => {
  const response = await fetch("https://wishmallow.xyz/");
  await response.body.cancel();
  assert.equal(response.status, 200);
  const policy = response.headers.get("content-security-policy");
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(
    policy,
    /script-src 'self' https:\/\/accounts\.google\.com\/gsi\/client;/,
  );
  assert.match(policy, /base-uri 'none'/);
  assert.match(policy, /object-src 'none'/);
  assert.equal(response.headers.get("x-powered-by"), null);
  assert.equal(
    response.headers.get("strict-transport-security"),
    "max-age=31536000",
  );
});
