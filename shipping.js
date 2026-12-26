import { randomUUID } from "node:crypto";
import { check } from "./preview.js";
import { indiaDate } from "./public/dates.js";

export function canRequestShipping(e, member) {
  if (
    !member ||
    member.access === "blocked" ||
    (!e.live && member.key !== e.invite)
  )
    return false;
  return e.gifts.some(
    (g) =>
      !g.delivered &&
      !g.previousDate &&
      ((!g.archived && e.date >= indiaDate()) || g.purchased || g.upi) &&
      (g.buyer === member.name ||
        (g.solo === member.name && (g.purchased || g.expiresAt > Date.now()))),
  );
}

function changed(e, member) {
  e.shippingRevision = (e.shippingRevision ?? 0) + 1;
  if (member?.shipping) member.shipping.id = randomUUID();
}

export function closeInactiveRequests(e) {
  for (const m of e.members) {
    if (
      m.shipping &&
      (m.shipping.date !== e.date || !canRequestShipping(e, m))
    ) {
      delete m.shipping;
      changed(e);
    }
  }
}

export function shippingVersion(e, member, owner) {
  if (owner) return e.shippingRevision ?? 0;
  if (member?.access === "blocked") return "blocked";
  if (canRequestShipping(e, member)) return member.shipping?.id ?? "buyer";
}

export function requestDetails(m) {
  return {
    name: m.name,
    note: m.note,
    thread: m.thread,
    status:
      m.access === "blocked" ? "blocked" : (m.shipping?.status ?? "closed"),
    requestId: m.shipping?.id,
  };
}

function activeRequest(e, member, b) {
  check(
    canRequestShipping(e, member) &&
      member.shipping &&
      member.shipping.id === b.requestId,
    "This shipping request changed or expired. Refresh the event.",
  );
  return member.shipping;
}

export function approvedAddress(e, member, b) {
  const request = activeRequest(e, member, b);
  check(
    request.status === "approved" && e.address,
    "The host must approve your shipping request first.",
  );
  return e.address;
}

export function saveAddress(e, address, notify) {
  if (address === e.address) return;
  e.address = address;
  changed(e);
  for (const m of e.members) {
    if (!m.shipping) continue;
    changed(e, m);
    if (m.shipping.status !== "approved") continue;
    m.shipping.status = "pending";
    notify(
      m.name,
      "The host changed the shipping address. Your request needs approval again.",
    );
  }
}

export function requestShipping(e, m, note, notify) {
  check(
    canRequestShipping(e, m),
    "Reserve a gift or become the group buyer first.",
  );
  check(!m.shipping, "You already have a shipping request for this event.");
  m.note = note;
  delete m.thread;
  m.access = "guest";
  m.shipping = { date: e.date, status: "pending" };
  changed(e, m);
  notify(e.owner, m.name + " requested your shipping address.");
}

export function replyToRequest(e, m, b, host, text, notify) {
  const request = activeRequest(e, m, b);
  check(
    request.status === "pending",
    "This shipping request is no longer pending.",
  );
  (m.thread ??= []).push({ host, text });
  changed(e, m);
  notify(
    host ? m.name : e.owner,
    host
      ? "The host replied to your shipping request."
      : m.name + " replied about shipping.",
  );
}

export function reviewRequest(e, m, b, notify) {
  check(m?.note, "Shipping request unavailable.");
  if (b.access === "blocked" || b.access === "guest") {
    const block = b.access === "blocked";
    check(block !== (m.access === "blocked"), "This guest's access changed.");
    m.access = b.access;
    delete m.shipping;
    changed(e);
    notify(
      m.name,
      block
        ? "The host blocked your access."
        : "The host removed the block. Address approval is still required.",
    );
    return;
  }
  const request = activeRequest(e, m, b);
  if (b.access === "approved") {
    check(e.address, "Save a shipping address before approval.");
    check(request.status !== "approved", "You already approved this request.");
    notify(
      m.name,
      "The host approved your shipping request. Select Show address in the event.",
    );
  } else if (b.access === "denied") {
    check(request.status === "pending", "This request is no longer pending.");
    notify(m.name, "The host denied your shipping request.");
  } else {
    check(
      b.access === "revoked" && request.status === "approved",
      "Select a valid shipping decision.",
    );
    notify(m.name, "The host revoked your access to the shipping address.");
  }
  request.status = b.access;
  changed(e, m);
}
