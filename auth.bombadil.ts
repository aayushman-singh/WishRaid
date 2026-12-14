import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";
const dialogCount = extract(
  (s) => s.document.querySelectorAll("dialog[open]").length,
);
export const oneDialog = always(() => dialogCount.current <= 1);
const buttons = extract(({ document }) =>
  Array.from(
    document.querySelectorAll(
      document.querySelector("dialog[open]")
        ? "dialog .close,dialog [data-action]"
        : "nav button,main [data-action]",
    ),
  ).map((el) => {
    const rect = el.getBoundingClientRect();
    return {
      Click: {
        fingerprint: getFingerprint(el),
        point: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      },
    };
  }),
);
export const toggle = actions(() =>
  buttons.current.length ? buttons.current : ["Wait"],
);
