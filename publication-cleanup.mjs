import assert from "node:assert/strict";

// Capture the host session before the test leaves the event page.
export function privateAfterTest(host) {
  const url = new URL(host.url());
  const event = url.searchParams.get("event");
  assert(event);
  async function call(action) {
    const response = await host.request.post(url.origin + "/api", {
      headers: { Origin: url.origin },
      data: { event, action },
    });
    assert.equal(response.status(), 200, action + " for test event " + event);
    return response.json();
  }
  return async () => {
    const current = await call("read");
    assert(current.owner);
    if (current.live) {
      await call("publish");
      assert.equal((await call("read")).live, false);
      console.log("Restored private event", event);
    }
  };
}
