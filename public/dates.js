import { festivalNames, nextFestival } from "./festivals.js";
export { festivalNames, nextFestival };

export const reminders = {
  eventDays: {
    label: "Events and birthdays",
    unit: "day",
    initial: 7,
    choices: [0, 1, 3, 7, 14],
  },
  pledgeDays: {
    label: "Pledge deadlines",
    unit: "day",
    initial: 1,
    choices: [0, 1, 3, 7],
  },
  holdHours: {
    label: "Reservation expiry",
    unit: "hour",
    initial: 6,
    choices: [1, 6, 12, 24, 48],
  },
};
export function reminderLead(profile, key) {
  return profile.reminders?.[key] ?? reminders[key].initial;
}
export function annualPreset(name) {
  return (
    name === "My birthday" ||
    name === "Anniversary" ||
    festivalNames.includes(name)
  );
}
export const indiaDate = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);

export function nextAnnualDate(day) {
  const today = indiaDate();
  const year = Number(today.slice(0, 4));
  for (let y = year; y <= year + 8; y++) {
    const date = y + "-" + day;
    if (
      date >= today &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date)
    )
      return date;
  }
  throw Error("Invalid annual date.");
}
