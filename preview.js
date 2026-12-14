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
        headers: { "user-agent": "DibsOnDat/1.0", accept: "text/html" },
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
  }
  const tags = new Map(),
    products = [];
  const stack = [parse(html)];
  while (stack.length) {
    const n = stack.pop();
    if (n.childNodes)
      for (let i = n.childNodes.length - 1; i >= 0; i--)
        stack.push(n.childNodes[i]);
    if (!["meta", "script"].includes(n.tagName)) continue;
    const a = Object.fromEntries(n.attrs.map((x) => [x.name, x.value]));
    if (n.tagName === "meta" && a.property && !tags.has(a.property))
      tags.set(a.property, a.content);
    if (a.type === "application/ld+json" && n.childNodes[0]?.value.trim()) {
      let data;
      try {
        data = JSON.parse(n.childNodes[0].value);
      } catch (err) {
        console.error("Invalid structured data", url.hostname, err.stack);
        check(
          false,
          "The shop sent invalid product data. Try a different link.",
        );
      }
      for (const entry of [data].flat()) {
        for (const item of [entry?.["@graph"] ?? entry].flat()) {
          if ([item?.["@type"]].flat().includes("Product")) products.push(item);
        }
      }
    }
  }
  check(products.length <= 1, "Choose a link for one product.");
  const [product] = products;
  const title = tags.get("og:title") ?? product?.name;
  const photo =
    tags.get("og:image:secure_url") ??
    tags.get("og:image") ??
    [product?.image].flat()[0];
  const image = typeof photo === "string" ? photo : photo?.url;
  check(
    typeof title === "string" &&
      title.trim() &&
      typeof image === "string" &&
      image &&
      URL.canParse(image, url),
    "The shop did not share a title and photo. Try another product link.",
  );
  const prices = new Set();
  function addPrice(value, currency) {
    check(currency === "INR", "Use a shop link with a price in Indian rupees.");
    check(
      /^\d+(\.\d{1,2})?$/.test(String(value)) &&
        Number(value) > 0 &&
        Number(value) <= 100000000,
      "The shop did not provide a valid price.",
    );
    prices.add(Number(value));
  }
  for (const key of ["product:price", "og:price"]) {
    if (tags.has(key + ":amount"))
      addPrice(tags.get(key + ":amount"), tags.get(key + ":currency"));
  }
  const offers = [product?.offers].flat().filter(Boolean);
  const variant = url.searchParams.get("variant");
  const choices = offers.filter(
    (o) =>
      o.url &&
      URL.canParse(o.url, url) &&
      new URL(o.url, url).searchParams.has("variant"),
  );
  let selected = offers;
  if (choices.length && variant) {
    selected = choices.filter(
      (o) => new URL(o.url, url).searchParams.get("variant") === variant,
    );
    check(selected.length, "This product variant is unavailable.");
    prices.clear();
  } else if (
    choices.length === offers.length &&
    choices.length > 1 &&
    prices.size
  ) {
    check(
      choices.some(
        (o) => o.priceCurrency === "INR" && prices.has(Number(o.price)),
      ),
      "Shop prices disagree. Choose a variant.",
    );
    selected = [];
  }
  for (const offer of selected) {
    if (offer?.price !== undefined) addPrice(offer.price, offer.priceCurrency);
  }
  check(
    prices.size,
    "No price found. Paste the shop’s purchase link for this item.",
  );
  check(
    prices.size === 1,
    "The shop lists several prices. Use a link for one variant.",
  );
  return {
    link: url.href,
    title,
    image: secure(new URL(image, url)),
    price: [...prices][0],
  };
}
