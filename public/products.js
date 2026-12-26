export function giftName(title) {
  const text = title.trim().replace(/\s+/g, " ");
  const chars = Array.from(text);
  if (chars.length <= 48) return text;
  const cut = chars.slice(0, 47).join("");
  const words = /\s/.test(chars[47]) ? cut : cut.replace(/\s+\S*$/, "");
  return words.trimEnd() + "\u2026";
}

export function shopName(link) {
  const host = new URL(link).hostname;
  if (["amazon.in", "www.amazon.in", "m.amazon.in"].includes(host))
    return "Amazon";
  return host.replace(/^www\./, "");
}
