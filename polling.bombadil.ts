import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const page = extract(({ document, window }) => {
  const refresh = document.querySelector<HTMLButtonElement>(
    "[data-action=refresh]",
  );
  const calls = window.performance
    .getEntriesByType("resource")
    .filter(
      (entry) => entry.name === window.location.origin + "/api",
    ) as PerformanceResourceTiming[];
  const valid =
    document.querySelectorAll(".eventtitle").length === 1 &&
    !!refresh &&
    !document.querySelector(".chat") &&
    !document.querySelector("output:not([hidden])") &&
    calls.every(
      (entry, i) =>
        entry.responseStatus === 200 &&
        (i === 0 ||
          i === 2 ||
          entry.startTime - calls[i - 1].responseEnd >= 9900),
    );
  if (calls.length !== 2 || !refresh || refresh.disabled)
    return { valid, button: null };
  const box = refresh.getBoundingClientRect();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const button = refresh.contains(document.elementFromPoint(point.x, point.y))
    ? { Click: { fingerprint: getFingerprint(refresh), point } }
    : null;
  return { valid, button };
});
export const oneTimerAfterRefresh = always(() => page.current.valid);
export const refreshOnce = actions(() =>
  page.current.button ? [page.current.button] : ["Wait"],
);
