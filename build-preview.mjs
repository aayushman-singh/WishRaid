import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { art } from "./public/art.js";
import { hills } from "./public/characters.js";

const font = readFileSync(
  "node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff2",
).toString("base64");
const icon = readFileSync("public/mallow.svg").toString("base64");
const mascot = art.replace("/mallow.svg", "data:image/svg+xml;base64," + icon);

const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await page.setContent(`<!doctype html><html lang="en">
   <style>
    @font-face { font-family: Game; font-weight: 700; src: url(data:font/woff2;base64,${font}) }
    body { height: 100vh; margin: 0; background: linear-gradient(132deg,#fff4e6 3%,#ffd6d4 43%,#ff90b1 90%); font: 700 64px/1.08 Game; color: #381f38; }
    .hills { position: absolute; bottom: 0; width: 100%; height: 67%; }
    .gift { position: absolute; width: 582px; right: 5px; top: 54px; }
    .peek { transform: translateY(3px) rotate(-5deg); transform-origin: 60px 46px; }
    main { position: absolute; top: 144px; left: 72px; }
    h1 { margin: 0 0 33px; font-size: 103px; letter-spacing: -6px; }
    span { color: #a30d46; }
    p { margin: 0; letter-spacing: -2.2px; font-size: 57px; line-height: 1.13; }
   </style>
   ${hills}<div class="gift">${mascot}</div>
   <main><h1>Wish<span>mallow</span></h1><p>Shared wishlists.<br>Group gifts.</p></main>
   </html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "public/share.png" });
} finally {
  await browser.close();
}
