// Skip Stats: the songs you skip.
//
// When a song changes before the end, it counts as a skip; when it played
// to the end (or nearly), as a listen. A song left within its first second
// counts as nothing, since that is usually another extension or a double
// click. The counts show next to each song of a playlist or album, and a
// page lists every song, most skipped first, to tidy up your playlists.
// Everything stays on this computer.

const STORE = "spacetify:skip-stats";
const MAX_SONGS = 5000;
const ROW = '[data-testid="tracklist-row"]';
const BADGE = "stskp-badge";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M2 2.4v11.2L10.2 8zm10 .1h1.6v11H12z"/></svg>';

spacetify.addStyle(`
  .${BADGE} { margin-right: 12px; font-size: 12px; color: var(--text-subdued); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .${BADGE}.stskp-high { color: var(--text-negative, #f15e6c); }
  .stskp-page h1 { margin: 8px 0 6px; font-size: 32px; }
  .stskp-page > p { margin: 0 0 18px; color: var(--text-subdued); }
  .stskp-bar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 16px; }
  .stskp-search { width: min(360px, 100%); padding: 10px 14px; border-radius: 999px; border: 0;
    background: var(--background-elevated-base); color: var(--text-base); font: inherit; }
  .stskp-btn { padding: 8px 16px; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
  .stskp-table { width: 100%; border-collapse: collapse; }
  .stskp-table th { text-align: left; font-weight: 400; font-size: 13px; color: var(--text-subdued); padding: 6px 8px;
    border-bottom: 1px solid var(--background-tinted-base, rgba(255,255,255,.1)); cursor: pointer; }
  .stskp-table td { padding: 8px; font-size: 14px; }
  .stskp-table tr:hover td { background: var(--background-elevated-base); }
  .stskp-table td span { display: block; color: var(--text-subdued); font-size: 12px; }
  .stskp-table .stskp-n { text-align: right; font-variant-numeric: tabular-nums; width: 90px; }
  .stskp-play { border: 0; background: none; color: var(--text-base); cursor: pointer; font: inherit; text-align: left; padding: 0; }
  .stskp-play:hover { text-decoration: underline; }
  .stskp-empty { color: var(--text-subdued); }
`);

// ------------------------------------------------------------ the counts

const load = () => {
  try {
    const data = JSON.parse(localStorage.getItem(STORE) || "{}");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
};
let stats = load();
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const uris = Object.keys(stats);
    if (uris.length > MAX_SONGS) {
      uris.sort((a, b) => stats[a].last - stats[b].last);
      for (const uri of uris.slice(0, uris.length - MAX_SONGS)) delete stats[uri];
    }
    localStorage.setItem(STORE, JSON.stringify(stats));
  }, 500);
}

function count(track, kind) {
  const entry = stats[track.uri] || { name: track.name, by: track.artists.map((artist) => artist.name).join(", "), skips: 0, plays: 0, last: 0 };
  entry.name = track.name;
  entry[kind] += 1;
  entry.last = Date.now();
  stats[track.uri] = entry;
  save();
  paintAll();
}

// Where the song was when it changed: the last known position, plus the
// time it kept playing since.
let playing = null;
spacetify.player.ready().then(
  () => {
    const remember = (now) => {
      if (!now || !now.track || now.track.type !== "track") return;
      if (!playing || playing.track.uri !== now.track.uri) return;
      playing.position = now.position;
      playing.duration = now.duration || playing.duration;
      playing.isPlaying = now.isPlaying;
      playing.at = Date.now();
    };
    const start = () => {
      const now = spacetify.player.state();
      playing =
        now && now.track && now.track.type === "track"
          ? { track: now.track, position: now.position, duration: now.duration, isPlaying: now.isPlaying, at: Date.now() }
          : null;
    };
    start();
    spacetify.player.onChange(remember);
    spacetify.player.onTrackChange(() => {
      const before = playing;
      start();
      if (!before || !before.duration) return;
      const reached = before.position + (before.isPlaying ? Date.now() - before.at : 0);
      if (reached < 1000) return;
      if (reached >= before.duration * 0.9 || before.duration - reached < 8000) count(before.track, "plays");
      else count(before.track, "skips");
    });
  },
  () => {},
);

// ------------------------------------------------------------ in the lists

const label = (entry) => t(`${entry.skips} skipped · ${entry.plays} played`, `${entry.skips} passés · ${entry.plays} écoutés`);

// The song of a row: from its link on playlists; albums have no link on
// their songs, so from the data Spotify drew the row with.
function trackIdOf(row) {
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

function paint(row) {
  let badge = row.querySelector(`.${BADGE}`);
  const id = trackIdOf(row);
  const entry = id && spacetify.settings.get("rows") ? stats[`spotify:track:${id}`] : null;
  if (!entry || !entry.skips) {
    if (badge) badge.remove();
    return;
  }
  if (!badge) {
    const cells = row.querySelectorAll('[role="gridcell"]');
    const last = cells[cells.length - 1];
    if (!last) return;
    badge = document.createElement("span");
    badge.className = BADGE;
    last.prepend(badge);
  }
  const text = `↷ ${entry.skips}`;
  if (badge.textContent !== text) badge.textContent = text;
  badge.title = label(entry);
  badge.classList.toggle("stskp-high", entry.skips >= 3 && entry.skips > entry.plays);
}
const paintAll = () => document.querySelectorAll(ROW).forEach(paint);

// Spotify reuses rows as the list scrolls, so the badges are checked often.
spacetify.observe(ROW, paint);
setInterval(paintAll, 1500);
spacetify.settings.onChange(paintAll);

// ------------------------------------------------------------ the page

const page = spacetify.ui.page({
  render(container) {
    stats = load();
    const box = document.createElement("div");
    box.className = "stskp-page";
    const title = document.createElement("h1");
    title.textContent = t("Skip Stats", "Titres passés");
    const intro = document.createElement("p");
    const bar = document.createElement("div");
    bar.className = "stskp-bar";
    const search = document.createElement("input");
    search.className = "stskp-search";
    search.placeholder = t("Search a song or an artist", "Chercher un titre ou un artiste");
    const reset = document.createElement("button");
    reset.className = "stskp-btn";
    reset.textContent = t("Start again from zero", "Tout remettre à zéro");
    bar.append(search, reset);
    const table = document.createElement("table");
    table.className = "stskp-table";
    box.append(title, intro, bar, table);
    container.append(box);

    let order = "skips";
    const draw = () => {
      const words = search.value.trim().toLowerCase();
      const all = Object.entries(stats);
      intro.textContent = t(
        `${all.length} songs counted, ${all.reduce((sum, [, entry]) => sum + entry.skips, 0)} skips.`,
        `${all.length} titres comptés, ${all.reduce((sum, [, entry]) => sum + entry.skips, 0)} passés.`,
      );
      const shown = all
        .filter(([, entry]) => !words || `${entry.name} ${entry.by}`.toLowerCase().includes(words))
        .sort(([, a], [, b]) =>
          order === "rate"
            ? b.skips / (b.skips + b.plays) - a.skips / (a.skips + a.plays) || b.skips - a.skips
            : b[order] - a[order],
        )
        .slice(0, 300);
      table.replaceChildren();
      const head = table.insertRow();
      for (const [key, text] of [
        ["", t("Song", "Titre")],
        ["skips", t("Skipped", "Passé")],
        ["plays", t("Played", "Écouté")],
        ["rate", t("Skip rate", "Taux")],
      ]) {
        const cell = document.createElement("th");
        cell.textContent = text + (key === order ? " ↓" : "");
        if (key) {
          cell.className = "stskp-n";
          cell.addEventListener("click", () => {
            order = key;
            draw();
          });
        }
        head.append(cell);
      }
      if (!shown.length) {
        const cell = table.insertRow().insertCell();
        cell.colSpan = 4;
        cell.className = "stskp-empty";
        cell.textContent = t("Nothing yet: listen to some music.", "Rien pour l'instant : écoute de la musique.");
        return;
      }
      for (const [uri, entry] of shown) {
        const row = table.insertRow();
        const song = row.insertCell();
        const play = document.createElement("button");
        play.className = "stskp-play";
        play.textContent = entry.name;
        play.addEventListener("click", () => spacetify.player.playTracks([uri]));
        const by = document.createElement("span");
        by.textContent = entry.by;
        song.append(play, by);
        for (const value of [entry.skips, entry.plays, `${Math.round((entry.skips / Math.max(1, entry.skips + entry.plays)) * 100)} %`]) {
          const cell = row.insertCell();
          cell.className = "stskp-n";
          cell.textContent = value;
        }
      }
    };
    search.addEventListener("input", draw);
    reset.addEventListener("click", () => {
      if (reset.dataset.sure !== "yes") {
        reset.dataset.sure = "yes";
        reset.textContent = t("Click again to erase everything", "Clique encore pour tout effacer");
        return;
      }
      stats = {};
      localStorage.removeItem(STORE);
      reset.dataset.sure = "";
      reset.textContent = t("Start again from zero", "Tout remettre à zéro");
      draw();
      paintAll();
    });
    draw();
  },
});

let button = null;
function build() {
  if (button) button.remove();
  button = spacetify.ui.topbarButton({ label: t("Skip Stats", "Titres passés"), icon: ICON, onClick: () => page.open() });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
