import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const ready = extract(({ document }) => {
  if (document.querySelector("main[aria-busy]")) return true;
  if (
    document.querySelector("nav .tabs") &&
    (document.querySelectorAll("nav .tabs a").length !== 5 ||
      document.querySelectorAll("nav .account summary .sprite").length !== 1 ||
      document.querySelector("main .tabs") ||
      document.querySelector("main")?.textContent.includes("Too many requests"))
  )
    return false;
  if (document.querySelector("dialog[open]"))
    return document.querySelectorAll("dialog .showcase .emblem").length === 1;
  if (document.querySelector(".directory"))
    return (
      !!document.querySelector("#search-events") &&
      !document.querySelector("[data-op=add]")
    );
  if (document.querySelector(".badge-tile:has(.medal:not(.won)) .social"))
    return false;
  const forms = document.querySelectorAll("main [data-op=add]");
  if (
    document.querySelector("nav .tabs") &&
    !document.querySelector(".eventtitle")
  ) {
    if (forms.length || document.querySelectorAll(".account").length !== 1)
      return false;
    if (document.querySelector(".events"))
      return (
        !!document.querySelector(".past") &&
        !document.querySelector(".camp") &&
        !!document.querySelector(".create textarea")
      );
    if (document.querySelector(".camp"))
      return (
        document.querySelectorAll(".medal").length === 8 &&
        !document.querySelector(".create")
      );
    if (document.querySelector(".picker"))
      return document.querySelectorAll(".picker input").length === 6;
    return true;
  }
  return (
    !document.querySelector("main .eventtitle") ||
    (forms.length === 1 &&
      !!forms[0].querySelector("textarea[name=link]") &&
      !!forms[0].querySelector("button"))
  );
});
export const eventNavigation = always(() => ready.current);

const links = extract(({ document }) =>
  document.querySelector("main[aria-busy]")
    ? []
    : Array.from(
        document.querySelectorAll(
          document.querySelector("dialog[open]")
            ? "dialog .close"
            : document.querySelector(".account[open]")
              ? ".account summary, .account a"
              : ".medal, .badge-tile .more-share, .event-tabs a, .account summary, .tabs a:not([aria-current]), .presets button",
        ),
      )
        .filter(
          (el) =>
            el.getBoundingClientRect().top >= 0 &&
            el.getBoundingClientRect().left >= 0 &&
            el.getBoundingClientRect().height > 0 &&
            el.getBoundingClientRect().bottom < 920,
        )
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
export const switchList = actions(() =>
  links.current.length ? links.current : ["Wait"],
);
