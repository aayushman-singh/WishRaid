import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";
const valid = extract(({ document }) => {
  const chats = document.querySelectorAll(".chat");
  if (!document.querySelector(".eventtitle")) return true;
  const split = document.querySelector<HTMLInputElement>(
    "dialog[open] [name=equal]",
  );
  const amount = document.querySelector<HTMLInputElement>(
    "dialog[open] [name=amount]",
  );
  if (
    split &&
    (!amount ||
      split.checked !== amount.readOnly ||
      (split.checked && !Number(amount.value)))
  )
    return false;
  return (
    chats.length === 1 &&
    document.querySelectorAll(".chat [aria-pressed=true]").length === 1 &&
    document.querySelectorAll(".chat [data-room=main]").length === 1 &&
    document.querySelectorAll(".chat [role=log]").length === 1
  );
});
export const oneConversation = always(() => valid.current);
const controls = extract(({ document }) => {
  const selector = document.querySelector("dialog[open]")
    ? "dialog .close,dialog [name=equal]"
    : ".chat-toggle,.rooms button,[data-action=changePledge],[data-action=pitch],[data-action=openThread]";
  return Array.from(document.querySelectorAll(selector)).flatMap((el) => {
    const rect = el.getBoundingClientRect();
    const point = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    return rect.height &&
      el.contains(document.elementFromPoint(point.x, point.y))
      ? [{ Click: { fingerprint: getFingerprint(el), point } }]
      : [];
  });
});
export const switchRoom = actions(() =>
  controls.current.length ? controls.current : ["Wait"],
);
