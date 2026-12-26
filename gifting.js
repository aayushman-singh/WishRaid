import {
  indiaDate,
  nextAnnualDate,
  festivalNames,
  nextFestival,
} from "./public/dates.js";
import { check } from "./preview.js";

export const paise = (value) => Math.round(value * 100);
export const total = (g) => g.team.reduce((n, p) => n + paise(p.amount), 0);
export function splitOffer(g, mine) {
  const remaining = paise(g.price) - total(g) + (mine ? paise(mine.amount) : 0);
  const people = g.team.length + (mine ? 0 : 1);
  const count = Math.max(2, people);
  return {
    remaining,
    count,
    first: people === 1,
    share: Math.ceil(remaining / count),
  };
}
export function endOfDay(date) {
  check(
    typeof date === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date),
    "Choose a valid date.",
  );
  return Date.parse(date + "T23:59:59.999+05:30");
}
export function requestConfirmation(g) {
  check(!g.upi && !g.purchased, "This gift has a locked price.");
  for (const { name, amount } of g.team) {
    (g.renewals ??= []).push({ name, amount });
  }
  delete g.buyer;
  g.team = [];
}

export function moveEvent(e, date) {
  endOfDay(date);
  const previous = e.date;
  if (previous === date) return;
  const shift = Date.parse(date) - Date.parse(previous);
  const newOccurrence = previous < indiaDate() && date >= indiaDate();
  for (const g of e.gifts) {
    if (g.previousDate) continue;
    if (newOccurrence && (g.purchased || g.delivered || g.upi)) {
      g.previousDate = previous;
      g.archived = true;
      continue;
    }
    if (g.purchased || g.upi) continue;
    if (
      g.team.length &&
      (newOccurrence || previous.slice(0, 4) !== date.slice(0, 4))
    ) {
      requestConfirmation(g);
    }
    if (g.deadline) {
      g.deadline = new Date(Date.parse(g.deadline) + shift)
        .toISOString()
        .slice(0, 10);
      endOfDay(g.deadline);
    }
  }
  e.date = date;
}

export function advanceEvent(e) {
  const today = indiaDate();
  if (!e.yearly || e.date >= today) return;
  const nextYear =
    e.occasion === "Eid" ? today : Number(e.date.slice(0, 4)) + 1 + "-01-01";
  const next = festivalNames.includes(e.occasion)
    ? nextFestival(e.occasion, today > nextYear ? today : nextYear)
    : nextAnnualDate(e.date.slice(5));
  if (next) moveEvent(e, next);
  else e.needsDate = true;
}

export function expire(e) {
  for (const g of e.gifts) {
    if (g.solo && !g.purchased && g.expiresAt <= Date.now()) {
      delete g.solo;
      delete g.expiresAt;
    }
  }
}
export function describe(g, me, owner, blocked, address, day) {
  const {
    id,
    title,
    image,
    link,
    price,
    outOfStock,
    note,
    priority,
    archived,
    deadline,
  } = g;
  const item = {
    previousDate: g.previousDate,
    checkedAt: g.checkedAt,
    shopError: g.shopError,
    wasPrice: g.wasPrice,
    id,
    title,
    image,
    link,
    price,
    outOfStock,
    note,
    priority,
    archived,
    deadline,
  };
  if (owner) {
    if (
      g.delivered &&
      Date.now() >= endOfDay(g.previousDate ?? day) - 86399999
    ) {
      item.reveal = true;
      item.opened = g.opened;
      if (g.opened) {
        item.card = g.card;
        item.thanks = g.thanks;
      }
    }
    return item;
  }
  if (!me || blocked) return archived ? null : item;
  const mine = g.team.find((p) => p.name === me);
  const buyer = g.solo === me || g.buyer === me;
  if (archived && !buyer && !mine) return null;
  Object.assign(item, {
    renewal: g.renewals?.find((p) => p.name === me)?.amount,
    reserved: !!g.solo,
    mine: g.solo === me,
    total: total(g) / 100,
    split: splitOffer(g, mine),
    closed: !!deadline && Date.now() > endOfDay(deadline),
    purchased: g.purchased,
    delivered: g.delivered,
  });
  if (buyer)
    Object.assign(item, { address, expiresAt: g.expiresAt, card: g.card });
  if (mine || buyer) item.thanks = g.thanks;
  if (mine)
    Object.assign(item, {
      team: g.team.map(({ name, amount, ready, vote, sent, received }) => ({
        name,
        amount,
        ready,
        vote,
        sent,
        received,
      })),
      buyer: g.buyer,
      messages: g.messages.slice(mine.joinedAtMessage),
      upi: g.upi,
    });
  return item;
}
export function updateWish(g, action, b, field, eventDate) {
  check(g, "Gift unavailable.");
  check(
    !g.previousDate || ["open", "thanks"].includes(action),
    "This gift belongs to a past event.",
  );
  switch (action) {
    case "edit": {
      check(
        typeof b.note === "string" && b.note.length <= 500,
        "Check your notes.",
      );
      check(
        ["Must have", "Would love", "Nice to have"].includes(b.priority),
        "Select a priority.",
      );
      if (b.deadline)
        check(
          endOfDay(b.deadline) <= endOfDay(eventDate),
          "The deadline must be on or before the event.",
        );
      g.deadline = b.deadline || null;
      g.priority = b.priority;
      g.note = b.note.trim();
      break;
    }
    case "archive":
    case "restore":
      g.archived = action === "archive";
      break;
    case "open":
      check(
        g.delivered &&
          Date.now() >= endOfDay(g.previousDate ?? eventDate) - 86399999,
        "This gift is not ready.",
      );
      g.opened = true;
      break;
    case "thanks":
      check(g.opened && !g.thanks, "This card is unavailable.");
      g.thanks = field("message", 500);
      break;
    default:
      check(false, "Owner action unavailable.");
  }
}
export function recordProgress(g, me, action, b, field) {
  if (["purchase", "deliver", "card"].includes(action)) {
    check(
      me === g.solo || me === g.buyer,
      "Only the buyer can update this gift.",
    );
    if (action === "purchase") {
      check(
        (!g.archived || (g.previousDate && g.upi)) && !g.purchased,
        "This gift is no longer open.",
      );
      g.purchased = Date.now();
      delete g.expiresAt;
    } else if (action === "deliver") {
      check(g.purchased && !g.delivered, "Mark the gift as purchased first.");
      g.delivered = Date.now();
    } else {
      check(
        g.purchased && !g.delivered,
        "Add a card after purchase and before delivery.",
      );
      g.card = field("message", 500);
    }
    return true;
  }
  if (action !== "sent" && action !== "received") return false;
  check(g.upi, "The buyer has not shared payment details.");
  const p = g.team.find((p) => p.name === (action === "sent" ? me : b.name));
  check(p && p.name !== g.buyer, "Check the contributor.");
  if (action === "sent") {
    check(!p.sent, "Already reported.");
    p.sent = Date.now();
  } else {
    check(
      me === g.buyer && p.sent && !p.received,
      "Only the buyer can confirm a reported payment.",
    );
    p.received = Date.now();
  }
  return true;
}
