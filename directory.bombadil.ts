import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const valid = extract(
  ({ document }) =>
    document.querySelectorAll("dialog[open]").length <= 1 &&
    !document.querySelector(".confirm-follow") &&
    [...document.querySelectorAll(".public-event")].every(
      (row) =>
        row.querySelector(".code") &&
        row.querySelector("[data-action=chooseFollow]"),
    ),
);
export const guestNavigation = always(() => valid.current);
const links = extract(({ document }) =>
  Array.from(
    document.querySelectorAll(
      document.querySelector("dialog[open]")
        ? "dialog .close, dialog [data-action]"
        : ".public-event a, .followbar a, [data-action=chooseFollow]",
    ),
  )
    .filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.height > 0 && rect.top >= 0 && rect.bottom < 660;
    })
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
export const explore = actions(() =>
  links.current.length ? links.current : ["Wait"],
);
