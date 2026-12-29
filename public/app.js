import { ages, interests } from "./gift-options.js";
import {
  indiaDate,
  nextAnnualDate,
  annualPreset,
  festivalNames,
  nextFestival,
  reminders,
  reminderLead,
} from "./dates.js";
import { giftName, shopName } from "./products.js";
import { mountChat } from "./chat.js";
import {
  achievementGrid,
  previewBadge,
  celebrate,
  bindShare,
} from "./badges.js";
import { occasions } from "./occasions.js";
import {
  names,
  character,
  characterIndex,
  photoFrame,
  hills,
} from "./characters.js";
import { art } from "./art.js";
import { pageHead, pageInfo } from "./metadata.js";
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
let params,
  event,
  invite,
  browsing,
  onlyFollowing,
  includePast,
  search,
  pendingFollow,
  pendingGift;
let state, config, chat;
async function api(action, data = {}) {
  const r =
    action === "photo"
      ? await fetch("/profile-photo", { method: "PUT", body: data.file })
      : await fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event, invite, action, ...data }),
        });
  if (r.status === 429) throw Error("Too many requests. Wait a minute.");
  let result;
  try {
    result = await r.json();
  } catch (cause) {
    if (!(cause instanceof SyntaxError)) throw cause;
    throw new SyntaxError(
      `Wishmallow returned an invalid reply (HTTP ${r.status}). Refresh the page.`,
      { cause },
    );
  }
  if (!r.ok && result.error === "Sign in first." && state?.me)
    location.replace("/");
  if (!r.ok) {
    const error = Error(result.error);
    error.refresh = result.refresh;
    throw error;
  }
  return result;
}
const toast = $(".toast");
const decision = $("#decision");
function dismissNotice() {
  clearTimeout(notice.timer);
  toast.hidden = true;
}
$(".toast button").onclick = dismissNotice;
function notice(text, kind = "info") {
  dismissNotice();
  (decision.open ? decision : dialog.open ? dialog : document.body).append(
    toast,
  );
  toast.dataset.kind = kind;
  $("output").textContent = text;
  toast.hidden = false;
  if (kind !== "error") notice.timer = setTimeout(dismissNotice, 6000);
}
document.addEventListener(
  "invalid",
  (e) => {
    e.preventDefault();
    const field = e.target;
    if (
      field.form &&
      field.form.querySelector(
        "input:invalid, select:invalid, textarea:invalid",
      ) !== field
    )
      return;
    field.closest("details")?.setAttribute("open", "");
    field.focus();
    notice(field.validationMessage, "error");
  },
  true,
);
function ask(
  title,
  message,
  label,
  { keepDates = false, danger = false } = {},
) {
  const current = state;
  const route = params;
  dismissNotice();
  $("#decision-title").textContent = title;
  $("#decision-text").textContent = message;
  $("#decision [value=approve]").textContent = label;
  $("#decision [value=approve]").classList.toggle("danger", danger);
  $("#decision [value=keep]").hidden = !keepDates;
  decision.returnValue = "cancel";
  decision.showModal();
  return new Promise((resolve) => {
    decision.onclose = () => {
      decision.onclose = null;
      const choice = decision.returnValue;
      resolve(
        current !== state || route !== params || choice === "cancel"
          ? undefined
          : choice === "approve",
      );
    };
  });
}
$(".choices").onclick = (e) => {
  if (e.target.matches("button")) decision.close(e.target.value);
};
let googleStatus = "Loading Google sign-in…";
function showGoogle() {
  if (!dialog.open || !config.google) return;
  const slot = $("aside");
  if (!slot) return;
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
 ${form(action, input("name", "Username") + input("password", "Password", "password") + (login ? "" : '<span class="hint">Use at least 12 characters.</span>' + `<details class="taste"><summary>Gift preferences (optional)</summary>${tasteFields()}<small>Only you see these choices.</small></details>`), login ? "Sign in" : "Create account")}
 ${button(login ? "register" : "login", login ? "Create account" : "Sign in instead", 'class="quiet"')}`;
  if (!dialog.open) dialog.showModal();
  showGoogle();
}
$(".close").onclick = () => {
  pendingGift = undefined;
  pendingFollow = undefined;
  dialog.close();
};
dialog.addEventListener("close", () => {
  if (dialog.contains(toast)) dismissNotice();
  if (!dialog.open && dialog.querySelector("[data-op=photo]"))
    $("dialog div").replaceChildren();
});
dialog.oncancel = () => {
  pendingGift = undefined;
  pendingFollow = undefined;
};
function readLocation() {
  chat?.destroy();
  chat = undefined;
  params = new URLSearchParams(location.search);
  event = params.get("event");
  invite = location.hash.slice(1);
  includePast = !!history.state?.includePast;
  onlyFollowing = params.get("section") === "following";
  browsing =
    !event &&
    params.get("view") === "events" &&
    (onlyFollowing || params.get("section") === "public");
  search = history.state?.search ?? "";
  pendingGift = params.get("gift");
  pendingFollow = undefined;
  sortBy = "priority";
}
function eventTabs() {
  const links = state.me
    ? [
        ["", "Your events"],
        ["public", "Public events"],
        ["following", "Following"],
      ]
    : [];
  return `<div class="event-tabs">${lines(links.map(([key, label]) => `<a href="/?view=events${key ? "&section=" + key : ""}" ${(params.get("section") || "") === key ? 'aria-current="page"' : ""}>${label}</a>`))}</div>`;
}
function followControl(item) {
  if (item.owner) return "<small>Your event</small>";
  if (!state.me)
    return button(
      "chooseFollow",
      "Sign in to follow",
      quiet + ` data-event="${item.id}"`,
    );
  return button(
    item.following ? "unfollow" : "follow",
    item.following ? "Unfollow" : "Follow",
    `class="quiet" data-event="${item.id}"`,
  );
}
function eventCode(id) {
  return id.slice(0, 8).toUpperCase();
}
function listing(e) {
  return `<span class="stamp">${dayText(e.date).replace(" ", "<br>")}</span><div><b>${esc(e.title)}</b><span class="host-name">${e.host ? "Hosted by " + esc(e.host) : "Host name not set"}</span>${e.excerpt ? `<span class="excerpt">${esc(e.excerpt)}</span>` : ""}<span>${e.date.slice(0, 4)} · ${e.yearly ? "Yearly · " : ""}${countdown(e.date)} · ${e.count} ${e.count === 1 ? "wish" : "wishes"}</span><span class="code">Event code · ${esc(eventCode(e.id))}</span></div>`;
}
function results() {
  const norm = (t) =>
    t.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
  const query = norm(search);
  const today = indiaDate();
  const matches = state.directory.filter(
    (e) =>
      (!state.me || !onlyFollowing || e.following) &&
      norm(e.title + " " + (e.host || "") + " " + eventCode(e.id)).includes(
        query,
      ),
  );
  const future = matches
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const previous = matches
    .filter((e) => e.date < today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const cards = (group) =>
    lines(
      group.map(
        (e) =>
          `<div class="public-event" data-list="${e.id}"><a href="/?event=${e.id}" class="quest">${listing(e)}<i>›</i></a>${followControl(e)}</div>`,
      ),
    );
  if (!future.length && previous.length && !includePast)
    return '<p class="empty">No upcoming events match. Select Include past events to see earlier lists.</p>';
  if (!matches.length)
    return `<p class="empty">${query ? "No events match your search." : onlyFollowing ? 'Follow an event from <a href="/?view=events&section=public">Public events</a> to see it here.' : "No public events yet."}</p>`;
  return `${cards(future)}${includePast && previous.length ? "<h3>Past events</h3>" + cards(previous) : ""}`;
}
function directoryPage() {
  const heading = state.me ? "h2" : "h1";
  return `<div class="directory"><${heading}>${state.me && onlyFollowing ? "Following" : "Public events"}</${heading}>
 <label>Search events<input id="search-events" type="search" value="${esc(search)}" placeholder="Event, host or event code"></label>
 <label class="check"><input id="include-past" type="checkbox" ${includePast ? "checked" : ""}>Include past events</label>
 <p>${state.me ? "Only you can see which events you follow." : "Sign in to follow events, reserve a gift or contribute."}</p>
 <div id="results" aria-live="polite">${results()}</div></div>`;
}
function home() {
  if (!state.me && browsing) return directoryPage();
  if (!state.me)
    return `<div class="hero">${hills}<div class="intro"><h1>Your wishlist.<br><span>Party mode.</span></h1><p>Create an event. Paste product links to build your wishlist. Friends can reserve gifts or split the cost without spoiling the surprise.</p>${button("register", "Create my event")}<a class="browse" href="/?view=events&section=public">Browse public events →</a></div><div class="treasure">${art}</div></div>
 <h2>How to play</h2><div class="grid">${[
   [
     "Paste a link",
     "Paste a product link. We fetch the name, photo and price.",
   ],
   [
     "Invite friends",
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
  const today = indiaDate();
  const days = (Date.parse(date) - Date.parse(today)) / 86400000;
  return days === 0
    ? "Today"
    : days < 0
      ? "Past event"
      : days === 1
        ? "Tomorrow"
        : days + " days left";
}
function dayText(date) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
function profileEditor() {
  const { birthday, look } = state.profile;
  const options = (size, labels, chosen) =>
    Array.from({ length: size }, (_, i) => {
      const value = String(i + 1).padStart(2, "0");
      return `<option value="${value}" ${chosen === value ? "selected" : ""}>${labels ? labels[i] : i + 1}</option>`;
    }).join("");
  return `<section class="profile"><h2>Character &amp; birthday</h2>
 ${form(
   "profile",
   `<fieldset><legend>Your character${state.photo ? " and photo frame" : ""}</legend><div class="picker">${lines(names.map((n, i) => `<label><input type="radio" name="look" value="${i}" ${i === (look ?? characterIndex(state.me)) ? "checked" : ""}>${character(state.me, i)}<span>${n}</span>${state.photo ? portrait(state.me, i, state.photo) : ""}</label>`))}</div>${state.photo ? '<p class="frame-help">Find people shows your character. Only you and accepted friends see your framed photo.</p>' : ""}</fieldset>
 <fieldset><legend>Birthday · friends only</legend><div class="datepair">
 <label>Month<select name="month"><option value="">Private</option>${options(12, "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), birthday?.slice(0, 2))}</select></label>
 <label>Day<select name="day"><option value="">Private</option>${options(31, null, birthday?.slice(3))}</select></label></div></fieldset>`,
   "Save profile",
 )}
 <p>Leave both fields private to hide your birthday. Friends see the month and day only.</p>${tasteEditor(state.profile)}</section>`;
}
function personName(name) {
  const { username, displayName } = state.identities[name];
  return (displayName ? displayName + " " : "") + "@" + username;
}
function portrait(name, look, photo) {
  if (!photo) return character(name, look);
  return `<span class="portrait"><img src="/profile-photo/${esc(photo)}" alt="Profile photo">${photoFrame(look ?? characterIndex(name))}</span>`;
}
function photoEditor() {
  const look = state.profile.look ?? characterIndex(state.me);
  $("dialog div").innerHTML = `<h2>Profile photo</h2>
    <div class="photo-preview">${portrait(state.me, look, state.photo)}</div>
    <p>Only you and accepted friends can see your photo. Find people shows your character.</p>
    <form data-op="photo">
      <label>Choose a photo<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required></label>
      <span class="hint">JPEG, PNG or WebP · up to 5 MB and 32 megapixels. The frame matches your character.</span>
      <button disabled>Save photo</button>
    </form>
    ${state.photo ? button("removePhoto", "Remove photo", quiet) : ""}`;
  const input = $("dialog [name=file]"),
    save = $("dialog [data-op=photo] button"),
    preview = $(".photo-preview");
  input.onchange = () => {
    save.disabled = true;
    preview.innerHTML = portrait(state.me, look, state.photo);
    const file = input.files[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )
      return notice(
        "Choose a JPEG, PNG or WebP photo of 5 MB or less.",
        "error",
      );
    const reader = new FileReader();
    reader.onerror = () => notice("Cannot read this photo.", "error");
    reader.onload = () => {
      if (file !== input.files[0] || !dialog.open || !preview.isConnected)
        return;
      const img = new Image();
      img.alt = "Photo preview";
      img.onload = () => {
        if (file !== input.files[0] || !dialog.open || !preview.isConnected)
          return;
        if (img.naturalWidth * img.naturalHeight > 32000000)
          return notice("Choose a photo up to 32 megapixels.", "error");
        preview.innerHTML = `<span class="portrait">${photoFrame(look)}</span>`;
        preview.firstElementChild.prepend(img);
        save.disabled = false;
      };
      img.onerror = () => notice("Cannot read this photo.", "error");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };
  dialog.showModal();
}
function identityCard() {
  const { username, displayName } = state.identities[state.me];
  return `<div class="identity"><div class="identity-name">${portrait(state.me, state.profile.look, state.photo)}<div><small>Your username</small><strong>@${esc(username)}</strong>${displayName ? esc(displayName) : ""}</div></div><div class="identity-actions">${button("copyUsername", "Copy username", quiet)}${button("editIdentity", "Edit profile", quiet)}${button("photoEditor", state.photo ? "Change photo" : "Add photo", quiet)}</div></div>`;
}
function editIdentity() {
  const { username, displayName } = state.identities[state.me];
  $("dialog div").innerHTML =
    `<h2>Edit profile</h2>${form("identity", `<label>Username<span class="username"><span aria-hidden="true">@</span><input name="username" required maxlength="31" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(username)}"></span></label><span class="hint">Use 3–30 English letters, numbers, hyphens or underscores. Use this username for password sign-in.</span><label>Display name (optional)<input name="displayName" maxlength="40" value="${esc(displayName || "")}"></label><span class="hint">Friends and event participants can see this name.</span><label class="check"><input type="checkbox" name="hiddenProfile" ${state.profile.discoverable === false ? "checked" : ""}>Hide me from Find people</label><span class="hint">Signed-in users see your character, display name and @username here. If you hide your profile, they can still add you by exact @username.</span>`, "Save profile")}`;
  dialog.showModal();
  $("dialog [name=username]").select();
}
function friendCard(n) {
  const { username, displayName } = state.identities[n];
  const person = state.roster.find((p) => p.name === n);
  const history = state.tasks.filter((t) => t.recipient === n);
  return `<div class="friend"><div class="player">${portrait(n, person.look, person.photo)}<div><h3>${esc(displayName || "@" + username)}</h3>${displayName ? "<span>@" + esc(username) + "</span>" : ""}${person.birthday ? dayText(nextAnnualDate(person.birthday)) + " · " + countdown(nextAnnualDate(person.birthday)) : ""}</div></div>
 ${lines(person.links.map((link) => `<a href="/?event=${link.id}">Birthday wishlist · ${esc(link.title)}</a>`))}
 ${history.length ? `<details><summary>Your gifts to this friend · ${history.length}</summary>${lines(history.map((t) => `<p>${esc(giftName(t.gift))} · ${esc(t.date)}</p>`))}</details>` : ""}
 ${direct(n)}<details><summary>Write a wall note</summary>${form("wall", hidden("name", n) + input("message", "Note for their private wall"), "Send note")}</details>${named("disconnect", "Remove friend", n)}</div>`;
}
function taskCard(t) {
  return `<a class="quest" href="/?event=${t.id}&gift=${t.giftId}"><img alt="" referrerpolicy="no-referrer" src="${esc(t.image)}"><div><small>${esc(t.status)}${t.amount ? " · " + money.format(t.amount) : ""}</small><b>${esc(giftName(t.gift))}</b><span>${esc(t.title)} · ${esc(t.date)}</span>
 ${t.expiresAt ? "<span>Reserved until " + esc(new Date(t.expiresAt).toLocaleString("en-IN")) + "</span>" : ""}${t.deadline ? "<span>Pledge by " + esc(t.deadline) + "</span>" : ""}</div><i>›</i></a>`;
}
function calendarItem(e) {
  const detail = e.birthday
    ? e.id
      ? "Open birthday wishlist · " + esc(e.listName)
      : "Birthday"
    : (e.owner ? (e.live ? "Public" : "Private") : "Invited") +
      " · " +
      e.count +
      (e.count === 1 ? " wish" : " wishes") +
      (e.yearly ? " · Yearly · " + e.date.slice(0, 4) : "");
  const requests = e.shippingPending
    ? '<span class="request-count">' +
      e.shippingPending +
      " shipping request" +
      (e.shippingPending === 1 ? "" : "s") +
      " pending</span>"
    : "";
  const body = `<span class="stamp">${dayText(e.date).replace(" ", "<br>")}</span><div><b>${esc(e.title)}</b><span>${detail}</span>${requests}</div><strong>${countdown(e.date)}</strong>`;
  return e.birthday && !e.id
    ? `<div class="quest">${body}</div>`
    : `<a class="quest eventlink" href="/?event=${e.id}${e.shippingPending ? "&shipping=1" : ""}">${body}<i aria-hidden="true">›</i></a>`;
}
function descriptionInput(value = "") {
  return `<label>Description (optional)<textarea name="description" maxlength="2000" rows="4" placeholder="What are you celebrating? What should guests know?">${esc(value)}</textarea></label><span class="hint">Anyone with access to the event can read this.</span>`;
}
function presets() {
  const choices = Object.keys(occasions);
  return `<div class="preset-summary" hidden><strong></strong>${button("changePreset", "Change preset", quiet)}</div><fieldset class="presets"><legend>Start with a preset</legend>${lines(choices.slice(0, 4).map((name) => button("preset", esc(name), `class="quiet" data-preset="${esc(name)}"`)))}<select aria-label="More occasions" id="occasion"><option value="">More occasions…</option>${lines(choices.slice(4).map((name) => `<option>${esc(name)}</option>`))}</select></fieldset>`;
}
async function applyPreset(name) {
  const title = $(".create [name=title]"),
    description = $(".create [name=description]"),
    date = $(".create [name=date]");
  const edited =
    (title.value && title.value !== title.dataset.preset) ||
    (description.value && description.value !== description.dataset.preset);
  if (
    edited &&
    !(await ask(
      "Replace your edits?",
      "The " + name + " preset will replace the event name and description.",
      "Use preset",
    ))
  )
    return;
  $(".create [name=occasion]").value = name;
  $(".create [name=repeat]").value = annualPreset(name) ? "yearly" : "once";
  title.dataset.preset = title.value = name;
  description.dataset.preset = description.value = occasions[name];
  if (!date.value || date.value === date.dataset.preset) {
    date.dataset.preset = date.value =
      name === "My birthday" && state.profile.birthday
        ? nextAnnualDate(state.profile.birthday)
        : festivalNames.includes(name)
          ? (nextFestival(name, indiaDate()) ?? "")
          : "";
  }
  const hint = $(".festival-note");
  hint.hidden = !festivalNames.includes(name);
  hint.textContent = !date.value
    ? "The next date is unavailable. Set your event date."
    : name === "Eid"
      ? "Eid al-Fitr depends on moon sightings. Check your local date."
      : name === "Secret Santa"
        ? "Choose your gift exchange date."
        : "Check your local date. You can change it for this year.";
  const summary = $(".preset-summary");
  summary.querySelector("strong").textContent = name;
  summary.hidden = false;
  $(".presets").hidden = true;
  date.focus();
  if (matchMedia("(max-width: 720px)").matches)
    $(".create").scrollIntoView({ block: "start" });
}
function eventsPage() {
  const today = indiaDate();
  const current = state.lists.filter((e) => e.date >= today);
  const past = state.lists.filter((e) => e.date < today).reverse();
  const owned = current.filter((e) => e.owner);
  const invited = current.filter((e) => !e.owner);
  return `<div class="hub events"><div><h2>My events</h2>
 ${lines(owned.map(calendarItem)) || '<p class="empty">No upcoming events. Create one to start a wishlist.</p>'}
 ${invited.length ? `<h2 id="invitations" tabindex="-1">Invitations</h2>${lines(invited.map(calendarItem))}` : ""}
 <h2>Past events</h2><div class="past">${lines(past.map(calendarItem)) || '<p class="empty">No past events yet.</p>'}</div></div>
 <section class="create"><h2>Create an event</h2>${presets()}${form("create", hidden("occasion", "") + input("title", "Event name") + input("date", "Event date", "date") + '<span class="hint festival-note" hidden></span>' + '<label>Repeat<select name="repeat"><option value="once">Once</option><option value="yearly">Repeat yearly</option></select></label>' + descriptionInput(), "Create private list")}<p>Yearly events keep unfulfilled wishes and the same link. Purchased gifts stay in gift history.</p></section></div>`;
}
function reminderOptions() {
  return (
    '<fieldset class="reminder-options"><legend>Inbox reminders</legend>' +
    lines(
      Object.entries(reminders).map(([key, rule]) => {
        const lead = reminderLead(state.profile, key);
        return `<label>${rule.label}<select name="${key}">${lines([-1, ...rule.choices].map((n) => `<option value="${n}" ${n === lead ? "selected" : ""}>${n < 0 ? "Off" : n === 0 ? "On the day" : n + " " + rule.unit + (n === 1 ? "" : "s") + " before"}</option>`))}</select></label>`;
      }),
    ) +
    "</fieldset>"
  );
}
function accountSettings() {
  return `<section class="profile settings"><h2>Account settings</h2>${identityCard()}
 ${form(
   "settings",
   `<label>Public host name<input name="publicName" maxlength="60" value="${esc(state.profile.publicName || "")}" placeholder="Name people can search for"></label><span class="hint">Default for public events. A name set on an event takes priority. Public listings include a description preview.</span><label>Nickname on Home<input name="nickname" maxlength="30" value="${esc(state.profile.nickname || "")}" placeholder="${esc(state.identities[state.me].username)}"></label>
 <label>Private wall<select name="wall"><option value="show">Show on Home</option><option value="hide" ${state.profile.wall === "hide" ? "selected" : ""}>Hide on Home</option></select></label>
 <p>Only you can see your wall. Notes also appear in your inbox.</p>${reminderOptions()}`,
   "Save settings",
 )}
 <a href="/?view=profile">Edit character and birthday →</a>
 <h3>Account security</h3><p>Share your @username with friends. Google email addresses stay private. Sessions end after 30 minutes of inactivity or seven days.</p>
 ${button("logoutAll", "Sign out everywhere", quiet)}</section>`;
}
function wall() {
  if (state.profile.wall === "hide") return "";
  const notes = state.inbox.filter(
    (n) => n.wall && n.from && state.contacts.friends.includes(n.from),
  );
  const thanks = state.tasks.filter((t) => t.thanks);
  return `<h2>My wall</h2><section class="wall"><small>Only you can see this</small>
 ${lines(thanks.map((t) => `<blockquote><b>Thank you · ${esc(giftName(t.gift))}</b><p>${esc(t.thanks)}</p><a href="/?event=${t.id}&gift=${t.giftId}">View gift ›</a></blockquote>`))}
 ${lines(notes.slice(0, 5).map((n) => `<blockquote><b>${esc(personName(n.from))}</b> · ${esc(new Date(n.created).toLocaleDateString("en-IN"))}<p>${esc(n.text)}</p></blockquote>`))}
 ${notes.length || thanks.length ? '<a href="/?view=inbox">Open inbox ›</a>' : '<p>Notes from friends and thank-you cards for gifts you helped send will appear here.</p><a href="/?view=friends">Write to a friend →</a>'}</section>`;
}
function accountMenu() {
  return `<details class="account"><summary aria-label="Account menu">${portrait(state.me, event ? state.look : state.profile.look, state.photo)}</summary>
 <div><a href="/?view=profile">Character &amp; birthday</a><a href="/?view=settings">Account settings</a>${button("logout", "Sign out")}</div></details>`;
}
function basecamp() {
  const birthdays = state.roster
    .filter((p) => p.birthday)
    .flatMap((p) => {
      const date = nextAnnualDate(p.birthday);
      const entry = { title: personName(p.name), date, birthday: true };
      const links = p.links.filter((link) => link.date === date);
      return links.length
        ? links.map((link) => ({ ...entry, id: link.id, listName: link.title }))
        : [entry];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const quests = state.tasks.filter(
    (t) => !["Delivered", "Archived"].includes(t.status),
  );
  const earned = state.badges.filter((b) => b.won);
  const side =
    wall() +
    (birthdays.length
      ? `<h2>Friends’ birthdays</h2>${lines(birthdays.map(calendarItem))}`
      : "");
  const player =
    state.profile.nickname ||
    state.profile.displayName ||
    state.identities[state.me].username;
  const focus = state.lists.find((e) => e.owner && e.date >= indiaDate());
  const step = focus
    ? `<a class="button next" href="/?event=${focus.id}&step=${focus.count ? "share" : "add"}">${focus.count ? "Share wishlist" : "Add first gift"} <span aria-hidden="true">→</span></a>`
    : '<a class="button next" href="/?view=events&step=create">Create event <span aria-hidden="true">→</span></a>';
  return `<div class="camp">${hills}<div class="campcopy"><small>Level ${1 + earned.length} · ${earned.length} of ${state.badges.length} badges</small>
 <h1>${esc(player)}</h1><div class="xp" aria-label="Badges earned">${state.badges.map((_, i) => `<i class="${i < earned.length ? "earned" : ""}"></i>`).join("")}</div>
 <div class="earnedbadges">${lines(earned.slice(-3).map((x) => `<span class="badge">✦ ${esc(x.name)}</span>`)) || "Your first wish earns a badge."}</div>
 <div class="waypoint">Next${focus ? " · " + esc(focus.title) : ""}</div>${step}</div>
 <div class="champ">${character(state.me, state.profile.look)}</div></div>
 <div class="hub"><div>${achievementGrid(state.badges)}
 ${quests.length ? `<h2>Active quests</h2>${lines(quests.map(taskCard))}` : ""}
 </div>${side ? `<div>${side}</div>` : ""}</div>`;
}
function currentTab() {
  return event ? "events" : params.get("view") || "home";
}
function navigation() {
  const tab = currentTab();
  const tabs = lines(
    [
      ["home", "Home"],
      ["events", "My events"],
      ["tasks", "My gifts"],
      ["friends", "Friends"],
      ["inbox", "Inbox · " + state.unread],
    ].map(
      ([key, label]) =>
        `<a href="/?view=${key}" ${tab === key ? 'aria-current="page"' : ""}>${label}</a>`,
    ),
  );
  return `<div class="tabs">${tabs}</div>${accountMenu()}`;
}
function inbox(friends) {
  const filter = params.get("filter") || "all";
  const chats = state.lists.filter((e) => e.chat);
  const matches = (n, key) =>
    key === "all" || (key === "events" ? !!n.event : !n.event);
  const threads = new Set();
  const entries = state.inbox.filter((n) => {
    if (!matches(n, filter)) return false;
    if (!n.thread) return true;
    const key = n.event + ":" + n.thread;
    if (threads.has(key)) return false;
    threads.add(key);
    return true;
  });
  const filters = [
    ["all", "All"],
    ["personal", "Personal"],
    ["events", "Events"],
  ].map(([key, label]) => {
    const unread = state.inbox.filter((n) => !n.seen && matches(n, key)).length;
    return `<a href="/?view=inbox&filter=${key}" ${filter === key ? 'aria-current="page"' : ""}>${label}${unread ? " · " + unread : ""}</a>`;
  });
  return `<div class="row"><h2>Inbox</h2>${state.unread && filter === "all" ? button("seen", "Mark all read", quiet) : ""}</div>
 <div class="event-tabs">${lines(filters)}</div>
 ${filter !== "personal" && chats.length ? `<h3>Event chats</h3><div class="chat-links">${lines(chats.map((e) => `<a href="/?event=${e.id}&thread=main">${esc(e.title)} · ${esc(dayText(e.date))}</a>`))}</div>` : ""}
 ${
   lines(
     entries.map(
       (
         n,
       ) => `<section class="${n.seen ? "" : "unread"}"><small>${n.event ? "Event" : "Personal"} · ${esc(new Date(n.created).toLocaleString("en-IN"))}</small>
 <p>${n.wall ? "Wall note · " : ""}${n.from ? "From " + esc(personName(n.from)) + " · " : n.to ? "To " + esc(personName(n.to)) + " · " : ""}${esc(n.text)}</p>
 ${n.friendRequest ? '<a href="/?view=friends">View requests</a>' : ""}${n.event ? `<a href="/?event=${n.event}${n.shipping ? "&shipping=1" : n.thread ? "&thread=" + n.thread : n.gift ? "&gift=" + n.gift : ""}">${esc(n.title)}${n.shipping ? " · Open shipping" : n.thread ? " · Open chat" : ""}</a>` : ""}${friends.includes(n.from) ? direct(n.from) : ""}</section>`,
     ),
   ) || "<p>No messages here yet.</p>"
 }`;
}
function findPeople() {
  return `<section class="find-people">
    <h2>Find people</h2>
    <form data-op="connect">
      <input name="name" type="search" required placeholder="Search by name or @username" aria-label="Search by name or @username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40">
      <button>Send request</button>
    </form>
    <p class="hint">Select Add on a profile, or enter an exact @username to send a request.</p>
    <div id="people-results" aria-live="polite"></div>
  </section>`;
}
function bindPeople(previous) {
  const input = $('[data-op="connect"] input');
  const results = $("#people-results");
  const status = new Map();
  for (const [group, label] of [
    ["friends", "Friends"],
    ["outgoing", "Pending"],
    ["incoming", "Request received"],
  ])
    for (const name of state.contacts[group])
      status.set(state.identities[name].username, label);
  let limit = 6;
  if (previous) {
    input.value = previous.querySelector("input").value;
    limit = Math.max(limit, previous.querySelectorAll(".person").length);
  }
  const submit = input.form.querySelector("button");
  function show() {
    const term = input.value.trim().toLowerCase();
    const matches = state.people.filter(({ username, displayName }) =>
      term.startsWith("@")
        ? username.startsWith(term.slice(1))
        : username.includes(term) || displayName?.toLowerCase().includes(term),
    );
    const exact = matches.find(
      (person) => person.username === term.replace(/^@/, ""),
    );
    if (exact) {
      matches.splice(matches.indexOf(exact), 1);
      matches.unshift(exact);
    }
    const handle = term.replace(/^@/, "");
    const relationship = status.get(handle);
    submit.textContent = relationship || "Send request";
    submit.disabled = Boolean(
      relationship ||
      handle === state.identities[state.me].username ||
      !/^[a-z0-9_-]{3,30}$/.test(handle) ||
      (matches.length && !exact && !term.startsWith("@")),
    );
    const cards = matches
      .slice(0, limit)
      .map(({ username, displayName, look }) => {
        const label = status.get(username);
        return `<div class="person">
        ${character(username, look)}
        <div>${displayName ? "<strong>" + esc(displayName) + "</strong>" : ""}<span>@${esc(username)}</span></div>
        ${label ? "<small>" + label + "</small>" : button("connect", "Add", `class="quiet" aria-label="Add @${esc(username)}" data-name="${esc(username)}"`)}
      </div>`;
      });
    results.innerHTML = cards.length
      ? `<div class="people-grid">${lines(cards)}</div>${matches.length > limit ? '<button class="quiet more-people" type="button">Show more people</button>' : ""}`
      : `<p class="no-people">${term ? "No matching profiles. Check the spelling or ask for their @username." : "No other profiles to show yet."}</p>`;
    const more = $(".more-people");
    if (more)
      more.onclick = () => {
        limit += 6;
        show();
      };
  }
  input.oninput = () => {
    limit = 6;
    show();
  };
  show();
}
function dashboard() {
  const { friends, incoming, outgoing, circles } = state.contacts;
  const tab = currentTab();
  if (tab === "profile") return profileEditor();
  if (tab === "settings") return accountSettings();
  if (tab === "events")
    return eventTabs() + (browsing ? directoryPage() : eventsPage());
  if (tab === "inbox") return inbox(friends);
  if (tab === "friends")
    return `<h1>Friends</h1>${identityCard()}${findPeople()}<div class="grid roster"><article><h2>Requests</h2>
 ${incoming.length || outgoing.length ? "" : "<p>No pending requests.</p>"}
 ${lines(incoming.map((n) => `<p>${esc(personName(n))} wants to connect.</p><div class="row">${named("accept", "Accept", n)}${named("disconnect", "Decline", n)}</div>`))}
 ${lines(outgoing.map((n) => `<p>Pending · ${esc(personName(n))}</p>${named("disconnect", "Cancel request", n)}`))}<p class="hint shipping-note">Friends can see your saved shipping address when they reserve a gift or become the group buyer.</p></article>
 <article class="friend-list"><h2>My friends · ${friends.length}</h2>${lines(friends.map(friendCard)) || "<p>Accept a request to start a conversation.</p>"}</article>
 <article><h2>Friend groups</h2>${friends.length ? form("circle", input("label", "Group name") + lines(friends.map((n) => `<label class="check"><input type="checkbox" name="names" value="${esc(n)}">${esc(personName(n))}</label>`)), "Save group") : "<p>Add friends to invite them together.</p>"}
 ${lines(circles.map((c) => `<h3>${esc(c.label)}</h3><p>${esc(c.members.map(personName).join(", "))}</p>${button("dropCircle", "Delete group", quiet + ' data-label="' + esc(c.label) + '"')}`))}</article></div>`;
  if (tab === "tasks")
    return `<h1>My gifts</h1><div class="log">${lines(state.tasks.map(taskCard)) || `<section class="gift-start"><h2>Find a gift</h2><p>Reserve a gift or join a group to track it here.</p><div><a class="button" href="/?view=events&section=public">Browse public events</a>${state.lists.some((e) => !e.owner && e.date >= indiaDate()) ? '<a href="/?view=events#invitations">View invitations</a>' : ""}</div></section>`}</div>`;
  return basecamp();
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
  return `<details><summary>Invite friends</summary>${lines(state.friends.map((n) => `<p>${named("inviteFriends", "Invite " + esc(personName(n)), n)}</p>`)) || '<p><a href="/?view=friends">Add friends</a> to send private invitations.</p>'}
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
  if (state.date < indiaDate()) return "";
  return `<section class="tools"><details><summary>Gift roulette</summary>${form("roulette", input("amount", "Maximum budget (₹)"), "Pick an available gift")}<div id="pick"></div></details>
 ${state.missions ? `<details><summary>Secret missions</summary><p>Invited guests can see your username and ideas. The host cannot.</p>${lines(state.missions.map((m) => `<p>${esc(personName(m.name))} · ${esc(m.text)}</p>`))}${form("mission", input("message", "Plan a surprise"), "Share idea")}</details>` : ""}</section>`;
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
  if (g.previousDate) return reveal;
  return (
    reveal +
    `<details><summary>Edit wish</summary>${form("edit", `<label>Priority<select name="priority">${options}</select></label><label>Size, colour or notes<textarea maxlength="500" name="note">${esc(g.note ?? "")}</textarea></label><label>Pledge deadline · optional<input type="date" name="deadline" max="${esc(state.date)}" value="${esc(g.deadline ?? "")}"></label>`, "Save wish")}${button(g.archived ? "restore" : "archive", g.archived ? "Restore wish" : "Archive wish", quiet)}${button("deleteWish", "Delete wish", 'class="danger"')}</details>`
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
  return g.archived && !(g.previousDate && g.upi)
    ? ""
    : button("purchase", "Mark purchased");
}
function settlement(g, p) {
  if (!g.upi || g.buyer === p.name) return "";
  if (p.received) return " · Received";
  if (p.sent)
    return (
      " · Sent" +
      (g.buyer === state.me
        ? named(
            "received",
            "Confirm receipt from " + esc(personName(p.name)),
            p.name,
          )
        : "")
    );
  return p.name === state.me
    ? button("sent", "I sent " + money.format(p.amount))
    : " · Pending";
}

function tasteFields(taste = {}) {
  const choices = (values, value) =>
    values
      .map((v) => `<option ${v === value ? "selected" : ""}>${esc(v)}</option>`)
      .join("");
  return `<div class="taste-options"><label>Age range<select name="ageBand"><option value="">Prefer not to say</option>${choices(ages, taste.ageBand)}</select></label>
  <label>Interest<select name="interest"><option value="">No preference</option>${choices(interests, taste.interest)}</select></label></div>`;
}

function tasteEditor(taste) {
  return `<details class="taste"><summary>Personalize gift ideas</summary>
  <p class="hint">Only you see these choices. Your last 12 recognized gifts help rank ideas across lists.</p>
  ${form("taste", tasteFields(taste) + '<label class="reset-ideas"><input type="checkbox" name="reset"> Forget past picks</label>', "Save preferences")}</details>`;
}

function giftIdeas() {
  const cards = (items) =>
    `<div class="idea-grid">${items
      .map(
        (item) => `<div class="idea">
    <img loading="lazy" referrerpolicy="no-referrer" width="74" height="74" alt="" src="${esc(item.image)}">
    <div><small>${esc(item.reason)}</small><a target="_blank" rel="noopener noreferrer" href="${esc(item.link)}">${esc(item.name)}&nbsp;↗</a></div>
    ${button("add", "+ Add", `data-link="${esc(item.link)}" data-suggested="true" aria-label="Add ${esc(item.name)}"`)}
  </div>`,
      )
      .join("")}</div>`;
  const ideas = state.ideas;
  if (!ideas.length) return "";
  return `<div class="gift-ideas"><div class="idea-heading"><h3>Gift ideas for you</h3><small>Only you can see these</small></div>
  ${cards(ideas.slice(0, 3))}
  ${ideas.length > 3 ? `<details><summary>More ideas (${ideas.length - 3})</summary>${cards(ideas.slice(3))}</details>` : ""}
  ${tasteEditor(state.taste)}</div>`;
}

function addWish() {
  return `<section class="addwish"><h2>Add to my list</h2>${form("add", '<label>Product link<textarea rows="1" name="link" inputmode="url" autocomplete="off" spellcheck="false" required maxlength="2048" placeholder="Paste a shop link"></textarea></label>', "Import gift")}${giftIdeas()}</section>`;
}

function editEvent() {
  const choices = Object.keys(occasions);
  const preset = `<label>Occasion<select name="occasion"><option value="">Custom event</option>${lines(choices.map((name) => `<option ${name === state.occasion ? "selected" : ""}>${esc(name)}</option>`))}</select></label>`;
  return `<details class="editabout"><summary>Edit event</summary>${form(
    "schedule",
    `<label>Event name<input name="title" required maxlength="120" value="${esc(state.title)}"></label>
   <label>Event date<input name="date" type="date" required value="${state.date}"></label>` +
      preset +
      "<p>Guests get a notice when you change the date or name. Pledge deadlines move with the date.</p>",
    "Save event",
  )}</details>`;
}
function ownerTools() {
  const preview = listing({
    ...state,
    id: event,
    count: state.gifts.filter((g) => !g.archived).length,
  });
  return `${addWish()}<section class="management">
  <div class="row"><span>${state.yearly ? "Repeats yearly" : "One-time event"}</span>${button("repeat", state.yearly ? "Stop repeating" : "Repeat yearly", quiet)}</div><p class="visibility">${state.live ? "Listed in" : "Preview before publishing to"} <a href="/?view=events&section=public">Public events</a> · ${button("editHost", state.host ? "Edit host name" : "Add host name", quiet)}</p>
  <div class="listing-preview quest">${preview}</div><div class="row">${button("publish", state.live ? "Make private" : "Publish list")}${state.live ? button("share", "Copy public link") : button("invite", "Copy private invite")}</div>

 ${hostShipping()}${invitations()}</section>`;
}
const shippingLabels = {
  friend: "Friend access",
  pending: "Pending approval",
  approved: "Address approved",
  denied: "Address denied",
  revoked: "Access revoked",
  blocked: "Blocked",
  closed: "Request closed",
};
function canShowAddress(status) {
  return status === "friend" || status === "approved";
}
function shippingMessages(m) {
  return m.note ? `<p>${esc(m.note)}</p>${thread(m)}` : "";
}
function privateReply(m) {
  if (m.status !== "pending") return "";
  return form(
    "reply",
    hidden("name", m.name) +
      hidden("requestId", m.requestId) +
      '<label>Private message<input name="message" maxlength="500" required></label>',
    "Reply privately",
  );
}
function shippingRequest(m) {
  const decision = (value, label, extra = quiet) =>
    button(
      "access",
      label,
      `data-name="${esc(m.name)}" data-access="${value}" data-request-id="${esc(m.requestId ?? "")}" ${extra}`,
    );
  const pending = m.status === "pending";
  const friend = state.friends.includes(m.name);
  const approved = canShowAddress(m.status);
  const review = m.requestId && !approved;
  return `<article class="shipping-request" data-status="${m.status}">
    <div class="row"><strong>${esc(personName(m.name))}</strong><span class="request-state">${shippingLabels[m.status]}</span></div>
    <p class="hint">${friend ? "Friend" : "Outside your friends list"} · ${m.invitedDirectly ? "Invited by you" : m.usedInvite ? "Invite link" : "Public list"}</p>
    ${shippingMessages(m)}
    ${review && !state.address ? "<p>Save your address to share it with a buyer.</p>" : ""}
    <div class="row">
    ${review && state.address ? decision("approved", "Approve address", "") : ""}
    ${pending ? decision("denied", "Deny address") : ""}
    ${approved ? decision("revoked", "Revoke address") : ""}
    ${m.status === "blocked" ? decision("guest", "Unblock") : decision("blocked", "Block")}
    </div>
    ${privateReply(m)}
  </article>`;
}
function hostShipping() {
  const pending = state.members.filter((m) => m.status === "pending");
  const other = state.members.filter(
    (m) => m.status !== "pending" && m.status !== "closed",
  );
  const closed = state.members.filter((m) => m.status === "closed");
  return `<details id="shipping-panel" class="host-shipping">
    <summary>Event access and shipping · ${pending.length} pending</summary>
    <p>Friends who reserve a gift or become the group buyer can see your saved address automatically. Other buyers need your approval. This applies to public and private lists.</p>
    <details class="address-editor" ${state.address ? "" : "open"}><summary>${state.address ? "Edit private address" : "Add private address"}</summary>
    ${form(
      "address",
      `<label>Shipping address or post office box<textarea name="address" maxlength="500" autocomplete="off" required>${esc(state.address)}</textarea></label>
      <span class="hint">Friends who buy can see the new address. Other buyers need approval again. Keep addresses out of descriptions and messages.</span>`,
      "Save address",
    )}
    ${state.address ? button("removeAddress", "Remove address", quiet) : ""}
    </details>
    <h3>Shipping requests</h3>
    <p>Check who sent the request. The gift stays hidden. If you deny or revoke access, even a friend needs your approval.</p>
    ${lines([...pending, ...other].map(shippingRequest)) || '<p class="empty">No active requests.</p>'}
    ${closed.length ? `<details><summary>Closed requests (${closed.length})</summary>${lines(closed.map(shippingRequest))}</details>` : ""}
    ${button("rotate", "Expire invite link", quiet)}
  </details>`;
}
function showAddressButton() {
  return button("showAddress", "Show address", quiet);
}
function guestTools() {
  if (!state.me) return "";
  if (state.access === "blocked") return "Access denied.";
  const request = state.shipping;
  if (!request)
    return '<p class="shipping-hint">Only solo buyers and selected group buyers can see a shipping address. Friends get access automatically. Other buyers need approval.</p>';
  const available = request.status === "available";
  return `<details id="shipping-panel" class="shipping"><summary>Shipping details${available ? "" : " · " + shippingLabels[request.status]}</summary>
    ${
      available
        ? `<p>The host sees your account name and message. Keep the gift a surprise.</p>
    ${form("request", '<label>Introduce yourself<input name="note" maxlength="300" required></label>', "Request shipping details")}`
        : (request.status === "friend"
            ? "<p>You can use your friend’s address for delivery.</p>"
            : "") +
          (canShowAddress(request.status) ? showAddressButton() : "") +
          shippingMessages(request) +
          privateReply(request)
    }
  </details>`;
}
function shippingControl() {
  const request = state.shipping;
  if (!request) return "";
  if (canShowAddress(request.status))
    return (
      "<p>" + shippingLabels[request.status] + "</p>" + showAddressButton()
    );
  return button(
    "shipping",
    request.status === "available"
      ? "Ask for shipping details"
      : shippingLabels[request.status],
    quiet,
  );
}
function openShipping() {
  const panel = $("#shipping-panel");
  if (!panel) return notice("No active shipping request.");
  panel.open = true;
  const target =
    panel.querySelector("[name=note]") ?? panel.querySelector("summary");
  target.focus({ preventScroll: true });
  panel.scrollIntoView({ block: "start" });
}
function hideAddress() {
  const address = dialog.querySelector(".delivery-address");
  if (!address) return;
  address.replaceChildren();
  dialog.close();
}
dialog.addEventListener("close", () =>
  dialog.querySelector(".delivery-address")?.replaceChildren(),
);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hideAddress();
});
window.addEventListener("pagehide", hideAddress);
async function showAddress() {
  const current = state,
    route = params;
  const data = await api("shippingAddress", {
    requestId: state.shipping.requestId,
  });
  if (state !== current || params !== route || dialog.open || document.hidden)
    return;
  $("dialog div").innerHTML =
    '<h2>Shipping address</h2><p class="delivery-address"></p><p>Use this address only for delivery. Keep it out of chats.</p>';
  dialog.querySelector(".delivery-address").textContent = data.address;
  dialog.showModal();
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
            esc(personName(p.name)) +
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
function pledgeDialog(id) {
  const g = state.gifts.find((item) => item.id === id);
  const mine = g.team?.find((p) => p.name === state.me);
  const { remaining, count, first } = g.split;
  const share = (g.split.share / 100).toFixed(2);
  $("dialog div").innerHTML =
    `<h2>${mine ? "Change pledge" : "Pitch in"}</h2><b>${esc(giftName(g.title))}</b>
 <p>${money.format(remaining / 100)} ${mine ? "available including your pledge" : "left"}</p>
 ${form(mine ? "change" : "pledge", hidden("gift", id) + input("amount", "Your pledge (₹)") + `<label class="check"><input type="checkbox" name="equal">Split equally</label><span class="hint">${money.format(remaining / 100)} ÷ ${count} ${first ? "(you and one more person)" : "(including you)"}. Other pledges stay unchanged.</span>`, mine ? "Update pledge" : "Pledge")}
 <p class="hint">Event guests see your name in chat. Only this gift’s group sees your pledge. Payments happen outside Wishmallow.</p>`;
  const amount = $("dialog [name=amount]"),
    equal = $("dialog [name=equal]");
  amount.value = mine?.amount ?? "";
  let manual = amount.value;
  equal.onchange = () => {
    if (equal.checked) manual = amount.value;
    amount.readOnly = equal.checked;
    amount.value = equal.checked ? share : manual;
    if (!equal.checked) amount.focus();
  };
  dialog.showModal();
  amount.focus();
}
function controls(g) {
  if (state.owner) return preferences(g);
  const closed = state.date < indiaDate();
  if (!state.me)
    return closed || g.outOfStock || g.shopError
      ? ""
      : button("choose", "Sign in to reserve");
  if (g.total === undefined) return "";
  if (g.reserved && !g.mine) return '<p class="taken">Reserved</p>';
  const shipping =
    !g.delivered && !g.previousDate && (!g.archived || g.purchased || g.upi)
      ? shippingControl()
      : "";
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
  const bar = g.total
    ? `<div class="meter"><div><b>${Math.floor((100 * g.total) / g.price)}% pledged</b><span>${money.format(left)} left</span></div><progress aria-label="Group funding" value="${g.total}" max="${g.price}"></progress></div>`
    : "";
  const canCommit = !closed && !g.outOfStock && !g.shopError;
  const canPledge =
    canCommit && !g.closed && !g.archived && !g.buyer && left > 0;
  const renewal = g.renewal
    ? `<div class="renewal"><p>Your previous pledge of ${money.format(g.renewal)} does not count until you confirm.</p>
   ${canPledge && g.renewal <= left ? button("confirmPledge", "Confirm " + money.format(g.renewal)) : ""}
   ${button("declinePledge", "Decline pledge", quiet)}</div>`
    : "";
  if (!g.team)
    return (
      renewal +
      bar +
      (!canCommit
        ? ""
        : (g.total
            ? ""
            : button("reserve", "Reserve solo") +
              "<p class='privacy'>48-hour hold · Hidden from the host</p>") +
          (canPledge
            ? button("pitch", "Pitch in", quiet)
            : left
              ? "Pledges closed"
              : "Fully pledged"))
    );
  return (
    bar +
    g.team
      .map(
        (p) =>
          `<div class="contributor">${character(p.name, p.look)}<div><b>${esc(personName(p.name))}</b> · ${money.format(p.amount)}${settlement(g, p)}</div></div>`,
      )
      .join("") +
    (canCommit && !g.closed && !g.archived && !g.buyer
      ? button("changePledge", "Change pledge", quiet)
      : "") +
    (!g.archived && !left && !g.buyer ? election(g) : "") +
    (g.buyer ? "<p>Buyer · " + esc(personName(g.buyer)) + "</p>" : "") +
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
      ? `<p>Pay outside Wishmallow. Verify the buyer and payment details before sending money.</p>${Object.entries(
          g.upi,
        )
          .map(
            ([key, v]) => "<p>" + key.toUpperCase() + " · " + esc(v) + "</p>",
          )
          .join("")}`
      : g.purchased
        ? ""
        : button("leave", "Leave group", 'class="quiet"')) +
    button("openThread", "Gift chat", quiet)
  );
}

let sortBy = "priority";
function inventory() {
  const past = state.gifts.filter((g) => g.previousDate);
  return (
    giftCards(state.gifts.filter((g) => !g.previousDate)) +
    (past.length
      ? '<h2 style="grid-column:1/-1">Gift history</h2>' + giftCards(past)
      : "")
  );
}
function shopDetails(g) {
  if (g.archived || state.date < indiaDate()) return "";
  const changed =
    g.wasPrice !== undefined
      ? "<span>Previously " + money.format(g.wasPrice) + "</span>"
      : "";
  const status = g.shopError
    ? "Price check failed. Check the shop again."
    : g.outOfStock
      ? "Out of stock"
      : g.checkedAt
        ? "Checked " +
          new Date(g.checkedAt).toLocaleString("en-IN", {
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
            timeZone: "Asia/Kolkata",
          }) +
          " IST"
        : "Price needs a check";
  return `<div class="shop-check"><div>${changed}<span>${esc(status)}</span></div>${state.me && state.access !== "blocked" && !g.purchased && !g.upi ? button("checkPrice", "Check price", quiet) : ""}</div>`;
}
function giftCards(gifts) {
  const tiers = { "Must have": 3, "Would love": 2, "Nice to have": 1 };
  const rank = (g) => tiers[g.priority] ?? 0;
  const list = [...gifts].sort(
    (a, b) =>
      Number(!!a.archived) - Number(!!b.archived) ||
      (sortBy === "price" ? a.price - b.price : rank(b) - rank(a)),
  );
  return (
    lines(
      list.map((g) => {
        const level = rank(g);
        const name = giftName(g.title);
        const title = esc(name);
        const destination =
          'href="' +
          esc(g.link) +
          '" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"';
        const flags = level
          ? `<p class="rarity"><span aria-hidden="true">${"✦".repeat(level)}</span> ${esc(g.priority)}</p>`
          : "";
        return `<article class="slot tier${level}" data-gift="${g.id}">
 <div class="product-photo">${flags}<a class="photo" ${destination} aria-label="Open ${title} at the shop"><img referrerpolicy="no-referrer" src="${esc(g.image)}" alt=""></a></div>
 <div class="product-title"><h3><a ${destination} title="${esc(g.title)}">${title}</a></h3>
 ${name !== g.title ? '<details class="product-name"><summary>Full product name</summary><p>' + esc(g.title) + "</p></details>" : ""}
 </div><div class="buy-row"><small data-price="${g.price}">${money.format(g.price)}</small>
 <a class="button quiet shop-link" ${destination}>View on ${esc(shopName(g.link))} <span aria-hidden="true">↗</span></a></div>
 <div> ${g.previousDate ? "<p>Past gift · " + esc(g.previousDate) + "</p>" : g.archived ? "<p>Archived by owner. Stop new purchases.</p>" : ""}
${g.note ? "<p>" + esc(g.note) + "</p>" : ""}${g.deadline ? "<p>Pledge by " + esc(g.deadline) + " · IST</p>" : ""}${g.thanks ? "<p>Thank-you · " + esc(g.thanks) + "</p>" : ""}
 </div><div class="price-status">${shopDetails(g)}</div>
 <div class="stack">${controls(g)}</div></article>`;
      }),
    ) || '<p class="empty">No gifts yet.</p>'
  );
}
function focusGift(id) {
  const card = Array.from(document.querySelectorAll("[data-gift]")).find(
    (card) => card.dataset.gift === id,
  );
  if (!card) return;
  card.scrollIntoView({ block: "center" });
  card.classList.add("picked");
  card
    .querySelector("button[data-action=reserve],.stack summary")
    ?.focus({ preventScroll: true });
}
function animateGift(id) {
  const card = document.querySelector('[data-gift="' + id + '"] .reveal');
  if (!card || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const stage = document.createElement("div");
  stage.className = "celebrate";
  stage.setAttribute("aria-hidden", "true");
  stage.innerHTML =
    '<div class="parcel"><i></i></div>' +
    Array.from(
      { length: 20 },
      (_, i) =>
        `<b style="--theta:${i * 18}deg;--dist:${74 + (i % 4) * 17}px;--tone:${["#ffe16a", "#ff7399", "#df416a", "#aa6bcd"][i % 4]}"></b>`,
    ).join("");
  card.append(stage);
  setTimeout(() => stage.remove(), 1550);
}
let announcing = false;
async function showAwards() {
  if (announcing || document.hidden || !state?.hasAwards) return;
  announcing = true;
  try {
    while (state.hasAwards && !document.hidden) {
      const current = state;
      const { badge, more } = await api("claimBadges");
      current.hasAwards = more;
      if (badge) await celebrate(badge, dialog, notice);
    }
  } catch (error) {
    notice(error.message, "error");
  } finally {
    announcing = false;
  }
}
document.addEventListener("visibilitychange", showAwards);
let revision = 0;
let lastInboxCheck = 0,
  paintedDay,
  watchTimer,
  checkingEvent = false;
function scheduleWatch() {
  clearTimeout(watchTimer);
  if (!document.hidden && state) watchTimer = setTimeout(watchEvent, 10000);
}
async function watchEvent() {
  clearTimeout(watchTimer);
  if (document.hidden || !state || checkingEvent) return;
  if (main.hasAttribute("aria-busy")) return scheduleWatch();
  const current = revision;
  const original = state;
  checkingEvent = true;
  try {
    if (
      !event &&
      paintedDay !== indiaDate() &&
      !main.querySelector("form[data-dirty]")
    )
      return await render(true);
    if (!event && (!state.me || Date.now() - lastInboxCheck < 60000)) return;
    lastInboxCheck = Date.now();
    const head = await api("watch");
    if (current !== revision || original !== state) return;
    if (head.private) {
      chat?.destroy();
      chat = undefined;
      dialog.close();
      decision.close("cancel");
      state = undefined;
      main.textContent = "This list is private.";
      return;
    }
    if (state.me && !head.signedIn) return location.replace("/");
    if (state.me && state.unread !== head.unread) {
      const inboxLink = nav.querySelector('a[href="/?view=inbox"]');
      if (inboxLink) inboxLink.textContent = "Inbox · " + head.unread;
      if (
        (currentTab() === "inbox" ||
          (currentTab() === "events" &&
            $(".create") &&
            !$(".create [name=title]").value)) &&
        !main.querySelector("form[data-dirty]")
      )
        return await render(true);
      state.unread = head.unread;
    }
    if (!event) return;
    const shippingChanged = head.shippingVersion !== state.shippingVersion;
    if (shippingChanged) hideAddress();
    const changed =
      shippingChanged ||
      head.date !== state.date ||
      head.yearly !== state.yearly ||
      head.title !== state.title ||
      head.shopRevision !== state.shopRevision ||
      head.day !== paintedDay;
    if (!changed) return;
    const shippingOpen = $("#shipping-panel")?.open;
    const drafts = Array.from(main.querySelectorAll("form[data-dirty]")).map(
      (form) => ({
        op: form.dataset.op,
        recipient: form.querySelector("[type=hidden][name=name]")?.value,
        gift: form.closest("article")?.dataset.gift,
        values: new FormData(form),
      }),
    );
    if (
      dialog.open &&
      dialog.querySelector("[data-op=pledge],[data-op=change]")
    )
      dialog.close();
    await render(true);
    if (current + 1 !== revision) return;
    if (shippingOpen && $("#shipping-panel")) $("#shipping-panel").open = true;
    for (const draft of drafts) {
      const form = Array.from(main.querySelectorAll("form")).find(
        (f) =>
          f.dataset.op === draft.op &&
          f.querySelector("[type=hidden][name=name]")?.value ===
            draft.recipient &&
          f.closest("article")?.dataset.gift === draft.gift,
      );
      if (!form) continue;
      for (const [name, value] of draft.values) {
        const input = form.elements.namedItem(name);
        if (input && input.type !== "hidden") input.value = value;
      }
      form.dataset.dirty = "true";
      const details = form.closest("details");
      if (details) details.open = true;
      if (form.closest("#shipping-panel")) $("#shipping-panel").open = true;
    }
    notice(
      shippingChanged
        ? "Shipping details changed. Check the event."
        : head.shopRevision !== original.shopRevision
          ? "Shop details changed. Review the price and availability."
          : "The event changed. Check the date and gift details.",
    );
  } catch (error) {
    if (original !== state) return;
    hideAddress();
    notice(error.message, "error");
    console.error("Event update failed", event, error);
  } finally {
    checkingEvent = false;
    scheduleWatch();
  }
}
main.addEventListener("input", (e) => {
  const form = e.target.closest("form[data-op]");
  if (form) form.dataset.dirty = "true";
});
document.addEventListener("visibilitychange", watchEvent);
async function render(background = false) {
  decision.close("cancel");
  const current = ++revision;
  const result = await api("read", {
    people: currentTab() === "friends",
    directory: browsing,
    background,
  });
  if (current !== revision) return;
  state = result;
  paint(background);
}
let lastActivity = Date.now(),
  lastCheck = Date.now();
function activity() {
  if (!state?.me) return;
  const now = Date.now();
  if (now - lastActivity >= config.idle) {
    location.replace("/");
    return;
  }
  lastActivity = now;
  if (now - lastCheck >= 60000) {
    lastCheck = now;
    api("activity").catch((error) => {
      console.error(error);
      notice(error.message, "error");
    });
  }
}
for (const type of ["pointerdown", "keydown", "wheel", "touchmove"])
  document.addEventListener(type, activity, { passive: true });
setInterval(() => {
  if (state?.me && Date.now() - lastActivity >= config.idle)
    location.replace("/");
}, 10000);
let previousHead;
function updatePageHead() {
  const head = pageHead(
    pageInfo(params, event ? state : undefined),
    config.origin,
  );
  if (previousHead === head) return;
  document.head
    .querySelectorAll(
      'title, link[rel="canonical"], meta[name="description"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]',
    )
    .forEach((tag) => tag.remove());
  document.head.insertAdjacentHTML("beforeend", head);
  previousHead = head;
}
function paint(background = false) {
  updatePageHead();
  scheduleWatch();
  paintedDay = indiaDate();
  if (!background) lastActivity = Date.now();
  const previous = chat?.snapshot();
  chat?.destroy();
  chat = undefined;
  showAwards();
  nav.innerHTML = state.me ? navigation() : button("login", "Sign in");
  if (!event) {
    const previousPeople = $(".find-people");
    main.innerHTML = home();
    if ($("#people-results")) bindPeople(previousPeople);
    if ($("#include-past"))
      $("#include-past").onchange = (e) => {
        includePast = e.target.checked;
        history.replaceState({ ...history.state, includePast }, "");
        $("#results").innerHTML = results();
      };
    if ($("#search-events"))
      $("#search-events").oninput = (e) => {
        search = e.target.value;
        history.replaceState({ search, includePast, top: window.scrollY }, "");
        $("#results").innerHTML = results();
      };
    main
      .querySelectorAll(".badge-tile")
      .forEach((tile, i) => bindShare(tile, dialog, state.badges[i], notice));
    if ($("#occasion"))
      $("#occasion").onchange = (e) => {
        const name = e.target.value;
        e.target.value = "";
        if (name) applyPreset(name);
      };
    if (
      state.me &&
      params.get("view") === "events" &&
      params.get("step") === "create"
    ) {
      $(".create [name=title]").focus();
      params.delete("step");
      history.replaceState(null, "", "/?" + params);
    }
    return;
  }
  main.innerHTML = `<div class="eventtitle"><div><small>${state.live ? "Public" : "Private"} · ${esc(dayText(state.date))} ${state.date.slice(0, 4)} · ${state.yearly ? "Yearly · " : ""} ${esc(countdown(state.date))}</small><h1>${esc(state.title)}</h1>${state.live ? `<p class="host-name">${state.host ? "Hosted by " + esc(state.host) : "Host name not set"}</p>` : ""}</div>${art}</div>
 ${state.live && !state.owner && state.access !== "blocked" ? `<div class="followbar"><a href="/?view=events&section=public">Public events</a>${followControl({ ...state, id: event })}</div>` : ""}
 ${state.description ? `<div class="about"><small>About this event</small><p>${esc(state.description)}</p></div>` : ""}
 ${state.date < indiaDate() ? `<p class="event-ended">${state.needsDate ? "The next festival date is unavailable. The owner must set a new date." : "This event has ended."} New reservations and pledges are closed.</p>` : ""}
 ${state.owner ? editEvent() + `<details class="editabout"><summary>${state.description ? "Edit" : "Add"} description</summary>${form("description", descriptionInput(state.description), "Save description")}</details>` : ""}
 ${state.owner ? ownerTools() : games()}
 <div class="row inventoryhead"><h2>Wishlist · ${state.gifts.filter((g) => !g.archived).length}</h2><div><select aria-label="Sort gifts" id="sort"><option value="priority">Priority first</option><option value="price">Lowest price</option></select>${button("refresh", "Refresh", quiet)}</div></div>
 <div class="grid inventory">${inventory()}</div>${state.owner ? "" : guestTools()}`;
  if (state.chat)
    chat = mountChat({
      state,
      api,
      esc,
      previous,
      requested: params.get("thread"),
      notice,
    });
  $("#sort").value = sortBy;
  $("#sort").onchange = (e) => {
    sortBy = e.target.value;
    $(".inventory").innerHTML = inventory();
  };
  if (state.owner && params.has("step")) {
    const target =
      params.get("step") === "share"
        ? $(".management [data-action=share], .management [data-action=invite]")
        : $(".addwish textarea");
    target.scrollIntoView({ block: "center" });
    target.focus({ preventScroll: true });
    params.delete("step");
    history.replaceState(null, "", "/?" + params + location.hash);
  }
  if (!background && params.has("shipping")) {
    openShipping();
    params.delete("shipping");
    history.replaceState(history.state, "", "/?" + params + location.hash);
  }
  if (pendingGift && state.me) {
    focusGift(pendingGift);
    pendingGift = undefined;
  }
}
async function run(action, data = {}, el) {
  dismissNotice();
  try {
    if (action === "photoEditor") return photoEditor();
    if (action === "editIdentity") return editIdentity();
    if (action === "copyUsername") {
      await navigator.clipboard.writeText(
        "@" + state.identities[state.me].username,
      );
      return notice("Username copied");
    }
    if (action === "openThread")
      return chat.select(el.closest("[data-gift]").dataset.gift);
    if (action === "pitch" || action === "changePledge")
      return pledgeDialog(el.closest("[data-gift]").dataset.gift);
    if (
      action === "editHost" ||
      (action === "publish" && !state.live && !state.host && !data.host)
    ) {
      const publish = action === "publish";
      $("dialog div").innerHTML =
        `<h2>Public host name</h2><p>Guests can search for this name. Use a name you want everyone to see.</p>${form(publish ? "publish" : "host", `<label>Hosted by<input name="host" maxlength="60" required value="${esc(state.host || "")}"></label>`, publish ? "Publish with this name" : "Save host name")}`;
      dialog.showModal();
      return;
    }
    if (action === "previewBadge")
      return previewBadge(dialog, state.badges[Number(data.id)], notice);
    if (action === "chooseFollow") {
      pendingFollow = data.event;
      return auth("login");
    }
    if (action === "changePreset") {
      $(".preset-summary").hidden = true;
      $(".presets").hidden = false;
      $(".presets button").focus();
      return;
    }
    if (action === "preset") return applyPreset(data.preset);
    if (action === "choose") {
      pendingGift = el.closest("[data-gift]").dataset.gift;
      return auth("login");
    }
    if (["login", "register"].includes(action) && !data.name)
      return auth(action);
    if (["share", "invite"].includes(action)) {
      await navigator.clipboard.writeText(
        config.origin +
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
      !(await ask(
        "Change guest access?",
        "Guests who lose access lose open reservations and pledges. Purchases and groups with payment details stay locked.",
        action === "publish"
          ? "Make private"
          : action === "rotate"
            ? "Expire link"
            : "Block guest",
      ))
    )
      return;
    if (action === "shipping") return openShipping();
    if (action === "showAddress") {
      el.disabled = true;
      return await showAddress();
    }
    if (
      action === "access" &&
      data.access === "approved" &&
      !(await ask(
        "Share your address?",
        personName(data.name) +
          " can see your saved shipping address for this event and keep a copy.",
        "Share address",
      ))
    )
      return;
    if (
      action === "removeAddress" &&
      !(await ask(
        "Remove your address?",
        "This cancels all current address approvals for this event.",
        "Remove address",
      ))
    )
      return;
    if (
      action === "address" &&
      data.address.trim() !== state.address &&
      state.members.some((m) => m.status === "approved") &&
      !(await ask(
        "Change your address?",
        "Friends who buy can see the new address. Other buyers need your approval again.",
        "Save address",
      ))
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
          !g.shopError &&
          g.price <= Number(data.amount),
      );
      if (!eligible.length) throw Error("No available gifts in this budget.");
      const g = eligible[Math.floor(Math.random() * eligible.length)];
      $("#pick").innerHTML =
        '<p class="reveal">✦ ' +
        esc(giftName(g.title)) +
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
    if (action === "deleteWish") {
      const gift = state.gifts.find(
        (g) => g.id === el.closest("[data-gift]").dataset.gift,
      );
      if (
        !(await ask(
          "Delete this wish?",
          "This permanently removes “" +
            giftName(gift.title) +
            "” from the wishlist. You cannot undo this action.",
          "Delete wish",
          { danger: true },
        ))
      )
        return;
    }
    if (action === "removePhoto") dialog.close();
    const confirmations = {
      removePhoto: [
        "Remove your photo?",
        "Your friends will see your character instead.",
        "Remove photo",
        { danger: true },
      ],
      logoutAll: [
        "Sign out everywhere?",
        "You will need to sign in again on all devices, including this one.",
        "Sign out",
      ],
      purchase: [
        "Mark as purchased?",
        "Confirm that you bought this gift. This locks the reservation.",
        "Mark purchased",
      ],
      deliver: [
        "Mark as delivered?",
        "The host can open the anonymous card from the event date.",
        "Mark delivered",
      ],
      sent: [
        "Did you send the money?",
        "Confirm that you sent the money outside Wishmallow.",
        "Mark sent",
      ],
      received: [
        "Did you receive the money?",
        "Check your account before you confirm receipt.",
        "Confirm receipt",
      ],
      archive: [
        "Archive this wish?",
        "New guests will no longer see this gift. Existing buyers and contributors can still see it.",
        "Archive wish",
      ],
    };
    if (
      Object.hasOwn(confirmations, action) &&
      !(await ask(...confirmations[action]))
    )
      return;
    if (action === "repeat") data.yearly = !state.yearly;
    if (action === "profile") {
      if (Boolean(data.day) !== Boolean(data.month))
        throw Error("Choose both month and day, or leave both private.");
      data.birthday = data.day ? data.month + "-" + data.day : "";
      if (data.birthday && data.birthday !== state.profile.birthday) {
        const date = nextAnnualDate(data.birthday);
        const linked = state.lists.filter(
          (e) =>
            e.owner &&
            e.yearly &&
            e.occasion === "My birthday" &&
            e.date !== date,
        );
        if (linked.length) {
          data.syncBirthdays = await ask(
            "Move birthday events?",
            "You have " +
              linked.length +
              " yearly birthday event(s) on a different date. Guests will see the new date of " +
              date +
              ".",
            "Move dates",
            { keepDates: true },
          );
          if (data.syncBirthdays === undefined) return;
        }
      }
    }
    if (["reserve", "confirmPledge", "pledge", "change"].includes(action)) {
      const id = data.gift ?? el.closest("article").dataset.gift;
      const g = state.gifts.find((item) => item.id === id);
      data.price = g.price;
      data.eventDate = state.date;
      if (
        action === "confirmPledge" &&
        !(await ask(
          "Renew your pledge?",
          "Pledge " + money.format(g.renewal) + " for " + state.date + "?",
          "Confirm pledge",
        ))
      )
        return;
    }
    if (el) el.disabled = true;
    const route = params;
    if (action === "add") el.textContent = "Fetching gift…";
    if (action === "checkPrice") el.textContent = "Checking shop…";
    let shopResult;
    if (action !== "refresh") {
      const r = await api(action, {
        ...data,
        gift: data.gift ?? el?.closest("article")?.dataset.gift,
      });
      if (action === "checkPrice") shopResult = r;
      if (action === "logout" || action === "logoutAll")
        return location.assign("/");
      if (route !== params) return;
      dialog.close();
      if (action === "create") return location.assign("/?event=" + r.id);
    }
    await render();
    if (route !== params) return;
    if (pendingFollow && state.me) {
      const target = $(
        '[data-action="follow"][data-event="' +
          CSS.escape(pendingFollow) +
          '"]',
      );
      pendingFollow = undefined;
      if (target) {
        target.textContent = "Confirm follow";
        target
          .closest(".public-event, .followbar")
          .classList.add("confirm-follow");
        target.scrollIntoView({ block: "center" });
        target.focus({ preventScroll: true });
      }
    }
    if (action === "follow" || action === "unfollow")
      notice(action === "follow" ? "Following event" : "Unfollowed event");
    if (action === "checkPrice")
      notice(
        "Shop price " +
          money.format(shopResult.price) +
          (shopResult.outOfStock ? " · Out of stock" : ""),
      );
    if (action === "schedule") notice("Event saved");
    if (action === "confirmPledge") notice("Pledge confirmed");
    if (action === "host") notice("Host name saved");
    if (action === "description") notice("Description saved");
    if (action === "taste") notice("Gift preferences saved");
    if (action === "add") notice("Gift added to your wishlist");
    if (action === "settings") notice("Settings saved");
    if (action === "photo") notice("Profile photo saved");
    if (action === "removePhoto") notice("Profile photo removed");
    if (action === "identity")
      notice("Saved @" + state.identities[state.me].username);
    if (action === "connect") notice("Friend request sent");
    if (action === "accept") notice("Friend request accepted");
    if (action === "deleteWish") notice("Wish deleted");
    if (action === "archive") notice("Wish archived");
    if (action === "restore") notice("Wish restored");
    if (action === "edit") notice("Wish saved");
    if (action === "profile") notice("Profile saved");
    if (action === "open") animateGift(el.closest("article").dataset.gift);
    if (action === "reserve") {
      focusGift(el.closest("article").dataset.gift);
      notice("Reserved for 48 hours");
    }
    if (action === "request") notice("Request sent");
    if (action === "address") notice("Address saved privately");
    if (action === "removeAddress") notice("Address removed");
    if (action === "access")
      notice(
        data.access === "guest"
          ? "Guest unblocked"
          : shippingLabels[data.access],
      );
    if (
      [
        "inviteFriends",
        "wall",
        "direct",
        "reply",
        "mission",
        "thanks",
      ].includes(action)
    )
      notice("Sent");
    if (action === "mission")
      $('[data-op="mission"]').closest("details").open = true;
    if (
      [
        "access",
        "address",
        "removeAddress",
        "rotate",
        "reply",
        "request",
      ].includes(action) &&
      $("#shipping-panel")
    )
      $("#shipping-panel").open = true;
  } catch (err) {
    if (err.refresh) {
      dialog.close();
      try {
        await render();
      } catch (refreshError) {
        notice(refreshError.message, "error");
        return;
      }
    }
    notice(err.message, "error");
  } finally {
    if (el) el.disabled = false;
    if (action === "add")
      el.textContent = data.suggested ? "+ Add" : "Import gift";
    if (action === "checkPrice") el.textContent = "Check price";
  }
}
document.addEventListener("keydown", (e) => {
  const menu = $(".account[open]");
  if (menu && e.key === "Escape") {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});
document.onclick = (e) => {
  const menu = $(".account[open]");
  if (menu && !menu.contains(e.target)) menu.open = false;
  const el = e.target.closest("[data-action]");
  if (el) return run(el.dataset.action, { ...el.dataset }, el);
  const card = e.target.closest("[data-gift]");
  if (
    card?.querySelector("[data-action=openThread]") &&
    !e.target.closest("a,button,form,details,label,input,textarea,select") &&
    window.getSelection().isCollapsed
  )
    chat.select(card.dataset.gift);
};
document.addEventListener("input", (e) => {
  if (toast.dataset.kind === "error") dismissNotice();
  if (e.target.matches("[name=username]") && e.target.value.startsWith("@"))
    e.target.value = e.target.value.replace(/^@/, "");
});
document.onsubmit = (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  const fields = Object.fromEntries(formData);
  if (e.target.dataset.op === "create") {
    fields.yearly = fields.repeat === "yearly";
    delete fields.repeat;
  }
  if (e.target.dataset.op === "identity")
    fields.discoverable = !formData.has("hiddenProfile");
  if (e.target.dataset.op === "circle") fields.names = formData.getAll("names");
  run(e.target.dataset.op, fields, e.submitter);
};
try {
  readLocation();
  const [settings, initial] = await Promise.all([
    fetch("/config").then((response) => response.json()),
    api("read", { people: currentTab() === "friends", directory: browsing }),
  ]);
  config = settings;
  state = initial;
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
  paint();
  await restorePosition();
} catch (err) {
  main.textContent = err.message;
}
async function restorePosition() {
  const route = params;
  if (browsing && history.state) {
    const { row, offset, top } = history.state;
    await new Promise(requestAnimationFrame);
    await document.fonts.ready;
    if (route !== params) return;
    const target = row && $(`[data-list="${CSS.escape(row)}"]`);
    if (target) window.scrollBy(0, target.getBoundingClientRect().top - offset);
    else window.scrollTo(0, top);
  }
  if (!event && location.hash === "#invitations") $("#invitations")?.focus();
}

history.scrollRestoration = "manual";
async function navigate() {
  dialog.close();
  decision.close("cancel");
  dismissNotice();
  readLocation();
  main.setAttribute("aria-busy", "true");
  main.innerHTML =
    '<div class="loading" role="status" aria-label="Loading"><i></i><i></i><i></i></div>';
  window.scrollTo(0, 0);
  for (const link of nav.querySelectorAll(".tabs a")) {
    if (new URL(link.href).searchParams.get("view") === currentTab())
      link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const route = params;
  try {
    await render();
    if (route !== params) return;
    if (
      !params.has("gift") &&
      !params.has("thread") &&
      !main.contains(document.activeElement)
    )
      main.focus({ preventScroll: true });
    await restorePosition();
    if (route === params && !browsing && history.state?.top != null)
      window.scrollTo(0, history.state.top);
  } catch (error) {
    if (route === params) main.textContent = error.message;
  } finally {
    if (route === params) main.removeAttribute("aria-busy");
  }
}
window.addEventListener("popstate", navigate);
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[href]");
  if (
    !link ||
    e.defaultPrevented ||
    e.button ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.altKey ||
    link.target ||
    link.hasAttribute("download") ||
    link.origin !== location.origin ||
    link.pathname !== "/"
  )
    return;
  e.preventDefault();
  const row = link.closest("[data-list]");
  history.replaceState(
    {
      search,
      includePast,
      top: window.scrollY,
      row: row?.dataset.list,
      offset: row?.getBoundingClientRect().top,
    },
    "",
  );
  history.pushState(null, "", link.href);
  navigate();
});
