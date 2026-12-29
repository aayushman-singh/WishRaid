import { giftName } from "./products.js";

export function mountChat({ state, api, esc, previous, requested, notice }) {
  const root = document.createElement("aside");
  root.className = "chat";
  root.setAttribute("aria-label", "Group chat");
  root.innerHTML = `<button class="chat-toggle" aria-expanded="true" aria-controls="conversation">Group chat <span aria-hidden="true">−</span></button>
 <div id="conversation"><div class="rooms" aria-label="Conversations"></div>
 <strong class="room-title"></strong><small class="audience"></small>
 <div role="log" aria-label="Chat messages" tabindex="0"></div>
 <form><input title="Each chat keeps up to 500 messages for 90 days." aria-label="Message" maxlength="500" placeholder="Write a message" autocomplete="off" required><button>Send</button></form></div>`;
  document.body.append(root);
  const find = (s) => root.querySelector(s);
  const toggle = find(".chat-toggle"),
    panel = find("#conversation"),
    tabs = find(".rooms"),
    log = find('[role="log"]'),
    form = find("form"),
    input = find("input");
  const drafts = previous?.drafts ?? new Map(),
    seen = previous?.seen ?? new Map();
  let rooms = new Map(),
    selected = previous ? previous.selected : requested || "main",
    rendered,
    version = state.chatVersion,
    timer,
    sending = false,
    pendingDraftRoom,
    busy = false,
    stopped = false;
  function expand(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.querySelector("span").textContent = open ? "−" : "+";
    if (open && rooms.has(selected)) {
      markRead(selected, rooms.get(selected));
      draw(true);
    }
    drawTabs();
  }
  function select(id) {
    if (stopped) {
      notice("Refresh the event to reopen chat.");
      return;
    }
    if (!rooms.has(id)) {
      notice("This gift conversation is unavailable.");
      return;
    }
    if (rooms.has(selected)) drafts.set(selected, input.value);
    selected = id;
    const url = new URL(location.href);
    url.searchParams.set("thread", id);
    history.replaceState(history.state, "", url);
    input.setCustomValidity("");
    input.value = drafts.get(id) ?? "";
    expand(true);
    focusRoom();
    if (pendingDraftRoom === id) input.select();
  }
  function focusRoom() {
    tabs
      .querySelector('[aria-pressed="true"]')
      .scrollIntoView({ block: "nearest", inline: "nearest" });
    input.focus({ preventScroll: true });
  }
  function markRead(id, room) {
    seen.set(id, room.messages.at(-1)?.created ?? 0);
  }
  function drawTabs() {
    let unread = 0;
    const buttons = Array.from(rooms, ([id, room]) => {
      let count = 0;
      for (let i = room.messages.length - 1; i >= 0; i--) {
        const message = room.messages[i];
        if (!message.created || message.created <= seen.get(id)) break;
        if (message.name !== state.me) count++;
      }
      unread += count;
      return `<button type="button" data-room="${id}" aria-pressed="${id === selected}" title="${esc(room.title)}">${esc(giftName(room.title))}${count ? " · " + count : ""}</button>`;
    }).join("");
    if (rendered !== buttons) {
      tabs.innerHTML = buttons;
      rendered = buttons;
    }
    toggle.firstChild.textContent =
      "Group chat " + (unread ? "(" + unread + ") " : "");
  }
  let followLatest = previous?.followLatest ?? true;
  log.onscroll = () => {
    if (panel.hidden || !rooms.has(selected)) return;
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 32;
    if (atEnd && !followLatest) {
      markRead(selected, rooms.get(selected));
      drawTabs();
    }
    followLatest = atEnd;
  };
  const resize = new ResizeObserver(() => {
    if (followLatest) log.scrollTop = log.scrollHeight;
  });
  resize.observe(log);
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
  function bubble(m) {
    return `<div class="bubble ${m.name === state.me ? "mine" : ""}"><b>${m.name === state.me ? "You" : "@" + esc(m.username)}</b> ${m.created ? `<time title="${new Date(m.created).toLocaleString()}">${time.format(m.created)}</time>` : ""}<div>${esc(m.text)}</div></div>`;
  }
  function append(id, message) {
    const room = rooms.get(id);
    room.messages.push(message);
    if (id !== selected) return;
    if (room.messages.length === 1) log.replaceChildren();
    updateLog(0, [message]);
  }
  function draw(force) {
    const room = rooms.get(selected);
    input.disabled = false;
    form.querySelector("button").disabled = sending;
    find(".room-title").textContent = giftName(room.title);
    find(".audience").textContent =
      selected === "main"
        ? "Event guests only · Host excluded"
        : "Only people who pledged for this gift";
    if (force) followLatest = true;
    log.innerHTML =
      room.messages.map(bubble).join("") ||
      "<p>No messages since you joined. Start the conversation.</p>";
    if (followLatest) log.scrollTop = log.scrollHeight;
  }
  function updateLog(removed, added) {
    if (!removed && !added.length) return;
    if (removed) {
      const top = log.scrollTop;
      const height = log.scrollHeight;
      for (let i = 0; i < removed; i++) log.firstElementChild.remove();
      if (!followLatest) log.scrollTop = top - (height - log.scrollHeight);
    }
    if (added.length)
      log.insertAdjacentHTML("beforeend", added.map(bubble).join(""));
    if (followLatest) log.scrollTop = log.scrollHeight;
  }
  function update(main, threads, retained = {}) {
    const oldRooms = rooms;
    const previous = rooms.get(selected);
    rooms = new Map([
      ["main", { title: "Main", messages: main }],
      ...threads.map((t) => [t.id, t]),
    ]);
    for (const [id, room] of rooms) {
      const keep = retained[id];
      if (keep) {
        const old = oldRooms.get(id).messages;
        if (id === selected && !panel.hidden)
          updateLog(old.length - keep, room.messages);
        room.messages = old.slice(-keep).concat(room.messages);
      }
      if (
        !seen.has(id) ||
        (!document.hidden && !panel.hidden && id === selected && followLatest)
      )
        markRead(id, room);
    }
    const current = rooms.get(selected);
    if (!current) {
      drafts.delete(selected);
      selected = null;
      input.value = "";
      input.disabled = true;
      form.querySelector("button").disabled = true;
      find(".room-title").textContent = "Gift chat unavailable";
      find(".audience").textContent =
        "Gift chat unavailable. Select a conversation.";
      log.replaceChildren();
      drawTabs();
      return;
    }
    if (retained[selected]) {
      find(".room-title").textContent = giftName(current.title);
    } else if (
      !previous ||
      previous.messages.length !== current.messages.length ||
      previous.messages.at(-1)?.created !== current.messages.at(-1)?.created ||
      previous.title !== current.title
    )
      draw(!previous && followLatest);
    drawTabs();
  }
  function visibilityChanged() {
    clearTimeout(timer);
    if (document.hidden || stopped) return;
    if (!panel.hidden && followLatest && rooms.has(selected)) {
      markRead(selected, rooms.get(selected));
      drawTabs();
    }
    refresh();
  }
  function schedule() {
    clearTimeout(timer);
    if (!stopped && !document.hidden) timer = setTimeout(refresh, 4000);
  }
  function lastMessageTimes() {
    return Object.fromEntries(
      Array.from(rooms, ([id, room]) => [id, room.messages.at(-1)?.created]),
    );
  }
  async function refresh() {
    if (stopped || busy) return;
    if (document.hidden || sending) {
      schedule();
      return;
    }
    busy = true;
    try {
      const before = version;
      const data = await api("conversation", {
        version,
        after: lastMessageTimes(),
      });
      if (!stopped && !sending && before === version && !data.unchanged) {
        version = data.version;
        update(data.main, data.threads, data.retained);
      }
    } catch (error) {
      if (!stopped) {
        stopped = true;
        const reason =
          error instanceof SyntaxError
            ? "The server returned an invalid chat update."
            : error.message;
        root.textContent = reason + " Refresh the event to reopen chat.";
        console.error("Chat update failed", { selected, sending }, error);
      }
    } finally {
      busy = false;
      schedule();
    }
  }
  input.oninput = () => {
    input.setCustomValidity("");
    if (selected === pendingDraftRoom) pendingDraftRoom = undefined;
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const message = input.value.trim(),
      room = selected;
    if (!message) {
      input.setCustomValidity("Enter a message. Spaces alone are not valid.");
      input.reportValidity();
      return;
    }
    if (form.querySelector("button").disabled) return;
    const send = form.querySelector("button");
    sending = true;
    pendingDraftRoom = room;
    input.focus({ preventScroll: true });
    input.select();
    send.disabled = true;
    send.textContent = "Sending…";
    try {
      const data = await api(room === "main" ? "eventChat" : "chat", {
        gift: room === "main" ? undefined : room,
        message,
        includeConversation: true,
        after: lastMessageTimes(),
        version,
      });
      if (stopped) return;
      if (pendingDraftRoom === room) {
        if (selected === room) input.value = "";
        drafts.delete(room);
      }
      version = data.version;
      if (data.appended) append(room, data.appended);
      else update(data.main, data.threads, data.retained);
      schedule();
    } catch (error) {
      if (!stopped) {
        console.error("Chat delivery failed", { room, selected }, error);
        notice(
          error instanceof SyntaxError
            ? "Could not confirm delivery. Check the chat before you send again."
            : error.message,
          "error",
        );
      }
    } finally {
      pendingDraftRoom = undefined;
      sending = false;
      send.disabled = !rooms.has(selected);
      send.textContent = "Send";
    }
  };
  toggle.onclick = () => expand(panel.hidden);
  tabs.onclick = (e) => {
    if (e.target.dataset.room) select(e.target.dataset.room);
  };
  root.onkeydown = (e) => {
    if (e.key === "Escape") {
      expand(false);
      toggle.focus();
    }
  };
  if (previous) panel.hidden = !previous.open;
  update(
    state.chat,
    state.gifts.filter((g) => g.team),
  );
  if (previous) {
    input.value = drafts.get(selected) ?? "";
    if (!previous.open) expand(false);
    else if (!followLatest) log.scrollTop = previous.top;
    if (previous.typing && selected) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(...previous.typing);
    }
  } else if (requested && selected) focusRoom();
  else if (!requested && matchMedia("(max-width: 720px)").matches)
    expand(false);
  document.addEventListener("visibilitychange", visibilityChanged);
  schedule();
  return {
    select,
    snapshot() {
      if (stopped) return;
      drafts.set(selected, input.value);
      return {
        selected,
        drafts,
        seen,
        open: !panel.hidden,
        top: log.scrollTop,
        typing:
          document.activeElement === input
            ? [input.selectionStart, input.selectionEnd]
            : null,
        followLatest,
      };
    },
    destroy() {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibilityChanged);
      resize.disconnect();
      root.remove();
    },
  };
}
