import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";
const state = extract(({ document }) => {
  const dialogs = document.querySelectorAll("dialog[open]");
  const selector = dialogs.length
    ? "#decision[open] [value=cancel]"
    : ".slot .stack summary,.slot [data-action=deleteWish],.slot [data-action=archive]";
  const choices = Array.from(document.querySelectorAll(selector)).flatMap(
    (el) => {
      const rect = el.getBoundingClientRect();
      const x = rect.left + rect.width / 2,
        y = rect.top + rect.height / 2;
      if (!rect.height || !el.contains(document.elementFromPoint(x, y)))
        return [];
      return [{ Click: { fingerprint: getFingerprint(el), point: { x, y } } }];
    },
  );
  const cards = Array.from(document.querySelectorAll(".slot"));
  const independent = cards.every(
    (card) =>
      card.offsetWidth <= 360 &&
      (card.querySelector("details[open]") ||
        card.getBoundingClientRect().bottom -
          card.querySelector(".stack").getBoundingClientRect().bottom <
          32),
  );
  return {
    choices,
    valid:
      independent &&
      dialogs.length <= 1 &&
      document.querySelectorAll(".toast:not([hidden])").length <= 1 &&
      !document.querySelector(".hero"),
  };
});
export const independentEditors = always(() => state.current.valid);
export const controls = actions(() =>
  state.current.choices.length ? state.current.choices : ["Wait"],
);
