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
