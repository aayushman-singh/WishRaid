import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("The sitemap lists only the canonical homepage and its preview exists", () => {
  const html = readFileSync("public/index.html", "utf8");
  const site = JSON.parse(
    html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
  );
  assert.equal(site.url, "https://wishmallow.xyz/");
  assert.ok(html.includes(`rel="canonical" href="${site.url}"`));
  assert.match(
    readFileSync("public/robots.txt", "utf8"),
    /^Sitemap: https:\/\/wishmallow\.xyz\/sitemap\.xml$/m,
  );
  const xml = readFileSync("public/sitemap.xml", "utf8");
  assert.deepEqual(xml.match(/<loc>.*?<\/loc>/g), [`<loc>${site.url}</loc>`]);
  assert.ok(html.includes(`property="og:image" content="${site.image}"`));
  const image = readFileSync("public" + new URL(site.image).pathname);
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
});
