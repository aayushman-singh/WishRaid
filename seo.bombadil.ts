import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const page = extract(({ document }) => {
  const directory = document.querySelector(".directory");
  const home = document.querySelector(".hero");
  const choices = [];
  const link = document.querySelector(directory ? ".brand" : ".browse");
  if (link && (directory || home)) {
    const rect = link.getBoundingClientRect();
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    if (link.contains(document.elementFromPoint(x, y)))
      choices.push({
        Click: { fingerprint: getFingerprint(link), point: { x, y } },
      });
  }
  const expected =
    "https://wishmallow.xyz/" +
    (directory ? "?view=events&section=public" : "");
  return {
    choices,
    valid:
      (!directory && !home) ||
      (document.querySelectorAll("title").length === 1 &&
        document.querySelectorAll("link[rel=canonical]").length === 1 &&
        document.querySelector("link[rel=canonical]").href === expected &&
        document.querySelector('meta[property="og:url"]')?.content ===
          expected &&
        document.querySelector('meta[property="og:title"]')?.content ===
          document.title &&
        document.querySelector('meta[name="twitter:title"]')?.content ===
          document.title &&
        document.querySelectorAll('script[type="application/ld+json"]')
          .length === 1),
  };
});
export const consistentPreview = always(() => page.current.valid);
export const navigate = actions(() =>
  page.current.choices.length ? page.current.choices : ["Wait"],
);
