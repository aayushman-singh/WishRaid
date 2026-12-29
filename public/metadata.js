import { excerpt } from "./occasions.js";

const directoryPath = "/?view=events&section=public";

export function pageInfo(params, listing) {
  if (params.has("event")) {
    if (listing?.live === true) {
      const intro = listing.host ? "Hosted by " + listing.host + ". " : "";
      return {
        title: listing.title + " · Wishmallow",
        description:
          intro +
          (excerpt(listing.description) ||
            "See the wishlist and choose a gift with friends."),
        path: "/?event=" + encodeURIComponent(params.get("event")),
      };
    }
    return {
      title: "Wishlist invitation · Wishmallow",
      description:
        "Open your invitation to see the wishlist and plan a gift with friends.",
    };
  }
  if (params.get("view") === "events" && params.get("section") === "public") {
    return {
      path: directoryPath,
      title: "Public wishlists and events · Wishmallow",
      description:
        "Find a public wishlist by event name, host or event code. Follow a list, reserve a gift or share the cost with friends.",
      type: "CollectionPage",
    };
  }
  if (
    [
      "view",
      "step",
      "section",
      "invite",
      "gift",
      "thread",
      "shipping",
      "filter",
    ].some((key) => params.has(key))
  ) {
    return {
      title: "Wishmallow · My account",
      description: "Sign in to manage your wishlists, friends and group gifts.",
    };
  }
  return {
    path: "/",
    title: "Wishmallow | Shared wishlists and group gifts",
    description:
      "Make a birthday or wedding wishlist from product links. Invite friends to reserve gifts or split the cost without spoiling the surprise.",
    type: "WebSite",
  };
}

export function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function pageHead(page, origin) {
  const url = origin + (page.path || "/");
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const image = origin + (page.image || "/share.png");
  const alt = escapeHtml(
    page.alt ||
      "Wishmallow mascot in a pink gift box. Shared wishlists. Group gifts.",
  );
  const schema = page.type && {
    "@context": "https://schema.org",
    "@type": page.type,
    "@id": url + (page.type === "WebSite" ? "#website" : "#directory"),
    url,
    name:
      page.type === "WebSite" ? "Wishmallow" : "Public wishlists and events",
    inLanguage: "en-IN",
    description: page.description,
    image,
    ...(page.type === "WebSite"
      ? {
          mainEntity: {
            "@type": "WebApplication",
            name: "Wishmallow",
            url,
            applicationCategory: "LifestyleApplication",
            operatingSystem: "Web browser",
            isAccessibleForFree: true,
            image,
            featureList: [
              "Shared wishlists",
              "Gift reservations",
              "Group gift pledges",
            ],
          },
        }
      : { isPartOf: { "@id": origin + "/#website" } }),
  };
  return `<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="${page.type ? "index, follow, max-image-preview:large" : "noindex, nofollow"}">
${page.path ? `<link rel="canonical" href="${escapeHtml(url)}">` : ""}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Wishmallow">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="${escapeHtml(url)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:secure_url" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">
${schema ? `<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>` : ""}`;
}
