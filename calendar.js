import { closeInactiveRequests } from "./shipping.js";
import { giftName } from "./public/products.js";
import { advanceEvent, moveEvent, expire } from "./gifting.js";
import { indiaDate, nextAnnualDate, reminderLead } from "./public/dates.js";

export function canVisit(e, name) {
  const member = e.members.find((m) => m.name === name);
  return (
    e.owner === name ||
    (member?.access !== "blocked" && (e.live || member?.key === e.invite))
  );
}

export function calendar(db, vault, people) {
  const events = db.prepare("SELECT id,body FROM events");
  const update = db.prepare("UPDATE events SET body=? WHERE id=?");
  const followers = db.prepare("SELECT name FROM follows WHERE event=?");
  function atomic(work) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  let lastMinute;
  function invalidate() {
    lastMinute = undefined;
  }
  function write(e) {
    invalidate();
    closeInactiveRequests(e);
    const body = vault.seal(e.id, e);
    update.run(body, e.id);
    return body;
  }
  function audience(e) {
    const names = new Set([e.owner]);
    for (const { name } of e.members) if (canVisit(e, name)) names.add(name);
    if (e.live)
      for (const { name } of followers.all(e.id))
        if (canVisit(e, name)) names.add(name);
    return names;
  }
  function announce(e, previous, actor) {
    if (
      previous.date === e.date &&
      previous.title === e.title &&
      previous.yearly === e.yearly
    )
      return;
    for (const name of audience(e)) {
      if (name === actor) continue;
      const renew = e.gifts.some((g) =>
        g.renewals?.some((p) => p.name === name),
      );
      const change =
        previous.date !== e.date
          ? "Date changed from " + previous.date + " to " + e.date + "."
          : previous.title !== e.title
            ? "Name changed from " + previous.title + " to " + e.title + "."
            : e.yearly
              ? "This event now repeats yearly."
              : "This event no longer repeats.";
      people.notify(name, {
        event: e.id,
        title: e.title,
        text:
          change +
          (renew ? " Confirm your pledge again before it counts." : ""),
      });
    }
  }
  function read(row) {
    const e = vault.read(row.id, row.body);
    if (e.yearly && e.date < indiaDate()) {
      const before = { ...e };
      advanceEvent(e);
      if (!e.needsDate) {
        atomic(() => {
          row.body = write(e);
          announce(e, before);
        });
      }
    }
    expire(e);
    closeInactiveRequests(e);
    return e;
  }
  function syncBirthdays(name, day) {
    const date = nextAnnualDate(day);
    for (const r of events.all()) {
      const e = vault.read(r.id, r.body);
      if (
        e.owner !== name ||
        e.occasion !== "My birthday" ||
        !e.yearly ||
        e.date === date
      )
        continue;
      const before = { ...e };
      moveEvent(e, date);
      write(e);
      announce(e, before, name);
    }
  }
  function dueEvents() {
    const minute = Math.floor(Date.now() / 60000);
    if (minute === lastMinute) return;
    const reminders = [];
    const remind = (...args) => reminders.push(args);
    const today = indiaDate();
    const now = Date.now();
    const profiles = new Map();
    function profile(name) {
      if (!profiles.has(name)) profiles.set(name, people.profile(name));
      return profiles.get(name);
    }
    function due(name, key, date) {
      const days = reminderLead(profile(name), key);
      return (
        days >= 0 &&
        date >= today &&
        Date.parse(date) - Date.parse(today) <= days * 86400000
      );
    }
    const birthdays = new Map();
    for (const r of events.all()) {
      const e = read(r);
      if (e.needsDate)
        remind(e.owner, ["calendar", e.id, e.date], {
          event: e.id,
          title: e.title,
          text: "The next festival date is unavailable. Set the date for this event.",
        });
      if (e.date < today) continue;
      const info = { event: e.id, title: e.title };
      if (
        e.occasion === "My birthday" &&
        e.date.slice(5) === profile(e.owner).birthday
      ) {
        if (!birthdays.has(e.owner)) birthdays.set(e.owner, []);
        birthdays.get(e.owner).push(e);
      }
      for (const name of audience(e)) {
        if (due(name, "eventDays", e.date))
          remind(name, ["event", e.id, e.date], {
            ...info,
            text: e.title + " is on " + e.date + ".",
          });
      }
      for (const g of e.gifts) {
        if (g.purchased || g.archived || g.upi) continue;
        const gift = { ...info, gift: g.id };
        if (g.solo && canVisit(e, g.solo)) {
          const hours = reminderLead(profile(g.solo), "holdHours");
          if (
            hours > 0 &&
            g.expiresAt > now &&
            g.expiresAt - now <= hours * 3600000
          )
            remind(g.solo, ["hold", e.id, g.id, g.expiresAt], {
              ...gift,
              text:
                "Your reservation for " +
                giftName(g.title) +
                " expires on " +
                new Date(g.expiresAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                }) +
                " IST.",
            });
        }
        if (g.deadline && !g.buyer) {
          for (const { name } of [...g.team, ...(g.renewals ?? [])]) {
            if (canVisit(e, name) && due(name, "pledgeDays", g.deadline))
              remind(name, ["pledge", e.id, g.id, g.deadline], {
                ...gift,
                text:
                  "Pledges for " +
                  giftName(g.title) +
                  " close on " +
                  g.deadline +
                  ".",
              });
          }
        }
      }
    }
    for (const { sender, recipient } of db
      .prepare("SELECT sender,recipient FROM connections WHERE accepted=1")
      .all()) {
      for (const [name, friend] of [
        [sender, recipient],
        [recipient, sender],
      ]) {
        const day = profile(friend).birthday;
        if (!day) continue;
        const date = nextAnnualDate(day);
        if (!due(name, "eventDays", date)) continue;
        const list = birthdays
          .get(friend)
          ?.find((e) => e.date === date && canVisit(e, name));
        if (list && audience(list).has(name)) continue;
        remind(name, ["birthday", friend, date], {
          event: list?.id,
          title: list?.title,
          text: friend + " has a birthday on " + date + ".",
        });
      }
    }
    atomic(() => people.syncReminders(reminders));
    lastMinute = minute;
  }
  return {
    read,
    write,
    atomic,
    syncBirthdays,
    announce,
    dueEvents,
    invalidate,
  };
}
