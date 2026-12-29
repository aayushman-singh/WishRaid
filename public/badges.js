const art = [
  // Star and twin ribbons
  `<path fill="#e44c69" d="M21 34 12 60l12-5 5 7 6-25m6-3 11 26-12-5-5 7-6-25"/>
 <path fill="#ff9d64" d="m21 41-5 14 5-3 5-11m17 0 5 14-5-3-5-11"/>
 <path fill="#ffab29" d="m32 3 9 15 18 4-12 14 1 17-16-7-16 7 1-17L5 22l18-4Z"/>
 <path fill="#ffe75a" d="m32 3 9 15 18 4-27 7L16 53l1-17L5 22l18-4Z"/>
 <path fill="#fff7ac" d="m32 3v26L5 22l18-4Z"/>
 <path fill="#ff7c24" d="m32 29 15 7 1 17Z"/>
 <path fill="#fffbd5" d="m32 15 4 9 10 2-7 7 1 10-8-5-8 5 1-10-7-7 10-2Z"/>`,
  // Winged heart
  `<path fill="#a8afff" d="M2 10q14 2 24 16v17Q11 43 8 32h5Q2 28 2 10M62 10Q48 12 38 26v17q15 0 18-11h-5q11-4 11-22"/>
 <path fill="#ecfbff" d="m2 10 23 14-2 7Q5 26 2 10m60 0L39 24l2 7q18-5 21-21"/>
 <path fill="#ff6699" d="M32 22Q23 9 13 20 1 33 32 56 63 33 51 20 41 9 32 22"/>
 <path fill="#ce306e" d="M32 56 16 31l16 5 16-5Z"/><path fill="#ffc9de" d="m15 27 5-7 6 1-5 7Zm18 0 8-7 5 1-5 6Z"/>
 <path fill="#fff6ba" d="m32 26 3 6 6 2-6 2-3 7-3-7-6-2 6-2Z"/>`,
  // Crown
  `<path fill="#f4972c" d="M5 16 20 27 32 8l12 19 15-11-7 36H12Z"/>
 <path fill="#ffe169" d="M5 16 20 27l5 15H10Zm54 0L44 27l-5 15h15ZM32 8l-7 34h14Z"/>
 <path fill="#ffe47b" d="M10 43h44v10H10Z"/><path fill="#fff9b5" d="M10 43h44v3H10Z"/>
 <path fill="#b963ff" d="m32 23 8 10-8 11-8-11Z"/><path fill="#f1b6ff" d="m32 23-8 10h8Z"/>
 <g fill="#ff8597"><circle cx="6" cy="15" r="4"/><circle cx="58" cy="15" r="4"/><circle cx="32" cy="8" r="5"/></g>`,
  // Flying parcel
  `<path fill="#75e9ff" d="M1 20h26v23H14l-4-6h9L5 33l-2-6h12Z"/>
 <path fill="#ff7391" d="M40 21Q17 19 27 8q9-6 13 13 4-19 14-13 9 11-14 13"/>
 <path fill="#21b0be" d="M19 26h40v29H19Z"/><path fill="#59efda" d="M19 32h20v23H19Z"/>
 <path fill="#adffef" d="M16 19h46v12H16Z"/><path fill="#ff6396" d="M34 19h11v36H34Z"/><path fill="#ffb1bc" d="M34 19h4v36h-4Z"/>`,
  // Treasure chest
  `<path fill="#5afbe0" d="m23 15 9-11 9 11-9 16Z"/><path fill="#fffbd5" d="m32 4-9 11h9Z"/>
 <path fill="#b74859" d="M6 30Q6 17 17 17h30q11 0 11 13v24H6Z"/><path fill="#f57a50" d="M8 28q0-9 10-9h27q10 0 10 9Z"/>
 <path fill="#ffce5b" d="M5 30h54v7H5ZM11 17h7v37h-7ZM46 17h7v37h-7ZM6 49h52v7H6Z"/>
 <path fill="#fff499" d="M23 28h18v15H23Z"/><path fill="#713259" d="m32 31 4 4-4 5-4-5Z"/>`,
  // Crescent
  `<path fill="#9a82ff" d="M40 5A27 27 0 1 0 59 40Q20 51 40 5Z"/>
 <path fill="#e3ceff" d="M40 5Q4 20 25 55 0 41 10 20 19 3 40 5Z"/>
 <path fill="#ffe965" d="m46 9 4 10 11 2-9 6 2 10-9-6-9 5 3-10-8-7 11-1Z"/>
 <path fill="#fff8cd" d="m46 9-1 15-14-5 11-1Z"/>`,
  // Five gems
  `<path fill="#bb8fff" d="M10 23 32 6l22 17-7 29H17Z"/><path fill="#5745a5" d="m32 7 15 45H17Z"/>
 ${["#ffe662", "#ff739a", "#74f7d7", "#86bfff", "#ffa657"].map((color, i) => `<g transform="rotate(${i * 72} 32 32)"><path fill="${color}" d="m32 2 10 12-10 12-10-12Z"/><path fill="#fff" opacity=".65" d="m32 2-10 12h10Z"/></g>`).join("")}
 <circle fill="#fff2b5" cx="32" cy="32" r="7"/>`,
  // Sealed letter
  `<path fill="#ffc17e" d="M5 23 32 4l27 19v31H5Z"/><path fill="#fff0cf" d="M13 13h38v33H13Z"/>
 <path fill="#ff74a5" d="M32 23Q25 15 22 23q-2 5 10 12 12-7 10-12-3-8-10 0"/>
 <path fill="#f987ac" d="M5 23 32 40l27-17v31H5Z"/><path fill="#ffbfbb" d="m5 54 27-19 27 19Z"/><circle fill="#ffe473" cx="32" cy="40" r="6"/>`,
];
export function emblem(badge) {
  const particles = Array.from(
    { length: 8 },
    (_, i) => `<i style="--angle:${45 * i}deg;--delay:${-i * 0.57}s"></i>`,
  ).join("");
  return `<span class="emblem ${badge.won ? "bright" : badge.secret ? "shadow mystery" : "shadow"}" aria-hidden="true"><svg viewBox="0 0 64 64"><g stroke="#231435" stroke-width="2" stroke-linejoin="round" paint-order="stroke fill">${art[badge.id]}</g></svg>${particles}</span>`;
}
const icons = {
  WhatsApp:
    "M12 2a10 10 0 0 0-8.7 15L2 22l5.2-1.3A10 10 0 1 0 12 2Zm0 1.9a8.1 8.1 0 1 1-4.4 14.9l-3 .8.8-3a8.1 8.1 0 0 1 6.6-12Zm-3.6 3c-1.7 1.1-1.3 3.5.1 5.5 1.7 2.4 5.9 5.8 8.1 3.8.6-.6.9-1.8.6-2l-2.5-1.3c-.6-.2-1.1 1.5-1.7 1.2a8 8 0 0 1-3.5-3.2c-.3-.6 1.2-1.1.9-1.8L9.5 7c-.2-.4-.8-.3-1.1-.1Z",
  Telegram:
    "M21.8 4.3 18.6 20c-.2 1-1 1.1-1.8.6l-5.1-3.8-2.5 2.5c-.3.3-.5.5-1 .5l.4-5.2 9.5-8.5c.4-.4-.1-.6-.6-.3L5.9 13.2l-5-1.6c-1.1-.4-1.1-1.1.2-1.6L20.5 3c.9-.3 1.5.2 1.3 1.3Z",
  X: "M2 2h6.1l5.3 7.1L19.5 2H22l-7.4 8.6L22 22h-6.2L10 14l-6.7 8H1l7.9-9.5L2 2Zm3.3 1.8 11.5 16.4h2L7.2 3.8Z",
  Facebook:
    "M14 23V13h3.4l.6-4h-4V6.6C14 5.4 14.4 5 16 5h2V1.4C17.4 1.2 16 1 14.5 1 11.3 1 9.6 3 9.6 6v3H6v4h3.6v10Z",
};
export function destinations(badge, origin) {
  const url = origin + badge.path;
  const text = "I earned the " + badge.name + " badge on Wishmallow!";
  const u = encodeURIComponent(url),
    t = encodeURIComponent(text);
  return {
    url,
    text,
    links: {
      WhatsApp: "https://wa.me/?text=" + t + "%20" + u,
      Telegram: "https://t.me/share/url?url=" + u + "&text=" + t,
      X: "https://twitter.com/intent/tweet?text=" + t + "&url=" + u,
      Facebook: "https://www.facebook.com/sharer/sharer.php?u=" + u,
    },
  };
}
function social(b, full = false) {
  if (!b.won) return "";
  const { links, url } = destinations(b, location.origin);
  return `<div class="social" role="group" aria-label="Share ${b.name}">${Object.entries(
    links,
  )
    .map(
      ([label, href]) =>
        `<a href="${href}" target="_blank" rel="noopener noreferrer" aria-label="Share on ${label}" title="Share on ${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${icons[label]}"/></svg></a>`,
    )
    .join(
      "",
    )}<button type="button" class="more-share">${full ? "Copy link" : "Share"}</button></div>${full ? `<div class="media">${navigator.share ? '<button class="native" type="button">More apps</button>' : ""}<a href="${url}.png" download="Wishmallow-${b.id}.png">Save image</a></div><p class="sharehint">Only the badge name and artwork are shared.</p>` : ""}`;
}
export function bindShare(root, dialog, b, notify, full = false) {
  if (!b.won) return;
  const { url, text } = destinations(b, location.origin);
  root.querySelector(".more-share").onclick = async () => {
    if (!full) return previewBadge(dialog, b, notify);
    try {
      await navigator.clipboard.writeText(url);
      notify("Badge link copied");
    } catch (error) {
      notify(error.message, "error");
    }
  };
  const native = root.querySelector(".native");
  if (native)
    native.onclick = async () => {
      try {
        await navigator.share({ title: b.name, text, url });
      } catch (err) {
        if (err.name !== "AbortError") notify(err.message, "error");
      }
    };
}
export function achievementGrid(badges) {
  return `<h2>Achievements</h2><div class="medals">${badges
    .map(
      (
        b,
      ) => `<div class="badge-tile"><button type="button" class="medal ${b.won ? "won" : ""}" data-action="previewBadge" data-id="${b.id}" aria-haspopup="dialog">
 ${emblem(b)}<span class="legend"><small>${b.won ? "Earned" : b.secret ? "Secret" : "Locked"}</small><strong>${b.secret ? "???" : b.name}</strong><span>${b.secret ? "Hidden until earned" : b.goal}</span></span></button>${social(b)}</div>`,
    )
    .join("")}</div>`;
}
export function previewBadge(dialog, badge, notify) {
  dialog.querySelector("div").innerHTML =
    `<div class="showcase">${emblem(badge)}<small>${badge.won ? "Earned" : badge.secret ? "Secret achievement" : "Locked"}</small><h2>${badge.secret ? "???" : badge.name}</h2><p>${badge.secret ? "The badge and its story will appear when you unlock it." : badge.goal}</p>${social(badge, true)}</div>`;
  bindShare(dialog, dialog, badge, notify, true);
  dialog.showModal();
}
export function celebrate(badge, dialog, notify) {
  const banner = document.createElement("div");
  banner.className = "award-pop";
  banner.setAttribute("role", "status");
  document.body.append(banner);
  banner.innerHTML = `${emblem(badge)}<div><small>Badge unlocked!</small><strong>${badge.name}</strong>${social(badge)}</div><button class="dismiss" aria-label="Dismiss badge">×</button>`;
  bindShare(banner, dialog, badge, notify);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      banner.remove();
      resolve();
    };
    const timer = setTimeout(finish, 9500);
    banner.querySelector(".dismiss").onclick = finish;
    banner.addEventListener("click", (e) => {
      if (e.target.closest(".more-share")) finish();
    });
  });
}
