import catalog from "./gift-catalog.json" with { type: "json" };
import { ages, interests } from "./public/gift-options.js";
import { check } from "./preview.js";

const categories = [
  ["Gaming", /gaming|keyboard|mouse|gamepad|graphics card|playstation|xbox/i],
  ["Audio", /headphone|headset|earbud|earphone|speaker|soundbar|airpods/i],
  ["Fitness", /smart.?watch|fitness|yoga|running|dumbbell/i],
  [
    "Cooking",
    /mixer|grinder|cookware|blender|oven|microwave|air fryer|toaster/i,
  ],
  [
    "Appliances",
    /refrigerator|fridge|washing machine|dishwasher|vacuum cleaner/i,
  ],
];

export function setTaste(profile, { ageBand, interest, reset }) {
  check(ageBand === "" || ages.includes(ageBand), "Choose an age range.");
  check(interest === "" || interests.includes(interest), "Choose an interest.");
  profile.ageBand = ageBand;
  profile.interest = interest;
  if (reset === "on") delete profile.recentTopics;
}

function productPath(link) {
  const url = new URL(link);
  return url.origin + url.pathname.replace(/\/$/, "");
}
export function learn(profile, gift) {
  const topic =
    catalog.find((item) => productPath(item.link) === productPath(gift.link))
      ?.topic ??
    categories.find(([, pattern]) => pattern.test(gift.title))?.[0];
  if (topic)
    profile.recentTopics = [topic, ...(profile.recentTopics ?? [])].slice(
      0,
      12,
    );
}

export function ideas(event, profile) {
  const occasion = event.occasion || event.title;
  if (/baby shower|first birthday/i.test(occasion)) return [];
  const home = /wedding|housewarming|engagement|marriage|anniversary/i.test(
    occasion,
  );
  const existing = new Set(
    event.gifts.filter((g) => !g.previousDate).map((g) => productPath(g.link)),
  );
  const recent = profile.recentTopics ?? [];
  const scores = new Map(
    interests.map((topic) => {
      const learned = recent.reduce(
        (sum, t, i) => sum + (topic === t ? 3 * 0.8 ** i : 0),
        0,
      );
      const affinity = topic === profile.interest ? 5 : 0;
      let initial = 0;
      if (home) initial = topic === "Appliances" ? 2 : 1;
      else if (["18–24", "Under 18"].includes(profile.ageBand))
        initial = ["Gaming", "Audio"].includes(topic) ? 2 : 0;
      else if (profile.ageBand === "25–34")
        initial = topic === "Fitness" ? 2 : 0;
      else if (["35–54", "55+"].includes(profile.ageBand))
        initial = topic === "Cooking" ? 2 : 0;
      return [
        topic,
        { score: initial + affinity + learned, learned, affinity },
      ];
    }),
  );
  const ranked = catalog
    .filter(
      (item) =>
        !existing.has(productPath(item.link)) &&
        (!home || ["Cooking", "Appliances"].includes(item.topic)) &&
        (home ||
          item.topic !== "Appliances" ||
          scores.get(item.topic).affinity ||
          scores.get(item.topic).learned),
    )
    .map((item) => {
      const { score, learned, affinity } = scores.get(item.topic);
      const reason = affinity
        ? "Your interest"
        : learned
          ? "Past picks"
          : home
            ? "For your home"
            : item.topic;
      return { ...item, reason, score };
    })
    .sort((a, b) => {
      const essential = (item) =>
        home && ["mixer", "washer", "fridge"].includes(item.kind);
      return Number(essential(b)) - Number(essential(a)) || b.score - a.score;
    });
  const result = [];
  const kinds = new Set();
  while (ranked.length) {
    const i = ranked.findIndex((item) => !kinds.has(item.kind));
    const [item] = ranked.splice(i < 0 ? 0 : i, 1);
    kinds.add(item.kind);
    result.push(item);
  }
  return result.map(({ name, link, image, reason }) => ({
    name,
    link,
    image,
    reason,
  }));
}
