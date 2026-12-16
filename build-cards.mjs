import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { catalog } from "./awards.js";
import { emblem } from "./public/badges.js";

const font = readFileSync(
  "node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff2",
).toString("base64");
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  const icon = readFileSync("public/mallow.svg").toString("base64");
  const mascot = `<img src="data:image/svg+xml;base64,${icon}" alt="">`;
  await page.setContent(
    `<style>body{margin:0;background:#302557}img{width:180px}</style>${mascot}`,
  );
  await page.screenshot({
    path: "public/apple-touch-icon.png",
    clip: { x: 0, y: 0, width: 180, height: 180 },
  });
  for (const [id, [title]] of catalog.entries()) {
    await page.setContent(`<!doctype html><style>
 @font-face{font-family:Game;src:url(data:font/woff2;base64,${font})}
 body{height:100vh;margin:0;background:radial-gradient(circle at 23% 48%,#844b81,transparent 35%),linear-gradient(130deg,#211737,#35255c 50%,#18162f);color:#fff5e4;font:40px Game}
 main{position:absolute;inset:26px;border:2px solid #917aaa;border-radius:40px;display:flex;align-items:center;gap:58px;padding:60px}
 .emblem{width:340px;flex:none;filter:drop-shadow(0 15px 0 #22172c) drop-shadow(0 0 42px #ffc56461);transform:rotate(-7deg)}
 svg{width:100%;overflow:visible} i{display:none}
 b{color:#8af9dd;font:30px Game;letter-spacing:5px}
 h1{font:86px/1.05 Game;letter-spacing:-3px;margin:20px 0 35px}
 img{width:60px;vertical-align:middle} span{color:#ffabc3}
 .spark{position:absolute;color:#ffe590}
 </style><main>${emblem({ id, won: true })}<div><b>BADGE UNLOCKED</b><h1>${title}</h1>${mascot} Wish<span>mallow</span></div></main>
 ${[
   [8, 14],
   [12, 73],
   [34, 12],
   [37, 73],
   [90, 16],
   [84, 78],
   [65, 9],
   [5, 50],
   [23, 84],
   [92, 56],
   [50, 86],
 ]
   .map(
     ([x, y], i) =>
       `<span class="spark" style="left:${x}%;top:${y}%;font-size:${(i % 3) * 13 + 17}px">✦</span>`,
   )
   .join("")}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `cards/${id}.png` });
  }
} finally {
  await browser.close();
}
