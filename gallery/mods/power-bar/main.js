// Quick Search: Spotify at your fingertips.
//
// The shortcut (Ctrl+Space by default) opens a bar over everything. Type:
// your own playlists come first, then Spotify's songs, artists, albums and
// playlists. Arrows move, Tab jumps to the next kind, Enter opens, Ctrl+Enter
// plays, Shift+Enter adds to the queue, Alt+Enter plays next. A Spotify link
// or URI pasted in it opens directly.

const ROOT = "stpb";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  #${ROOT} { position: fixed; inset: 0; z-index: 2147483200; display: flex; justify-content: center; align-items: flex-start;
    padding-top: 12vh; background: rgba(0,0,0,.45); -webkit-app-region: no-drag; }
  #${ROOT} .stpb-box { width: min(680px, calc(100vw - 48px)); max-height: 70vh; display: flex; flex-direction: column; overflow: hidden;
    border-radius: 12px; background: var(--background-elevated-base, #282828); box-shadow: 0 24px 64px rgba(0,0,0,.6); color: var(--text-base); }
  #${ROOT} .stpb-field { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid rgba(255,255,255,.08); }
  #${ROOT} .stpb-field svg { width: 22px; height: 22px; fill: var(--text-subdued); flex-shrink: 0; }
  #${ROOT} input { flex: 1; border: 0; outline: 0; background: transparent; color: var(--text-base); font: inherit; font-size: 20px; }
  #${ROOT} .stpb-list { overflow: auto; padding: 6px; }
  #${ROOT} .stpb-group { padding: 10px 12px 4px; font-size: 12px; font-weight: 700; color: var(--text-subdued); text-transform: uppercase; letter-spacing: .06em; }
  #${ROOT} .stpb-item { display: flex; align-items: center; gap: 12px; padding: 6px 10px; border-radius: 6px; cursor: pointer; }
  #${ROOT} .stpb-item[aria-selected="true"] { background: var(--background-tinted-highlight, rgba(255,255,255,.12)); }
  #${ROOT} .stpb-item img, #${ROOT} .stpb-item .stpb-none { width: 40px; height: 40px; border-radius: 4px; object-fit: cover; flex-shrink: 0; background: var(--background-tinted-base, #333); }
  #${ROOT} .stpb-item[data-type="artist"] img { border-radius: 50%; }
  #${ROOT} .stpb-text { min-width: 0; }
  #${ROOT} .stpb-text b { display: block; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #${ROOT} .stpb-text span { display: block; font-size: 13px; color: var(--text-subdued); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #${ROOT} .stpb-help { padding: 8px 18px; font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text-subdued); border-top: 1px solid rgba(255,255,255,.08); }
  #${ROOT} .stpb-help kbd { font: inherit; padding: 1px 5px; border-radius: 3px; background: rgba(255,255,255,.1); color: var(--text-base); }
  #${ROOT} .stpb-empty { padding: 18px; color: var(--text-subdued); text-align: center; }
`);

const SEARCH_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.53 3.5a7.03 7.03 0 1 0 4.37 12.54l4.3 4.3 1.06-1.06-4.3-4.3A7.03 7.03 0 0 0 10.53 3.5zM5 10.53a5.53 5.53 0 1 1 11.06 0 5.53 5.53 0 0 1-11.06 0z"/></svg>';

const KIND_NAMES = () => ({
  mine: t("Your playlists", "Tes playlists"),
  tracks: t("Songs", "Titres"),
  artists: t("Artists", "Artistes"),
  albums: t("Albums", "Albums"),
  playlists: t("Playlists", "Playlists"),
  link: t("Link", "Lien"),
});

const count = () => Math.max(1, Math.min(8, Math.round(Number(spacetify.settings.get("count")) || 3)));
const fold = (text) => String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// A Spotify link or URI typed or pasted.
function linkUri(text) {
  const uri = text.trim().match(/^spotify:(track|album|artist|playlist|show|episode):[A-Za-z0-9]{22}$/);
  if (uri) return uri[0];
  const url = text.trim().match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|artist|playlist|show|episode)\/([A-Za-z0-9]{22})/);
  return url ? `spotify:${url[1]}:${url[2]}` : null;
}

let myPlaylists = null;
async function readMine() {
  try {
    myPlaylists = await spacetify.library.playlists();
  } catch {
    myPlaylists = [];
  }
}

let root = null;
let results = []; // { kind, item }
let selected = 0;
let searchId = 0;

function close() {
  if (root) root.remove();
  root = null;
}

function draw(list, groups) {
  list.replaceChildren();
  const names = KIND_NAMES();
  results = [];
  for (const [kind, items] of groups) {
    if (!items.length) continue;
    const head = document.createElement("div");
    head.className = "stpb-group";
    head.textContent = names[kind];
    list.append(head);
    for (const item of items) {
      const index = results.length;
      results.push({ kind, item });
      const row = document.createElement("div");
      row.className = "stpb-item";
      row.dataset.type = item.type;
      row.setAttribute("role", "option");
      if (item.image) {
        const image = document.createElement("img");
        image.src = item.image;
        image.alt = "";
        image.loading = "lazy";
        row.append(image);
      } else {
        const none = document.createElement("div");
        none.className = "stpb-none";
        row.append(none);
      }
      const text = document.createElement("div");
      text.className = "stpb-text";
      const name = document.createElement("b");
      name.textContent = item.name;
      const sub = document.createElement("span");
      sub.textContent = item.subtitle || "";
      text.append(name, sub);
      row.append(text);
      row.addEventListener("mousemove", () => select(index));
      row.addEventListener("click", (event) => act(index, event));
      list.append(row);
    }
  }
  if (!results.length) {
    const empty = document.createElement("div");
    empty.className = "stpb-empty";
    empty.textContent = t("Nothing found", "Rien trouvé");
    list.append(empty);
  }
  select(0);
}

function select(index) {
  if (!root || !results.length) return;
  selected = (index + results.length) % results.length;
  root.querySelectorAll(".stpb-item").forEach((row, i) => {
    row.setAttribute("aria-selected", String(i === selected));
    if (i === selected) row.scrollIntoView({ block: "nearest" });
  });
}

// Tab: the first result of the next kind.
function jump(back) {
  if (!results.length) return;
  const kind = results[selected].kind;
  const order = [...new Set(results.map((result) => result.kind))];
  const next = order[(order.indexOf(kind) + (back ? -1 : 1) + order.length) % order.length];
  select(results.findIndex((result) => result.kind === next));
}

const subtitle = (item) => {
  const kinds = { track: t("Song", "Titre"), album: t("Album", "Album"), artist: t("Artist", "Artiste"), playlist: t("Playlist", "Playlist") };
  const who = item.type === "playlist" ? item.owner : item.artists.map((artist) => artist.name).join(", ");
  return [kinds[item.type], who].filter(Boolean).join(" · ");
};

async function search(text, list) {
  const id = ++searchId;
  const groups = [];
  const link = linkUri(text);
  if (link) groups.push(["link", [{ uri: link, type: link.split(":")[1], name: link, subtitle: t("Open it", "L'ouvrir"), image: null }]]);
  if (myPlaylists) {
    const wanted = fold(text);
    groups.push([
      "mine",
      myPlaylists
        .filter((playlist) => fold(playlist.name).includes(wanted))
        .slice(0, count())
        .map((playlist) => ({ uri: playlist.uri, type: "playlist", name: playlist.name, subtitle: t(`${playlist.totalLength} songs`, `${playlist.totalLength} titres`), image: playlist.image })),
    ]);
  }
  draw(list, groups);
  if (link) return;
  try {
    const found = await spacetify.catalog.search(text, { limit: count() });
    if (id !== searchId || !root) return;
    for (const kind of ["tracks", "artists", "albums", "playlists"]) {
      groups.push([kind, found[kind].map((item) => ({ ...item, subtitle: subtitle(item) }))]);
    }
    const keep = results[selected] && results[selected].item.uri;
    draw(list, groups);
    const again = results.findIndex((result) => result.item.uri === keep);
    if (again > 0) select(again);
  } catch (error) {
    spacetify.log.warn(error);
  }
}

async function tracksOf(item) {
  if (item.type === "track") return [item.uri];
  if (item.type === "album" || item.type === "playlist") return (await spacetify.library.tracks(item.uri)).map((track) => track.uri);
  return [];
}

async function act(index, event) {
  const result = results[index];
  if (!result) return;
  const { item } = result;
  close();
  try {
    if (event.ctrlKey || event.metaKey) await spacetify.player.playUri(item.uri);
    else if (event.shiftKey || event.altKey) {
      const uris = await tracksOf(item);
      if (!uris.length) spacetify.navigate(item.uri);
      else if (event.altKey) await spacetify.player.playNext(uris.slice(0, 500));
      else await spacetify.player.addToQueue(uris.slice(0, 500));
    } else spacetify.navigate(item.uri);
  } catch (error) {
    spacetify.log.warn(error);
  }
}

function open() {
  if (root) {
    root.querySelector("input").select();
    return;
  }
  readMine();
  root = document.createElement("div");
  root.id = ROOT;
  const box = document.createElement("div");
  box.className = "stpb-box";
  box.setAttribute("role", "dialog");
  const field = document.createElement("div");
  field.className = "stpb-field";
  field.innerHTML = SEARCH_ICON;
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = t("Search songs, artists, albums, playlists…", "Chercher des titres, artistes, albums, playlists…");
  input.setAttribute("aria-label", input.placeholder);
  field.append(input);
  const list = document.createElement("div");
  list.className = "stpb-list";
  list.setAttribute("role", "listbox");
  const help = document.createElement("div");
  help.className = "stpb-help";
  help.innerHTML = t(
    "<kbd>Enter</kbd> open · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> play · <kbd>Shift</kbd>+<kbd>Enter</kbd> queue · <kbd>Alt</kbd>+<kbd>Enter</kbd> play next · <kbd>Tab</kbd> next kind",
    "<kbd>Entrée</kbd> ouvrir · <kbd>Ctrl</kbd>+<kbd>Entrée</kbd> lire · <kbd>Maj</kbd>+<kbd>Entrée</kbd> file d'attente · <kbd>Alt</kbd>+<kbd>Entrée</kbd> lire ensuite · <kbd>Tab</kbd> type suivant",
  );
  box.append(field, list, help);
  root.append(box);
  root.addEventListener("mousedown", (event) => {
    if (event.target === root) close();
  });
  let timer = null;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    const text = input.value.trim();
    if (!text) {
      searchId++;
      list.replaceChildren();
      results = [];
      return;
    }
    timer = setTimeout(() => search(text, list), 180);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
    else if (event.key === "ArrowDown") select(selected + 1);
    else if (event.key === "ArrowUp") select(selected - 1);
    else if (event.key === "Tab") jump(event.shiftKey);
    else if (event.key === "Enter") act(selected, event);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  document.body.append(root);
  input.focus();
}

let stop = null;
function bind() {
  if (stop) stop();
  stop = spacetify.keyboard.add(String(spacetify.settings.get("shortcut") || "ctrl+space"), open, { inInputs: true });
}
bind();
spacetify.settings.onChange(bind);
