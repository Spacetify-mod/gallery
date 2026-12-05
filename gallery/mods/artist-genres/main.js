// Artist Genres: what kind of music is playing.
//
// Spotify no longer gives the genres of an artist to its app, so they come
// from MusicBrainz, the open music encyclopedia: the genres its community
// voted for, most voted first. They show next to the artist's name in the player bar;
// a click on one searches it in Spotify. Only the artist's name is sent, to
// MusicBrainz only, and each artist is asked once.

const ROW_ID = "stag-genres";
const WIDGET = '[data-testid="now-playing-widget-v2"]';
const STORE = "spacetify:artist-genres";
const MAX_SAVED = 500;
const API = "https://musicbrainz.org/ws/2/";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  #${ROW_ID} { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
  #${ROW_ID} button { padding: 1px 8px; border: 0; border-radius: 999px; font: inherit; font-size: 11px; line-height: 18px;
    background: var(--background-tinted-base, rgba(255,255,255,.1)); color: var(--text-subdued); cursor: pointer; text-transform: capitalize; }
  #${ROW_ID} button:hover { color: var(--text-base); background: var(--background-tinted-highlight, rgba(255,255,255,.18)); }
`);

// ------------------------------------------------------------ the genres

const saved = () => {
  try {
    const data = JSON.parse(localStorage.getItem(STORE) || "{}");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
};
function keep(uri, genres) {
  const all = saved();
  delete all[uri];
  all[uri] = { genres, at: Date.now() };
  const keys = Object.keys(all);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_SAVED))) delete all[old];
  localStorage.setItem(STORE, JSON.stringify(all));
}

// MusicBrainz asks for one request a second at most.
let lastAsked = 0;
// When it is busy (503), it is asked again a little later, twice at most.
async function ask(path, tries = 3) {
  const wait = Math.max(0, lastAsked + 1100 - Date.now());
  lastAsked = Date.now() + wait;
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  const response = await fetch(`${API}${path}${path.includes("?") ? "&" : "?"}fmt=json`, { headers: { Accept: "application/json" } });
  if (response.status === 503 && tries > 1) {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    return ask(path, tries - 1);
  }
  if (!response.ok) throw new Error(`MusicBrainz answered ${response.status}`);
  return response.json();
}

const sameName = (a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }) === 0;

// An artist being looked up is not asked for a second time meanwhile.
const asking = new Map();
function genresOf(artist) {
  const known = saved()[artist.uri];
  if (known && Date.now() - known.at < 30 * 86400000) return Promise.resolve(known.genres);
  if (!asking.has(artist.uri)) {
    asking.set(artist.uri, lookUp(artist).finally(() => asking.delete(artist.uri)));
  }
  return asking.get(artist.uri);
}

async function lookUp(artist) {
  const found = await ask(`artist/?query=${encodeURIComponent(`artist:"${artist.name.replace(/"/g, "")}"`)}&limit=5`);
  const match = (found.artists || []).find((candidate) => candidate.score >= 90 && sameName(candidate.name, artist.name));
  let genres = [];
  if (match) {
    const details = await ask(`artist/${match.id}?inc=genres`);
    genres = (details.genres || [])
      .sort((a, b) => (b.count || 0) - (a.count || 0))
      .map((genre) => genre.name)
      .slice(0, 8);
  }
  keep(artist.uri, genres);
  return genres;
}

// ------------------------------------------------------------ showing them

let shownFor = null;

async function show(track) {
  const row = document.getElementById(ROW_ID);
  const artist = track && track.type === "track" && track.artists[0];
  if (!artist) {
    if (row) row.remove();
    shownFor = null;
    return;
  }
  if (shownFor === artist.uri && row && row.isConnected) return;
  shownFor = artist.uri;
  const genres = await genresOf(artist).catch(() => []);
  if (shownFor !== artist.uri) return;
  const widget = document.querySelector(WIDGET);
  const byline = widget && (widget.querySelector('[data-testid="now-playing-widget-v2-byline"]') || widget.lastElementChild);
  let box = document.getElementById(ROW_ID);
  if (!genres.length || !byline) {
    if (box) box.remove();
    return;
  }
  if (!box) {
    box = document.createElement("div");
    box.id = ROW_ID;
  }
  if (box.previousElementSibling !== byline) byline.after(box);
  box.replaceChildren();
  const count = Math.max(1, Math.min(8, Math.round(Number(spacetify.settings.get("count")) || 3)));
  for (const genre of genres.slice(0, count)) {
    const chip = document.createElement("button");
    chip.textContent = genre;
    chip.title = t(`Search “${genre}” in Spotify`, `Chercher « ${genre} » dans Spotify`);
    chip.addEventListener("click", () => spacetify.navigate(`/search/${encodeURIComponent(genre)}`));
    box.append(chip);
  }
  box.setAttribute("aria-label", t("Genres", "Genres"));
}

spacetify.player.ready().then(
  () => {
    const current = () => {
      const now = spacetify.player.state();
      return now ? now.track : null;
    };
    show(current());
    spacetify.player.onTrackChange(show);
    spacetify.observe(WIDGET, () => {
      shownFor = null;
      show(current());
    });
    spacetify.settings.onChange(() => {
      shownFor = null;
      show(current());
    });
  },
  () => {},
);
