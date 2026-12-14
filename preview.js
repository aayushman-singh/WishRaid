import { lookup } from "node:dns/promises";
import { get } from "node:https";
import ip from "ipaddr.js";
import { parse } from "parse5";
export function check(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { status: 400 });
}
function secure(url) {
  check(
    url.protocol === "https:" && !url.port && !url.username && !url.password,
    "Use a public HTTPS link.",
  );
  return url.href;
}
export async function preview(link, depth = 0) {
  check(depth < 5 && URL.canParse(link), "Check the product link.");
  const url = new URL(link);
  secure(url);
  const { address, family } = await lookup(url.hostname, { family: 4 });
  check(ip.parse(address).range() === "unicast", "Use a public shop.");
  const response = await new Promise((resolve, reject) => {
    get(
      url,
      {
        lookup: (_, opts, cb) => cb(null, address, family),
        autoSelectFamily: false,
        signal: AbortSignal.timeout(8000),
        headers: { "user-agent": "WishRaid/1.0", accept: "text/html" },
      },
      resolve,
    ).on("error", reject);
  });
  if (
    response.statusCode >= 300 &&
    response.statusCode < 400 &&
    response.headers.location
  ) {
    response.destroy();
    return preview(new URL(response.headers.location, url).href, depth + 1);
  }
  if (
    response.statusCode !== 200 ||
    !response.headers["content-type"]?.includes("text/html")
  ) {
    response.destroy();
    check(
      false,
      "Shop did not return a product page (HTTP " + response.statusCode + ").",
    );
  }
  let html = "";
  response.setEncoding("utf8");
  for await (const chunk of response) {
    html += chunk;
    check(html.length < 5000000, "Product page exceeds 5 MB.");
    if (html.includes("</head>")) break;
  }
  const head = parse(html)
    .childNodes.find((n) => n.tagName === "html")
    .childNodes.find((n) => n.tagName === "head");
  const tags = new Map();
  for (const n of head.childNodes) {
    if (n.tagName === "meta") {
      const a = Object.fromEntries(n.attrs.map((x) => [x.name, x.value]));
      if (!tags.has(a.property)) tags.set(a.property, a.content);
    }
  }
  const title = tags.get("og:title"),
    image = tags.get("og:image");
  check(
    title && image,
    "Shop did not share a title and photo. Try another product link.",
  );
  return { link: url.href, title, image: secure(new URL(image, url)) };
}
