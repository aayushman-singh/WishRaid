import test from "node:test";
import assert from "node:assert/strict";
import { idle } from "./security.js";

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
