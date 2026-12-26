import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const safe = extract(({ document }) => {
  if (
    document.querySelector("main[aria-busy]") ||
    !document.querySelector(".eventtitle")
  )
    return true;
  const panel = document.querySelector("#shipping-panel");
  const request = panel?.querySelector("[data-status=pending]");
  const card = document.querySelector(".slot");
  const name = card?.querySelector("h3 a");
  const full = card?.querySelector(".product-name p");
  const shop = card?.querySelector<HTMLAnchorElement>(".shop-link");
  return !!(
    card &&
    name &&
    full &&
    shop &&
    panel &&
    request &&
    Array.from(name.textContent).length <= 48 &&
    full.textContent.startsWith(name.textContent.slice(0, -1)) &&
    shop.protocol === "https:" &&
    ["a.photo", "h3 a", ".shop-link"].every((selector) => {
      const link = card.querySelector<HTMLAnchorElement>(selector);
      return (
        link?.href === shop.href &&
        link.target === "_blank" &&
        link.relList.contains("noreferrer")
      );
    }) &&
    panel.querySelectorAll("textarea[name=address]").length === 1 &&
    request.querySelector("[data-access=approved]") &&
    request.querySelector("[data-access=denied]") &&
    !document.querySelector(
      "[data-action=showAddress], [data-op=request], .delivery-address, [data-action=reserve]",
    )
  );
});
export const privateDelivery = always(() => safe.current);
const controls = extract(({ document }) => {
  if (document.querySelector("main[aria-busy]")) return [];
  return Array.from(
    document.querySelectorAll(
      "#shipping-panel > summary, .address-editor > summary, .product-name > summary, .slot .stack summary",
    ),
  )
    .filter((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.height > 0 &&
        box.top >= 0 &&
        box.bottom < document.documentElement.clientHeight &&
        document
          .elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
          ?.closest("summary") === el
      );
    })
    .map((el) => {
      const box = el.getBoundingClientRect();
      return {
        Click: {
          fingerprint: getFingerprint(el),
          point: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
        },
      };
    });
});
export const inspectDetails = actions(() =>
  controls.current.length ? controls.current : ["Wait"],
);
