import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(
  new URL("./public/style.css", import.meta.url),
  "utf8",
);
const palette = Object.fromEntries(
  css
    .matchAll(/--(\w+):\s*(#[\da-f]{6});/g)
    .map(([, name, color]) => [name, color]),
);
function luminance(hex) {
  const [red, green, blue] = hex.match(/[\da-f]{2}/g).map((pair) => {
    const c = parseInt(pair, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}
test("Body text, labels and links have at least 4.5 to 1 contrast on light surfaces", () => {
  for (const bg of ["cream", "surface", "blush", "pink"]) {
    for (const fg of bg === "pink" ? ["ink"] : ["ink", "berry", "muted"]) {
      const ratio =
        (luminance(palette[bg]) + 0.05) / (luminance(palette[fg]) + 0.05);
      assert(ratio >= 4.5, fg + " on " + bg + " has contrast " + ratio);
    }
  }
});

test("Gift confetti and badge sparks have distinct keyframes", () => {
  const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(
    (match) => match[1],
  );
  assert.equal(new Set(names).size, names.length);
  assert(names.includes("giftBurst"));
  assert(names.includes("burst"));
});

test("The active chat tab has readable text against its dark background", () => {
  const tab = css.match(/\.rooms \[aria-pressed="true"\]\s*\{([^}]+)\}/)[1];
  const background = tab.match(/background: var\(--(\w+)\)/)[1];
  assert.match(tab, /color: white;/);
  assert(1.05 / (luminance(palette[background]) + 0.05) >= 4.5);
});
