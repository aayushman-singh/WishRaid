import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const privateAddress = extract(({ document }) => {
  if (
    document.querySelector("main[aria-busy]") ||
    !document.querySelector(".eventtitle")
  )
    return true;
  const panel = document.querySelector("#shipping-panel");
  const dialogs = document.querySelectorAll("dialog[open]");
  const addresses = document.querySelectorAll(".delivery-address");
  return !!(
    panel?.querySelector("summary")?.textContent.includes("Friend access") &&
    panel.querySelector("[data-action=showAddress]") &&
    document.querySelector(".slot [data-action=showAddress]") &&
    !document.querySelector(
      "[data-op=request], textarea[name=address], [data-op=reply]",
    ) &&
    dialogs.length <= 1 &&
    addresses.length <= 1 &&
    (!addresses[0]?.textContent || addresses[0].closest("dialog[open]")) &&
    (!dialogs.length ||
      dialogs[0].querySelector(".delivery-address")?.textContent)
  );
});
export const friendDelivery = always(() => privateAddress.current);

const control = extract(({ document, window }) => {
  if (document.querySelector("main[aria-busy]")) return null;
  const calls = window.performance.getEntriesByName(
    window.location.origin + "/api",
  ).length;
  const selector = document.querySelector("dialog[open]")
    ? "dialog[open] .close"
    : calls < 10 || !document.querySelector(".delivery-address")
      ? ".slot [data-action=showAddress]:enabled"
      : "#shipping-panel > summary";
  const el = document.querySelector(selector);
  if (!el) return null;
  const box = el.getBoundingClientRect();
  if (!box.height) return null;
  const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const center = window.innerHeight / 2;
  const distance = point.y > window.innerHeight - 80 ? point.y - center : 0;
  if (!distance && !el.contains(document.elementFromPoint(point.x, point.y)))
    return null;
  return { fingerprint: getFingerprint(el), point, center, distance };
});
export const inspectFriendAddress = actions(() => {
  const el = control.current;
  if (!el) return ["Wait"];
  const { fingerprint, point, center, distance } = el;
  if (distance)
    return [{ ScrollDown: { origin: { x: point.x, y: center }, distance } }];
  return [{ Click: { fingerprint, point } }];
});
