// Dates for India, starting in 2026. See docs/festivals.md for sources.
const calendar = {
  Diwali: [
    "11-08",
    "10-29",
    "10-17",
    "11-05",
    "10-26",
    "11-14",
    "11-02",
    "10-22",
    "11-10",
    "10-30",
  ],
  Holi: [
    "03-04",
    "03-22",
    "03-11",
    "03-01",
    "03-20",
    "03-09",
    "03-27",
    "03-16",
    "03-05",
    "03-24",
  ],
  "Raksha Bandhan": [
    "08-28",
    "08-17",
    "08-05",
    "08-23",
    "08-13",
    "08-02",
    "08-20",
    "08-10",
    "08-29",
    "08-18",
  ],
  Eid: [
    "03-21",
    "03-10",
    "02-27",
    "02-15",
    "02-05",
    "01-25",
    "01-15",
    ["01-03", "12-24"],
    "12-13",
    "12-02",
  ],
  Onam: [
    "08-26",
    "09-12",
    "09-01",
    "08-22",
    "09-09",
    "08-30",
    "08-20",
    "09-06",
    "08-28",
    "09-14",
  ],
  Pongal: [
    "01-14",
    "01-15",
    "01-15",
    "01-14",
    "01-14",
    "01-15",
    "01-15",
    "01-14",
    "01-14",
    "01-15",
  ],
};

export const festivalNames = [
  "Valentine’s Day",
  "Friendship Day",
  "Mother’s Day",
  "Father’s Day",
  "Diwali",
  "Holi",
  "Raksha Bandhan",
  "Eid",
  "Christmas",
  "Secret Santa",
  "New Year",
  "Onam",
  "Pongal",
];

const fixedDates = {
  "Valentine’s Day": "02-14",
  Christmas: "12-25",
  "Secret Santa": "12-24",
  "New Year": "01-01",
};

function sundayOfMonth(year, month, ordinal) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (7 - first.getUTCDay()) % 7;
  const day = 1 + offset + (ordinal - 1) * 7;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function dateFor(name, year) {
  if (fixedDates[name]) return `${year}-${fixedDates[name]}`;
  if (name === "Mother’s Day") return sundayOfMonth(year, 5, 2);
  if (name === "Father’s Day") return sundayOfMonth(year, 6, 3);
  if (name === "Friendship Day") return sundayOfMonth(year, 8, 1);
  throw new Error("Missing festival rule.");
}

export function nextFestival(name, from) {
  if (!festivalNames.includes(name))
    throw Error("Choose a supported festival.");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(from) ||
    !Number.isFinite(Date.parse(from)) ||
    !new Date(from).toISOString().startsWith(from)
  )
    throw Error("Choose a valid date.");
  if (calendar[name]) {
    const dates = calendar[name].flatMap((days, index) =>
      [days].flat().map((day) => 2026 + index + "-" + day),
    );
    return dates.find((d) => d >= from) ?? null;
  }
  const year = Number(from.slice(0, 4));
  const date = dateFor(name, year);
  return date >= from ? date : dateFor(name, year + 1);
}
