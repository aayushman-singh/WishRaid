import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";
const safe = extract(
  ({ document }) =>
    !document.querySelector(
      "[data-action=reserve], [data-action=purchase], [data-op=pledge]",
    ) && document.querySelectorAll("[data-gift]").length <= 1,
);
export const hostView = always(() => safe.current);
const controls = extract(({ document }) =>
  Array.from(document.querySelectorAll("main summary"))
    .filter((el) => el.getBoundingClientRect().height > 0)
    .map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        Click: {
          fingerprint: getFingerprint(el),
          point: {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          },
        },
      };
    }),
);
export const edit = actions(() =>
  controls.current.length ? controls.current : ["Wait"],
);
