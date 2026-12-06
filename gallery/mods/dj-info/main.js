// DJ Info: tempo, key and year at a glance.
//
// Small tags on every song of a list, and under the song playing: its
// tempo, its key in the Camelot wheel (8A, 5B…) or in classic notation,
// its year, and if you like its energy, danceability and plays. Only the
// songs on screen are read, four at a time, and what was read is kept on
// this computer, so lists open fast the next time.

const ROW = '[data-testid="tracklist-row"]';
const BYLINE = '[data-testid="now-playing-widget-v2-byline"], [data-testid="context-item-info-subtitles"]';
const TAGS = "stdj-tags";
const STORE = "spacetify:dj-info";
const KEEP = 6000;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  .${TAGS} { display: inline-flex; gap: 4px; margin-right: 6px; vertical-align: 1px; }
  .${TAGS} span { display: inline-block; padding: 0 5px; border-radius: 3px; font-size: 11px; line-height: 16px; font-weight: 700;
    font-variant-numeric: tabular-nums; background: var(--background-tinted-highlight, rgba(255,255,255,.1)); color: var(--text-base); white-space: nowrap; }
  .${TAGS} .stdj-key { color: #000; }
  .stdj-playing { display: flex; margin: 4px 0 0; }
`);

// The Camelot wheel: for each pitch (C = 0), the number in minor (A) and major (B).
const CAMELOT_MINOR = [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10];
const CAMELOT_MAJOR = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];
const NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
// Each number of the wheel has its colour, as on DJ software.
const WHEEL = ["#7ef1b8", "#9ff0a0", "#c9ec8a", "#f3e28a", "#f9c48f", "#fba6a0", "#f7a1c4", "#e0a4ea", "#c2b2f7", "#a6c3fb", "#8fd8f7", "#80ece0"];

function keyOf(features) {
  if (typeof features.key !== "number" || features.key < 0) return null;
  const minor = features.mode === 0;
  const number = (minor ? CAMELOT_MINOR : CAMELOT_MAJOR)[features.key];
  return { camelot: `${number}${minor ? "A" : "B"}`, classic: `${NOTES[features.key]}${minor ? "m" : ""}`, colour: WHEEL[number - 1] };
}

// ------------------------------------------------------------ the data

let kept = {};
try {
  kept = JSON.parse(localStorage.getItem(STORE)) || {};
} catch {
  kept = {};
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const ids = Object.keys(kept);
    if (ids.length > KEEP) for (const id of ids.slice(0, ids.length - KEEP)) delete kept[id];
    try {
      localStorage.setItem(STORE, JSON.stringify(kept));
    } catch (error) {
      spacetify.log.warn(error);
    }
  }, 2000);
}

const waiting = new Map(); // id → [resolve]
const queue = [];
let running = 0;

async function read(id) {
  const uri = `spotify:track:${id}`;
  const [features, track] = await Promise.all([
    spacetify.catalog.audioFeatures(uri).catch(() => null),
    spacetify.catalog.track(uri).catch(() => null),
  ]);
  const info = {};
  if (features) {
    if (features.tempo) info.b = Math.round(features.tempo);
    if (typeof features.key === "number") info.k = features.key;
    if (typeof features.mode === "number") info.m = features.mode;
    if (typeof features.energy === "number") info.e = Math.round(features.energy * 100);
    if (typeof features.danceability === "number") info.d = Math.round(features.danceability * 100);
  }
  if (track) {
    if (track.date) info.y = track.date.year;
    if (track.playcount !== null) info.p = track.playcount;
  }
  return info;
}

function pump() {
  while (running < 4 && queue.length) {
    const id = queue.shift();
    running++;
    read(id)
      .then((info) => {
        // Nothing read (no network): asked again next time, not kept empty.
        if (Object.keys(info).length) {
          kept[id] = info;
          save();
        }
        for (const done of waiting.get(id) || []) done(info);
      })
      .catch(() => {
        for (const done of waiting.get(id) || []) done(null);
      })
      .finally(() => {
        waiting.delete(id);
        running--;
        pump();
      });
  }
}

function infoOf(id) {
  if (kept[id]) return Promise.resolve(kept[id]);
  return new Promise((resolve) => {
    if (!waiting.has(id)) {
      waiting.set(id, []);
      queue.push(id);
    }
    waiting.get(id).push(resolve);
    pump();
  });
}

// ------------------------------------------------------------ tags

const short = (value) => new Intl.NumberFormat(document.documentElement.lang || undefined, { notation: "compact" }).format(value);

function tags(info) {
  const box = document.createElement("span");
  box.className = TAGS;
  const add = (text, title, colour) => {
    const tag = document.createElement("span");
    tag.textContent = text;
    tag.title = title;
    if (colour) {
      tag.className = "stdj-key";
      tag.style.background = colour;
    }
    box.append(tag);
  };
  const key = keyOf({ key: info.k, mode: info.m });
  const keyStyle = spacetify.settings.get("key");
  if (spacetify.settings.get("bpm") && info.b) add(`${info.b} BPM`, t("Tempo", "Tempo"));
  if (key && keyStyle !== "off") {
    const text = keyStyle === "classic" ? key.classic : keyStyle === "both" ? `${key.camelot} · ${key.classic}` : key.camelot;
    add(text, t(`Key: ${key.classic} (Camelot ${key.camelot})`, `Tonalité : ${key.classic} (Camelot ${key.camelot})`), key.colour);
  }
  if (spacetify.settings.get("year") && info.y) add(String(info.y), t("Year", "Année"));
  if (spacetify.settings.get("energy") && info.e !== undefined) add(`⚡${info.e}`, t("Energy", "Énergie"));
  if (spacetify.settings.get("dance") && info.d !== undefined) add(`💃${info.d}`, t("Danceability", "Dansant"));
  if (spacetify.settings.get("plays") && info.p !== undefined) add(`▶ ${short(info.p)}`, t("Plays", "Écoutes"));
  return box.children.length ? box : null;
}

// The song of a row: from its link on playlists, from the data Spotify drew
// the row with on albums.
function idOf(row) {
  const link = row.querySelector('a[href*="/track/"]');
  const found = link && link.getAttribute("href").match(/\/track\/([A-Za-z0-9]+)/);
  if (found) return found[1];
  const key = Object.keys(row).find((name) => name.startsWith("__reactFiber"));
  for (let fiber = key && row[key], depth = 0; fiber && depth < 12; fiber = fiber.return, depth++) {
    const props = fiber.memoizedProps;
    if (props && typeof props.uri === "string" && props.uri.startsWith("spotify:track:")) return props.uri.split(":")[2];
  }
  return null;
}

// The tags go first on the line under the title (the artists), so they are
// never cut off by long names.
function lineOf(row) {
  const cell = row.querySelector('[aria-colindex="2"]') || row.querySelectorAll('[role="gridcell"]')[1];
  if (!cell) return null;
  const artist = cell.querySelector('a[href*="/artist/"]');
  if (artist && artist.parentElement) return artist.parentElement;
  const texts = cell.querySelectorAll("div > span, div > div");
  return texts.length ? texts[texts.length - 1] : null;
}

async function paintRow(row) {
  const id = idOf(row);
  const old = row.querySelector(`.${TAGS}`);
  if (!spacetify.settings.get("lists") || !id) {
    if (old) old.remove();
    return;
  }
  if (old && old.dataset.id === id) return;
  if (old) old.remove();
  row.dataset.stdj = id;
  const info = await infoOf(id);
  if (!info || row.dataset.stdj !== id || row.querySelector(`.${TAGS}`)) return;
  const box = tags(info);
  const line = lineOf(row);
  if (!box || !line) return;
  box.dataset.id = id;
  line.prepend(box);
}

// Only rows near the screen are read.
const seen = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) if (entry.isIntersecting) paintRow(entry.target);
  },
  { rootMargin: "200px" },
);

spacetify.observe(ROW, (row) => {
  seen.observe(row);
  new MutationObserver(() => {
    if (idOf(row) !== row.dataset.stdj) paintRow(row);
  }).observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
});

async function paintPlaying() {
  const old = document.querySelector(".stdj-playing");
  if (old) old.remove();
  if (!spacetify.settings.get("playing")) return;
  const now = spacetify.player.state();
  if (!now || !now.track || now.track.type !== "track") return;
  const id = now.track.uri.split(":")[2];
  const info = await infoOf(id);
  const still = spacetify.player.state();
  if (!info || !still || !still.track || still.track.uri !== now.track.uri) return;
  const byline = document.querySelector(BYLINE);
  const box = tags(info);
  if (!byline || !box || document.querySelector(".stdj-playing")) return;
  box.classList.add("stdj-playing");
  byline.after(box);
}

function repaint() {
  for (const box of document.querySelectorAll(`.${TAGS}`)) box.remove();
  for (const row of document.querySelectorAll(ROW)) {
    delete row.dataset.stdj;
    paintRow(row);
  }
  paintPlaying();
}

spacetify.settings.onChange(repaint);
new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.observe(BYLINE, () => paintPlaying());
spacetify.player.ready().then(() => {
  paintPlaying();
  spacetify.player.onTrackChange(() => paintPlaying());
}, () => {});
