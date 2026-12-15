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
  return dashboard();
}
const quiet = 'class="quiet"';
const named = (action, text, name) =>
  button(action, text, quiet + ' data-name="' + esc(name) + '"');
const hidden = (key, value) =>
  `<input type="hidden" name="${key}" value="${esc(value)}">`;
const lines = (items) => items.join("");
function countdown(date) {
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const days = (Date.parse(date) - Date.parse(today)) / 86400000;
  return days === 0
    ? "Today"
    : days < 0
      ? "Past event"
      : days === 1
        ? "Tomorrow"
        : days + " days left";
}
function dashboard() {
  const { friends, incoming, outgoing, circles } = state.contacts;
  const tab = params.get("view") || "parties";
  const tabs = lines(
    [
      ["parties", "My parties"],
      ["tasks", "My gifts"],
      ["friends", "Friends"],
      ["inbox", "Inbox · " + state.unread],
    ].map(
      ([key, label]) =>
        `<a href="/?view=${key}" ${tab === key ? 'aria-current="page"' : ""}>${label}</a>`,
    ),
  );
  const head = `<div class="tabs">${tabs}</div>`;
  if (tab === "inbox")
    return (
      head +
      `<div class="row"><h2>Inbox</h2>${state.unread ? button("seen", "Mark all read", quiet) : ""}</div>` +
      (lines(
        state.inbox.map(
          (n) =>
            `<section class="${n.seen ? "" : "unread"}"><small>${esc(new Date(n.created).toLocaleString("en-IN"))}</small><p>${n.from ? "From " + esc(n.from) + " · " : n.to ? "To " + esc(n.to) + " · " : ""}${esc(n.text)}</p>${n.event ? `<a href="/?event=${n.event}">${esc(n.title)}</a>` : ""}${friends.includes(n.from) ? direct(n.from) : ""}</section>`,
        ),
      ) || "<p>Your inbox is empty.</p>")
    );
  if (tab === "friends")
    return (
      head +
      `<h1>Friends</h1><div class="grid"><article><small>Add a friend</small><p>Friends can see your shipping address when they buy a gift for you.</p>
 ${form("connect", input("name", "Username or Google email"), "Send request")}
 ${lines(incoming.map((n) => `<p>${esc(n)} wants to connect.</p><div class="row">${named("accept", "Accept", n)}${named("disconnect", "Decline", n)}</div>`))}
 ${lines(outgoing.map((n) => `<p>Pending · ${esc(n)}</p>${named("disconnect", "Cancel request", n)}`))}</article>
 <article><small>My friends · ${friends.length}</small>${lines(friends.map((n) => `<h3>${esc(n)}</h3>${direct(n)}${named("disconnect", "Remove friend", n)}`)) || "<p>Accept a request to start a conversation.</p>"}</article>
 <article><small>Friend groups</small>${friends.length ? form("circle", input("label", "Group name") + lines(friends.map((n) => `<label class="check"><input type="checkbox" name="names" value="${esc(n)}">${esc(n)}</label>`)), "Save group") : "<p>Add friends to invite them together.</p>"}
 ${lines(circles.map((c) => `<h3>${esc(c.label)}</h3><p>${esc(c.members.join(", "))}</p>${button("dropCircle", "Delete group", quiet + ' data-label="' + esc(c.label) + '"')}`))}</article></div>`
    );
  if (tab === "tasks")
    return (
      head +
      `<h1>My gifts</h1><div class="grid">${lines(state.tasks.map((t) => `<article><small>${esc(t.status)}</small><h3>${esc(t.gift)}</h3>${t.amount ? money.format(t.amount) : ""}${t.expiresAt ? "<p>Reserved until " + esc(new Date(t.expiresAt).toLocaleString("en-IN")) + "</p>" : ""}${t.deadline ? "<p>Pledge deadline · " + esc(t.deadline) + "</p>" : ""}<p><a href="/?event=${t.id}">${esc(t.title)}</a></p></article>`)) || "<p>Reserve a gift or join a group to track it here.</p>"}</div>`
    );
  return (
    head +
    `<div class="partyhead"><div><small>Party calendar</small><h1>My parties</h1>${lines(state.badges.map((x) => `<span class="badge">✦ ${esc(x)}</span>`))}</div>${art}</div>
 <div class="grid"><article><small>New party</small>${form("create", input("title", "List name") + input("date", "Event date", "date"), "Create private list")}</article>
 ${lines(state.lists.map((e) => `<article class="calendar"><small>${esc(countdown(e.date))}</small><h2><a href="/?event=${e.id}">${esc(e.title)}</a></h2><p>${esc(e.date)} · ${e.owner ? "Hosting" : "Invited"}</p></article>`))}</div>`
  );
}
function direct(name) {
  return (
    "<details><summary>Private message</summary>" +
    form(
      "direct",
      hidden("name", name) + input("message", "Message"),
      "Send privately",
    ) +
    "</details>"
  );
}
function invitations() {
  return `<details><summary>Invite friends</summary>${lines(state.friends.map((n) => `<p>${named("inviteFriends", "Invite " + esc(n), n)}</p>`)) || '<p><a href="/?view=friends">Add friends</a> to send private invitations.</p>'}
 ${lines(state.circles.map((c) => button("inviteFriends", "Invite group · " + esc(c.label), quiet + ' data-circle="' + esc(c.label) + '"')))}</details>`;
}
function thread(m) {
  return lines(
    (m.thread || []).map(
      (v) => `<p>${v.host ? "Host" : "Guest"} · ${esc(v.text)}</p>`,
    ),
  );
}
function games() {
  if (!state.me || state.owner || state.access === "blocked") return "";
  return `<section><details><summary>Gift roulette</summary>${form("roulette", input("amount", "Maximum budget (₹)"), "Pick an available gift")}<div id="pick"></div></details>
 ${state.missions ? `<details><summary>Secret missions</summary><p>Invited guests can see your account name and ideas. The host cannot.</p>${lines(state.missions.map((m) => `<p>${esc(m.name)} · ${esc(m.text)}</p>`))}${form("mission", input("message", "Plan a surprise"), "Share idea")}</details>` : ""}</section>`;
}
function preferences(g) {
  const options = ["Would love", "Must have", "Nice to have"]
    .map((v) => `<option ${g.priority === v ? "selected" : ""}>${v}</option>`)
    .join("");
  const reveal = g.reveal
    ? g.opened
      ? `<div class="reveal"><small>Gift unlocked</small><p>${esc(g.card || "Your gift has arrived!")}</p>${g.thanks ? "Thank-you sent" : form("thanks", input("message", "Thank the senders"), "Send thank-you")}</div>`
      : button("open", "✦ Open my gift")
    : "";
  return (
    reveal +
    `<details><summary>Edit wish</summary>${form("edit", `<label>Priority<select name="priority">${options}</select></label><label>Size, colour or notes<textarea maxlength="500" name="note">${esc(g.note ?? "")}</textarea></label><label>Pledge deadline · optional<input type="date" name="deadline" max="${esc(state.date)}" value="${esc(g.deadline ?? "")}"></label>`, "Save wish")}${button(g.archived ? "restore" : "archive", g.archived ? "Restore wish" : "Archive wish", quiet)}</details>`
  );
}
function tracking(g) {
  if (g.delivered) return "<p>Delivered</p>";
  if (g.purchased)
    return (
      "<p>Purchased</p>" +
      form("card", input("message", "Anonymous gift card"), "Save card") +
      (g.card ? "<p>" + esc(g.card) + "</p>" : "") +
      button("deliver", "Mark delivered")
    );
  return g.archived ? "" : button("purchase", "Mark purchased");
}
function settlement(g, p) {
  if (!g.upi || g.buyer === p.name) return "";
  if (p.received) return " · Received";
  if (p.sent)
    return (
      " · Sent" +
      (g.buyer === state.me
        ? named("received", "Confirm receipt from " + esc(p.name), p.name)
        : "")
    );
  return p.name === state.me
    ? button("sent", "I sent " + money.format(p.amount))
    : " · Pending";
}

function ownerTools() {
  return `<section><div class="row">${button("publish", state.live ? "Make private" : "Publish list")}${state.live ? button("share", "Copy public link") : button("invite", "Copy private invite")}</div>
 <p>Public events let any signed-in guest participate. Private events require the invite link. Only approved friends who buy a gift get your address.</p>
 <details><summary>Party access and shipping · ${state.members.length} requests</summary>
 ${button("rotate", "Expire invite link", 'class="quiet"')}
 ${form("address", `<label>Shipping address<textarea name="address" required>${esc(state.address)}</textarea></label>`, "Save address")}
 ${state.members.map((m) => `<article><strong>${esc(m.name)}</strong> · ${m.access || "Pending"}<p>${esc(m.note)}</p><div class="row">${["denied", "friend", "blocked"].map((a, i) => button("access", ["Deny address", "Add friend", "Block"][i], `data-name="${esc(m.name)}" data-access="${a}"`)).join("")}</div>${thread(m)}${m.access !== "blocked" ? form("reply", hidden("name", m.name) + input("message", "Ask about this request"), "Reply privately") : ""}</article>`).join("")}</details>${invitations()}</section>
 <section><small>Add a wish</small>${form("add", '<label>Product link<textarea rows="1" name="link" inputmode="url" autocomplete="off" spellcheck="false" required maxlength="2048" placeholder="Paste a shop link"></textarea></label>', "Import gift")}</section>`;
}
function guestTools() {
  if (!state.me) return button("login", "Sign in to join");
  if (state.access === "blocked") return "Access denied.";
  return `<section>${thread(state)}Only the owner sees your request and account name. Do not mention the gift.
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
  if (state.owner) return preferences(g);
  if (g.total === undefined) return "";
  if (g.reserved && !g.mine) return "<p>Reserved</p>";
  const shipping = g.address
    ? `<p>Ship to ${esc(g.address)}</p>`
    : "<p>Ask the owner for shipping details above.</p>";
  if (g.mine)
    return (
      shipping +
      tracking(g) +
      (g.purchased
        ? ""
        : (g.expiresAt
            ? "<p>Reserved until " +
              new Date(g.expiresAt).toLocaleString("en-IN") +
              "</p>"
            : "") + button("release", "Release reservation", quiet))
    );
  if (g.purchased && !g.team) return "<p>Purchased</p>";
  const left = Math.round((g.price - g.total) * 100) / 100;
  const bar = `<progress value="${g.total}" max="${g.price}"></progress>${money.format(left)} left`;
  if (!g.team)
    return (
      (g.total
        ? ""
        : button("reserve", "Reserve solo") +
          "<p>Reserve for 48 hours. Mark purchased to keep the gift claimed.</p>") +
      bar +
      (left && !g.closed
        ? `<details><summary>Pitch in</summary>Contributors see your account name. You can read new messages after you join. Payments happen outside DibsOnDat.${form("pledge", input("amount", "Your pledge (₹)") + '<details><summary>Split equally</summary><label>People still to pledge<input inputmode="numeric" name="count"></label>' + button("split", "Calculate my share", quiet + ' data-left="' + left + '"') + "</details>", "Pledge")}</details>`
        : left
          ? "Pledges closed"
          : "Fully pledged")
    );
  return (
    bar +
    g.team
      .map(
        (p) =>
          `<p>${esc(p.name)} · ${money.format(p.amount)}${settlement(g, p)}</p>`,
      )
      .join("") +
    (!g.closed && !g.archived && !g.buyer
      ? "<details><summary>Change pledge</summary>" +
        form("change", input("amount", "New pledge (₹)"), "Update pledge") +
        "</details>"
      : "") +
    (!g.archived && !left && !g.buyer ? election(g) : "") +
    (g.buyer ? "<p>Buyer · " + esc(g.buyer) + "</p>" : "") +
    (g.buyer === state.me && !g.upi && !g.purchased && !g.archived
      ? button("withdraw", "Withdraw as buyer", 'class="quiet"')
      : "") +
    (g.buyer === state.me
      ? shipping +
        tracking(g) +
        (g.upi || (g.archived && !g.purchased)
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
      : g.purchased
        ? ""
        : button("leave", "Leave group", 'class="quiet"')) +
    "<h3>Group chat</h3><p>New members see messages sent after they join. Messages stay when you leave.</p>" +
    g.messages.map((m) => `<p>${esc(m.name)} · ${esc(m.text)}</p>`).join("") +
    form("chat", input("message", "Message"), "Send")
  );
}
async function render() {
  state = await api("read");
  nav.innerHTML = state.me
    ? `${event ? `<a href="/">My parties</a><a href="/?view=inbox">Inbox (${state.unread})</a>` : ""}<span>${esc(state.me)}</span>${button("logout", "Sign out")}`
    : button("login", "Sign in");
  if (!event) {
    main.innerHTML = home();
    return;
  }
  main.innerHTML = `<small>${state.live ? "Public" : "Private"} · ${esc(state.date)} · ${esc(countdown(state.date))}</small><h1>${esc(state.title)}</h1>
 ${state.owner ? ownerTools() : guestTools() + games()}<div class="row"><h2>Wishlist · ${state.gifts.filter((g) => !g.archived).length}</h2>${button("refresh", "Refresh", 'class="quiet"')}</div>
 <div class="grid">${state.gifts.map((g) => `<article data-gift="${g.id}">${g.archived ? "<p>Archived by owner. Stop new purchases.</p>" : ""}<img referrerpolicy="no-referrer" src="${esc(g.image)}" alt=""><h3><a href="${esc(g.link)}" target="_blank" rel="noreferrer">${esc(g.title)} ↗</a></h3>${g.priority ? "<p>" + esc(g.priority) + "</p>" : ""}${g.note ? "<p>" + esc(g.note) + "</p>" : ""}${g.deadline ? "<p>Pledge by " + esc(g.deadline) + " · IST</p>" : ""}${g.thanks ? "<p>Thank-you · " + esc(g.thanks) + "</p>" : ""}<small data-price="${g.price}">${money.format(g.price)}</small>${g.outOfStock ? "<p>Out of stock at import. Check the shop before buying.</p>" : ""}<div class="stack">${controls(g)}</div></article>`).join("")}</div>`;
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
        "Guests who lose access lose open reservations and pledges. Purchases and groups with payment details stay locked. Continue?",
      )
    )
      return;
    if (action === "roulette") {
      const eligible = state.gifts.filter(
        (g) =>
          !g.archived &&
          !g.reserved &&
          !g.purchased &&
          !g.total &&
          !g.outOfStock &&
          g.price <= Number(data.amount),
      );
      if (!eligible.length) throw Error("No available gifts in this budget.");
      const g = eligible[Math.floor(Math.random() * eligible.length)];
      $("#pick").innerHTML =
        '<p class="reveal">✦ ' +
        esc(g.title) +
        " · " +
        money.format(g.price) +
        "</p>";
      document
        .querySelectorAll(".picked")
        .forEach((x) => x.classList.remove("picked"));
      const card = document.querySelector('[data-gift="' + g.id + '"]');
      card.classList.add("picked");
      card.scrollIntoView({ block: "center" });
      return;
    }
    if (action === "split") {
      const count = el.form.elements.count.value.trim();
      if (
        !/^\d+$/.test(count) ||
        +count < 2 ||
        +count > Number(data.left) * 100
      )
        throw Error("Choose at least two people and allow one paisa each.");
      el.form.elements.amount.value = (
        Math.ceil(Math.round(data.left * 100) / Number(count)) / 100
      ).toFixed(2);
      el.form.elements.amount.focus();
      return;
    }
    const confirmations = {
      purchase: "Confirm you bought this gift. This locks the reservation.",
      deliver:
        "Confirm delivery. The host can open the anonymous card from the event date.",
      sent: "Confirm you sent the money outside DibsOnDat.",
      received: "Confirm the money has reached your account.",
      archive:
        "Hide this gift from new guests? Existing buyers and contributors can still see it.",
    };
    if (Object.hasOwn(confirmations, action) && !confirm(confirmations[action]))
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
    }
    await render();
    if (action === "request") notice("Request sent");
    if (
      ["inviteFriends", "direct", "reply", "mission", "thanks"].includes(action)
    )
      notice("Sent");
    if (action === "mission")
      $('[data-op="mission"]').closest("details").open = true;
    if (["access", "address", "rotate", "reply"].includes(action))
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
  const formData = new FormData(e.target);
  const fields = Object.fromEntries(formData);
  if (e.target.dataset.op === "circle") fields.names = formData.getAll("names");
  run(e.target.dataset.op, fields, e.submitter);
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
