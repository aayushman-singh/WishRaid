import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const valid = extract(({ document }) => {
  if (!document.querySelector(".addwish")) return true;
  const cards = [...document.querySelectorAll(".idea")];
  const links = cards.map((card) =>
    card.querySelector("a")?.getAttribute("href"),
  );
  return (
    cards.length > 0 &&
    new Set(links).size === cards.length &&
    cards.every(
      (card, i) =>
        card.querySelector("button")?.getAttribute("data-link") === links[i],
    ) &&
    document.querySelectorAll(".gift-ideas [data-op=taste]").length === 1
  );
});
export const uniqueGifts = always(() => valid.current);
const controls = extract(({ document }) =>
  [
    ...document.querySelectorAll(
      ".gift-ideas summary, .gift-ideas [name=reset]",
    ),
  ].flatMap((el) => {
    const box = el.getBoundingClientRect();
    const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    return box.height &&
      el.contains(document.elementFromPoint(point.x, point.y))
      ? [{ Click: { fingerprint: getFingerprint(el), point } }]
      : [];
  }),
);
export const exploreIdeas = actions(() =>
  controls.current.length ? controls.current : ["Wait"],
);
