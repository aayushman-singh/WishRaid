import { art } from "./art.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  nav = $("nav");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const button = (action, label, data = "") =>
  `<button type="button" data-action="${action}" ${data}>${label}</button>`;
const input = (name, label, type = "text") =>
  `<label>${label}<input name="${name}" type="${type}" required ${name === "amount" ? 'inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" placeholder="0.00"' : ""}></label>`;
const form = (action, fields, label) =>
  `<form data-op="${action}">${fields}<button>${label}</button></form>`;
const params = new URLSearchParams(location.search),
  event = params.get("event"),
  invite = location.hash.slice(1);
let state, config;
async function api(action, data = {}) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, invite, action, ...data }),
  });
  if (r.status === 429) throw Error("Too many requests. Wait a minute.");
  const result = await r.json();
  if (!r.ok) throw Error(result.error);
  return result;
}
function notice(text) {
  const out = $("output");
  (dialog.open ? dialog : document.body).append(out);
  out.textContent = text;
  out.hidden = false;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => (out.hidden = true), 6000);
}
let googleStatus = "Loading Google sign-in…";
function showGoogle() {
  if (!dialog.open || !config.google) return;
  const slot = $("aside");
  slot.textContent = googleStatus;
  if (!googleStatus)
    window.google.accounts.id.renderButton(slot, {
      theme: "outline",
      size: "large",
      shape: "pill",
      width: Math.min(400, slot.clientWidth),
      text: "continue_with",
    });
}
function auth(action) {
  const login = action === "login";
  $("dialog div").innerHTML =
    `<h2>${login ? "Sign in" : "Create account"}</h2><aside></aside>${config.google ? '<div class="divider">or use a password</div>' : ""}
 ${form(action, input("name", "Username") + input("password", "Password", "password") + (login ? "" : '<span class="hint">Use at least 12 characters.</span>'), login ? "Sign in" : "Create account")}
 ${button(login ? "register" : "login", login ? "Create account" : "Sign in instead", 'class="quiet"')}`;
  if (!dialog.open) dialog.showModal();
  showGoogle();
}
$(".close").onclick = () => dialog.close();
function home() {
  if (!state.me)
    return `<div class="hero"><small>✦ Birthday co-op</small><h1>Your wishlist.<br><em>Party mode.</em></h1><p>Share your birthday wishes. Friends can claim a gift or team up to buy it together.</p>${button("register", "Start my list　 ›")}${art}</div>
 <h2>How to play</h2><div class="grid">${[
   [
     "Paste a link",
     "Paste a product link. We fetch the name, photo and price.",
   ],
   [
     "Invite your party",
     "Anyone with the public link can browse. You control who gets your address.",
   ],
   [
     "Keep the surprise",
     "Friends reserve gifts or pledge together. The birthday person cannot see who picked what.",
   ],
 ]
   .map(
     ([h, p], i) =>
       `<article><small>Quest 0${i + 1}</small><h3>${h}</h3><p>${p}</p></article>`,
   )
   .join("")}</div>`;
  return `<h1>My parties</h1><div class="grid"><article><small>New party</small>${form("create", input("title", "List name") + input("date", "Event date", "date"), "Create private list")}</article>
 ${state.lists.map((e) => `<article><small>${esc(e.date)}</small><h2><a href="/?event=${e.id}">${esc(e.title)}</a></h2></article>`).join("")}</div>`;
}
function ownerTools() {
  return `<section><div class="row">${button("publish", state.live ? "Make private" : "Publish list")}${state.live ? button("share", "Copy public link") : button("invite", "Copy private invite")}</div>
 <p>Public events let any signed-in guest participate. Private events require the invite link. Only approved friends who buy a gift get your address.</p>
 <details><summary>Party access and shipping · ${state.members.length} requests</summary>
 ${button("rotate", "Expire invite link", 'class="quiet"')}
 ${form("address", `<label>Shipping address<textarea name="address" required>${esc(state.address)}</textarea></label>`, "Save address")}
 ${state.members.map((m) => `<article><strong>${esc(m.name)}</strong> · ${m.access || "Pending"}<p>${esc(m.note)}</p><div class="row">${["guest", "friend", "blocked"].map((a, i) => button("access", ["Allow guest", "Add friend", "Block"][i], `data-name="${esc(m.name)}" data-access="${a}"`)).join("")}</div></article>`).join("")}</details></section>
 <section><small>Add a wish</small>${form("add", '<label>Product link<textarea rows="1" name="link" inputmode="url" autocomplete="off" spellcheck="false" required maxlength="2048" placeholder="Paste a shop link"></textarea></label>', "Import gift")}</section>`;
}
function guestTools() {
  if (!state.me) return button("login", "Sign in to join");
  if (state.access === "blocked") return "Access denied.";
  return `<section>Only the owner sees your request and account name. Do not mention the gift.
 ${form("request", input("note", "Introduce yourself or ask for shipping details"), "Request shipping details")}</section>`;
}
function election(g) {
  const me = g.team.find((p) => p.name === state.me);
  const open = g.team.some((p) => p.ready === undefined);
  const choices = g.team.filter((p) => p.ready);
  return (
    "<p>" +
    (open
      ? "Volunteer, pass or vote. More than half the group can select a buyer without waiting for everyone."
      : choices.length
        ? "A buyer needs more than half the votes. Change your vote to break a tie."
        : "Someone must volunteer.") +
    "</p>" +
    (me.ready !== true ? button("volunteer", "Volunteer to buy") : "") +
    (me.ready !== false ? button("pass", "Pass") : "") +
    choices
      .map((p) =>
        button(
          "vote",
          "Vote for " +
            esc(p.name) +
            " · " +
            g.team.filter((x) => x.vote === p.name).length,
          'data-name="' + esc(p.name) + '"',
        ),
      )
      .join("")
  );
}
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
function controls(g) {
  if (g.total === undefined) return "";
  if (g.reserved && !g.mine) return "<p>Reserved</p>";
  const shipping = g.address
    ? `<p>Ship to ${esc(g.address)}</p>`
    : "<p>Ask the owner for shipping details above.</p>";
  if (g.mine) return shipping + button("release", "Release reservation");
  const left = Math.round((g.price - g.total) * 100) / 100;
  const bar = `<progress value="${g.total}" max="${g.price}"></progress>${money.format(left)} left`;
  if (!g.team)
    return (
      (g.total ? "" : button("reserve", "Reserve solo")) +
      bar +
      (left
        ? `<details><summary>Pitch in</summary>Contributors see your account name. You can read new messages after you join. Payments happen outside DibsOnDat.${form("pledge", input("amount", "Your pledge (₹)"), "Pledge")}</details>`
        : "Fully pledged")
    );
  return (
    bar +
    g.team
      .map((p) => `<p>${esc(p.name)} · ${money.format(p.amount)}</p>`)
      .join("") +
    (!left && !g.buyer ? election(g) : "") +
    (g.buyer ? "<p>Buyer · " + esc(g.buyer) + "</p>" : "") +
    (g.buyer === state.me && !g.upi
      ? button("withdraw", "Withdraw as buyer", 'class="quiet"')
      : "") +
    (g.buyer === state.me
      ? shipping +
        (g.upi
          ? ""
          : form(
              "payment",
              "Share a UPI ID, bank details or both. This locks the group." +
                [
                  ["upi", "UPI ID"],
                  ["holder", "Account holder"],
                  ["account", "Account number"],
                  ["ifsc", "IFSC"],
                ]
                  .map(([key, label]) =>
                    input(key, label).replace("required", ""),
                  )
                  .join(""),
              "Share with group",
            ))
      : "") +
    (g.upi
      ? `<p>Pay outside DibsOnDat. Verify the buyer and payment details before sending money.</p>${Object.entries(
          g.upi,
        )
          .map(
            ([key, v]) => "<p>" + key.toUpperCase() + " · " + esc(v) + "</p>",
          )
          .join("")}`
      : button("leave", "Leave group", 'class="quiet"')) +
    "<h3>Group chat</h3><p>New members see messages sent after they join. Messages stay when you leave.</p>" +
    g.messages.map((m) => `<p>${esc(m.name)} · ${esc(m.text)}</p>`).join("") +
    form("chat", input("message", "Message"), "Send")
  );
}
async function render() {
  state = await api("read");
  nav.innerHTML = state.me
    ? `<a href="/">My parties</a>${esc(state.me)}${button("logout", "Sign out")}`
    : button("login", "Sign in");
  if (!event) {
    main.innerHTML = home();
    return;
  }
  main.innerHTML = `<small>${state.live ? "Public" : "Private"} · ${esc(state.date)}</small><h1>${esc(state.title)}</h1>
 ${state.owner ? ownerTools() : guestTools()}<div class="row"><h2>Wishlist · ${state.gifts.length}</h2>${button("refresh", "Refresh", 'class="quiet"')}</div>
 <div class="grid">${state.gifts.map((g) => `<article data-gift="${g.id}"><img referrerpolicy="no-referrer" src="${esc(g.image)}" alt=""><h3><a href="${esc(g.link)}" target="_blank" rel="noreferrer">${esc(g.title)} ↗</a></h3><small data-price="${g.price}">${money.format(g.price)}</small>${g.outOfStock ? "<p>Out of stock at import. Check the shop before buying.</p>" : ""}<div class="stack">${controls(g)}</div></article>`).join("")}</div>`;
}
async function run(action, data = {}, el) {
  try {
    if (["login", "register"].includes(action) && !data.name)
      return auth(action);
    if (["share", "invite"].includes(action)) {
      await navigator.clipboard.writeText(
        location.origin +
          "/?event=" +
          event +
          (action === "invite" ? "#" + state.invite : ""),
      );
      return notice("Link copied");
    }
    if (
      (action === "rotate" ||
        (action === "publish" && state.live) ||
        (action === "access" && data.access === "blocked")) &&
      !confirm(
        "Guests who lose access will lose their reservations and pledges. Groups that shared payment details stay locked. Continue?",
      )
    )
      return;
    if (el) el.disabled = true;
    if (action === "add") el.textContent = "Fetching gift…";
    if (action !== "refresh") {
      const r = await api(action, {
        ...data,
        gift: el?.closest("article")?.dataset.gift,
      });
      dialog.close();
      if (action === "create") return location.assign("/?event=" + r.id);
      if (action === "logout") return location.assign("/");
      if (action === "request") notice("Request sent");
    }
    await render();
    if (["access", "address", "rotate"].includes(action))
      $("details").open = true;
  } catch (err) {
    notice(err.message);
  } finally {
    if (el) el.disabled = false;
    if (action === "add") el.textContent = "Import gift";
  }
}
document.onclick = (e) => {
  const el = e.target.closest("[data-action]");
  if (el) run(el.dataset.action, { ...el.dataset }, el);
};
document.onsubmit = (e) => {
  e.preventDefault();
  run(
    e.target.dataset.op,
    Object.fromEntries(new FormData(e.target)),
    e.submitter,
  );
};
try {
  config = await (await fetch("/config")).json();
  if (config.google) {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => {
      window.google.accounts.id.initialize({
        client_id: config.google,
        callback: (r) => run("google", { credential: r.credential }),
      });
      googleStatus = "";
      showGoogle();
    };
    script.onerror = () => {
      googleStatus = "Google sign-in failed to load.";
      showGoogle();
    };
    document.head.append(script);
  }
  await render();
} catch (err) {
  main.textContent = err.message;
}
