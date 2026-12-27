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

export function shippingStatus(e, m, areFriends) {
  if (m?.access === "blocked") return "blocked";
  if (!canRequestShipping(e, m)) return "closed";
  if (
    e.address &&
    !m.requiresShippingApproval &&
    (!m.shipping || m.shipping.status === "pending") &&
    areFriends(e.owner, m.name)
  )
    return "friend";
  return m.shipping?.status ?? "available";
}

export function shippingState(e, member, owner, areFriends) {
  if (owner) {
    const automatic = e.members
      .filter(
        (m) =>
          m.shipping?.status === "pending" &&
          shippingStatus(e, m, areFriends) === "friend",
      )
      .map((m) => m.shipping.id);
    return {
      shippingVersion: [e.shippingRevision ?? 0, ...automatic].join(":"),
    };
  }
  const status = shippingStatus(e, member, areFriends);
  if (status === "blocked") return { shippingVersion: status };
  if (status === "closed") return {};
  if (status === "friend")
    return {
      shippingVersion: "friend:" + e.addressVersion,
      shipping: { status },
    };
  return {
    shippingVersion: member.shipping?.id ?? "buyer",
    shipping: member.shipping ? requestDetails(member, status) : { status },
  };
}

export function requestDetails(m, status) {
  return {
    name: m.name,
    note: m.note,
    thread: m.thread,
    status: m.access === "blocked" ? "blocked" : m.shipping ? status : "closed",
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

export function approvedAddress(e, member, b, areFriends) {
  if (shippingStatus(e, member, areFriends) === "friend") {
    check(
      b.requestId === undefined,
      "Shipping access changed. Refresh the event.",
    );
    return e.address;
  }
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
  e.addressVersion = randomUUID();
  changed(e);
  for (const m of e.members) {
    if (!m.shipping) continue;
    changed(e, m);
    if (m.shipping.status !== "approved") continue;
    m.shipping.status = "pending";
    notify(
      m.name,
      "The host changed the shipping address. Check Shipping details in the event.",
    );
  }
}

export function requestShipping(e, m, note, notify, areFriends) {
  check(
    canRequestShipping(e, m),
    "Reserve a gift or become the group buyer first.",
  );
  check(!m.shipping, "You already have a shipping request for this event.");
  check(
    shippingStatus(e, m, areFriends) !== "friend",
    "You have access as a friend. Select Show address.",
  );
  m.note = note;
  delete m.thread;
  m.access = "guest";
  m.shipping = { date: e.date, status: "pending" };
  changed(e, m);
  notify(e.owner, m.name + " requested your shipping address.");
}

export function replyToRequest(e, m, b, host, text, notify, areFriends) {
  activeRequest(e, m, b);
  check(
    shippingStatus(e, m, areFriends) === "pending",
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

export function reviewRequest(e, m, b, notify, areFriends) {
  check(m?.note, "Shipping request unavailable.");
  if (b.access === "blocked" || b.access === "guest") {
    const block = b.access === "blocked";
    check(block !== (m.access === "blocked"), "This guest's access changed.");
    m.access = b.access;
    m.requiresShippingApproval = true;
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
  const status = shippingStatus(e, m, areFriends);
  if (b.access === "approved") {
    check(e.address, "Save a shipping address before approval.");
    check(
      status !== "approved" && status !== "friend",
      "This buyer already has access.",
    );
    notify(
      m.name,
      "The host approved your shipping request. Select Show address in the event.",
    );
  } else if (b.access === "denied") {
    check(status === "pending", "This request is no longer pending.");
    notify(m.name, "The host denied your shipping request.");
  } else {
    check(
      b.access === "revoked" && (status === "approved" || status === "friend"),
      "Select a valid shipping decision.",
    );
    notify(m.name, "The host revoked your access to the shipping address.");
  }
  request.status = b.access;
  if (b.access === "approved") delete m.requiresShippingApproval;
  else m.requiresShippingApproval = true;
  changed(e, m);
}
