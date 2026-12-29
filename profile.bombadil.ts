import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";
const state = extract(({ document }) => {
  const dialogs = document.querySelectorAll("dialog[open]");
  const selector = dialogs.length
    ? "dialog[open] .close, #decision[open] [value=cancel]"
    : "[data-action=editIdentity], [data-action=photoEditor], .more-people, [data-op=connect] input, [data-action=logoutAll], [data-action=copyUsername],.toast:not([hidden]) button";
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
  return {
    choices,
    valid:
      dialogs.length <= 1 &&
      !document.querySelector(".person img") &&
      document.querySelectorAll(".toast:not([hidden])").length <= 1 &&
      !document.querySelector(".hero"),
  };
});
export const singleDialog = always(() => state.current.valid);
export const controls = actions(() =>
  state.current.choices.length ? state.current.choices : ["Wait"],
);
