import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pageInfo, pageHead } from "./public/metadata.js";

const site = "https://wishmallow.xyz/";
const directory = site + "?view=events&section=public";
function head(link) {
  const url = new URL(link);
  return pageHead(pageInfo(url.searchParams), url.origin);
}
test("Only the homepage and public directory are in the sitemap", () => {
  assert.match(
    readFileSync("public/robots.txt", "utf8"),
    /^Sitemap: https:\/\/wishmallow\.xyz\/sitemap\.xml$/m,
  );
  const xml = readFileSync("public/sitemap.xml", "utf8");
  const links = Array.from(
    xml.matchAll(/<loc>(.*?)<\/loc>/g),
    (match) => match[1],
  );
  assert.deepEqual(links, [site, directory.replace("&", "&amp;")]);
  for (const link of [site, directory]) {
    const html = head(link);
    const schema = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      )[1],
    );
    assert.equal(schema.url, link);
    assert.equal(schema["@type"], link === site ? "WebSite" : "CollectionPage");
    assert.equal(schema.image, site + "share.png");
    const escaped = link.replace("&", "&amp;");
    assert(html.includes(`rel="canonical" href="${escaped}"`));
    assert(html.includes(`property="og:url" content="${escaped}"`));
    assert(
      html.includes(
        'name="robots" content="index, follow, max-image-preview:large"',
      ),
    );
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    for (const [key, value] of [
      ["title", title],
      ["image", schema.image],
      ["description", schema.description],
    ]) {
      assert(html.includes(`property="og:${key}" content="${value}"`));
      assert(html.includes(`name="twitter:${key}" content="${value}"`));
    }
    assert(html.includes('name="twitter:card" content="summary_large_image"'));
  }
  assert.notEqual(head(site), head(directory));
});
test("The share card is a 1200 by 630 PNG", () => {
  const image = readFileSync("public/share.png");
  assert.equal(image.toString("ascii", 1, 4), "PNG");
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
});
test("Private app screens omit structured data and canonical links", () => {
  for (const path of [
    "?view=events",
    "?view=events&section=following",
    "?view=gifts",
    "?view=profile",
    "?view=settings",
    "?view=friends",
    "?view=inbox",
  ]) {
    const html = head(site + path);
    assert(html.includes('name="robots" content="noindex, nofollow"'));
    assert(!html.includes("application/ld+json"));
    assert(!html.includes("canonical"));
  }
});
