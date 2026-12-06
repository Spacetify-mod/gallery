// Quick Queue: the queue, one click away on every song.
//
// Pointing at a song shows a queue button. Click: added to the queue (it
// turns green); click again: taken out. Shift-click or right-click: plays
// next, before what was already queued. When the song is part of a
// selection, the whole selection goes.

const ROW = '[data-testid="tracklist-row"]';
const BUTTON = "stqq-button";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ADD =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M16 15H2v-1.5h14zm0-4.5H2V9h14zM7.97 4.5A5.5 5.5 0 0 1 7.19 6h6.31a2.5 2.5 0 0 0 0-5H7.97c.16.47.25.98.28 1.5h5.25a1 1 0 1 1 0 2zM2 2V0h1.5v2h2v1.5h-2v2H2v-2H0V2z"/></svg>';
const QUEUED =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M16 15H2v-1.5h14zm0-4.5H2V9h14zM13.5 1a2.5 2.5 0 0 1 0 5H8.4l.9-1.5h4.2a1 1 0 1 0 0-2H9.6L8.7 1zM6.03.47l1.06 1.06L3 5.62.47 3.1l1.06-1.06L3 3.5z"/></svg>';

spacetify.addStyle(`
  .${BUTTON} { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; flex-shrink: 0;
    margin: 0 4px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--text-subdued);
    cursor: pointer; opacity: 0; transition: opacity .1s, transform .1s, color .1s; }
  ${ROW}:hover .${BUTTON}, ${ROW}:focus-within .${BUTTON}, ${ROW}[aria-selected="true"] .${BUTTON}, .${BUTTON}[aria-pressed="true"] { opacity: 1; }
  .${BUTTON}:hover { color: var(--text-base); transform: scale(1.06); }
  .${BUTTON}[aria-pressed="true"] { color: var(--text-bright-accent, #1ed760); }
  .${BUTTON} svg { width: 16px; height: 16px; }
  .stqq-left { margin: 0 4px 0 -4px; }
  #stqq-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("stqq-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stqq-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 2500);
}

// The song of a row: from its link on playlists; albums have no link on
// their songs, so from the data Spotify drew the row with.
function uriOf(row) {
  const link = row.querySelector('a[href*="/track/"], a[href*="/episode/"]');
  const found = link && link.getAttribute("href").match(/\/(track|episode)\/([A-Za-z0-9]+)/);
  if (found) return `spotify:${found[1]}:${found[2]}`;
  const key = Object.keys(row).find((name) => name.startsWith("__reactFiber"));
  for (let fiber = key && row[key], depth = 0; fiber && depth < 12; fiber = fiber.return, depth++) {
    const props = fiber.memoizedProps;
    if (props && typeof props.uri === "string" && /^spotify:(track|episode):/.test(props.uri)) return props.uri;
  }
  return null;
}

// What is in the queue now, kept up to date.
let queued = new Set();
async function readQueue() {
  try {
    const queue = await spacetify.player.queue();
    queued = new Set(queue.queued.map((track) => track.uri));
  } catch {
    queued = new Set();
  }
  paint();
}

function paint() {
  for (const button of document.querySelectorAll(`.${BUTTON}`)) {
    const on = queued.has(button.dataset.uri);
    button.setAttribute("aria-pressed", String(on));
    button.innerHTML = on ? QUEUED : ADD;
    button.title = on ? t("Remove from queue", "Retirer de la file d'attente") : t("Add to queue · Shift: play next", "Ajouter à la file d'attente · Maj : lire ensuite");
    button.setAttribute("aria-label", button.title);
  }
}

// The selection, when the row is part of it; otherwise the row alone.
function urisFor(row, uri) {
  if (row.getAttribute("aria-selected") !== "true") return [uri];
  const selected = [...document.querySelectorAll(`${ROW}[aria-selected="true"]`)].map(uriOf).filter(Boolean);
  return selected.length ? [...new Set(selected)] : [uri];
}

async function act(event, row, uri) {
  event.preventDefault();
  event.stopPropagation();
  const uris = urisFor(row, uri);
  const next = event.type === "contextmenu" || event.shiftKey;
  try {
    if (queued.has(uri) && !next) {
      await spacetify.player.removeFromQueue(uris);
      toast(uris.length > 1 ? t(`${uris.length} songs taken out of the queue`, `${uris.length} titres retirés de la file d'attente`) : t("Taken out of the queue", "Retiré de la file d'attente"));
    } else if (next) {
      await spacetify.player.playNext(uris);
      toast(uris.length > 1 ? t(`${uris.length} songs play next`, `${uris.length} titres seront lus ensuite`) : t("Plays next", "Sera lu ensuite"));
    } else {
      // Spotify says it itself ("Added to queue").
      await spacetify.player.addToQueue(uris);
    }
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("Spotify did not take it: try again in a moment.", "Spotify ne l'a pas pris : réessaie dans un instant."));
  }
  setTimeout(readQueue, 400);
}

function place(row) {
  const old = row.querySelector(`.${BUTTON}`);
  const uri = uriOf(row);
  if (!uri) {
    if (old) old.remove();
    return;
  }
  const cells = row.querySelectorAll('[role="gridcell"]');
  if (!cells.length) return;
  const left = spacetify.settings.get("side") === "left";
  const cell = left ? cells[0] : cells[cells.length - 1];
  if (old && old.dataset.uri === uri && cell.contains(old)) return;
  if (old) old.remove();
  const button = document.createElement("button");
  button.type = "button";
  button.className = `${BUTTON}${left ? " stqq-left" : ""}`;
  button.dataset.uri = uri;
  button.addEventListener("click", (event) => act(event, row, button.dataset.uri));
  button.addEventListener("contextmenu", (event) => act(event, row, button.dataset.uri));
  button.addEventListener("dblclick", (event) => event.stopPropagation());
  const holder = left ? cell : cell.firstElementChild && cell.firstElementChild.tagName === "DIV" ? cell.firstElementChild : cell;
  holder.prepend(button);
  paint();
}

// Spotify reuses rows when scrolling: a row may change song, so it is checked again.
spacetify.observe(ROW, (row) => {
  place(row);
  new MutationObserver(() => place(row)).observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
});

spacetify.settings.onChange(() => {
  for (const button of document.querySelectorAll(`.${BUTTON}`)) button.remove();
  for (const row of document.querySelectorAll(ROW)) place(row);
});

spacetify.player.ready().then(
  () => {
    readQueue();
    spacetify.player.onTrackChange(() => setTimeout(readQueue, 300));
    setInterval(() => {
      if (!document.hidden && document.querySelector(`.${BUTTON}`)) readQueue();
    }, 5000);
  },
  () => {},
);
new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
