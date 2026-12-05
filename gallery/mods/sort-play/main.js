// Sort Play: a playlist in another order.
//
// Right-click a playlist, an album or Liked Songs, pick an order, and play
// it that way or save it as a new playlist. Plays and release dates come
// from the albums of the songs (one request per album, not per song); the
// tempo, energy and mood from Spotify's analysis of each song, read six at
// a time. Everything read is kept in memory, so sorting again is instant.

const LIKED = "spotify:collection";
const MAX_SONGS = 3000;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M4 1.5 7.5 5H5v9.5H3.5V5H.9zm8 13L8.5 11H11V1.5h1.5V11h2.6z"/></svg>';

const ORDERS = [
  { id: "plays", en: "Most played", fr: "Les plus écoutés", kind: "album", value: (song) => song.plays, down: true },
  { id: "rare", en: "Least played", fr: "Les moins écoutés", kind: "album", value: (song) => song.plays, down: false },
  { id: "newest", en: "Newest first", fr: "Les plus récents", kind: "album", value: (song) => song.date, down: true },
  { id: "oldest", en: "Oldest first", fr: "Les plus anciens", kind: "album", value: (song) => song.date, down: false },
  { id: "tempo", en: "Fastest first (tempo)", fr: "Les plus rapides (tempo)", kind: "features", value: (song) => song.features.tempo, down: true },
  { id: "calm", en: "Slowest first (tempo)", fr: "Les plus lents (tempo)", kind: "features", value: (song) => song.features.tempo, down: false },
  { id: "energy", en: "Most energetic", fr: "Les plus énergiques", kind: "features", value: (song) => song.features.energy, down: true },
  { id: "dance", en: "Most danceable", fr: "Les plus dansants", kind: "features", value: (song) => song.features.danceability, down: true },
  { id: "happy", en: "Happiest first", fr: "Les plus joyeux", kind: "features", value: (song) => song.features.valence, down: true },
  { id: "sad", en: "Saddest first", fr: "Les plus tristes", kind: "features", value: (song) => song.features.valence, down: false },
  { id: "acoustic", en: "Most acoustic", fr: "Les plus acoustiques", kind: "features", value: (song) => song.features.acousticness, down: true },
  { id: "loud", en: "Loudest first", fr: "Les plus forts", kind: "features", value: (song) => song.features.loudness, down: true },
  { id: "long", en: "Longest first", fr: "Les plus longs", kind: "none", value: (song) => song.duration, down: true },
  { id: "short", en: "Shortest first", fr: "Les plus courts", kind: "none", value: (song) => song.duration, down: false },
  { id: "artist", en: "By artist, A to Z", fr: "Par artiste, de A à Z", kind: "none", value: (song) => song.artist, down: false },
  { id: "title", en: "By title, A to Z", fr: "Par titre, de A à Z", kind: "none", value: (song) => song.name, down: false },
  { id: "reverse", en: "Reversed", fr: "À l'envers", kind: "none", value: (song) => song.index, down: true },
];

spacetify.addStyle(`
  .stsort { display: flex; flex-direction: column; gap: 14px; white-space: normal; }
  .stsort-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .stsort-choice { padding: 10px 12px; border: 0; border-radius: 6px; font: inherit; font-size: 14px; text-align: left; cursor: pointer;
    background: var(--background-tinted-base, rgba(255,255,255,.08)); color: var(--text-base); }
  .stsort-choice:hover { background: var(--background-tinted-highlight, rgba(255,255,255,.14)); }
  .stsort-choice[aria-pressed="true"] { background: var(--text-base); color: var(--background-base); font-weight: 700; }
  .stsort-actions { display: flex; gap: 8px; justify-content: flex-end; align-items: center; }
  .stsort-actions small { flex: 1; color: var(--text-subdued); }
  .stsort-btn { padding: 8px 16px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
  .stsort-btn.stsort-quiet { background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
  .stsort-btn:disabled { opacity: .5; cursor: default; }
`);

// ------------------------------------------------------------ reading

const albums = new Map();
const features = new Map();

async function eachAtOnce(items, size, work, onStep) {
  const queue = items.slice();
  let done = 0;
  const worker = async () => {
    while (queue.length) {
      await work(queue.shift()).catch(() => {});
      onStep(++done, items.length);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
}

async function songsOf(uri, kind, onStep) {
  const tracks = (await spacetify.library.tracks(uri)).filter((track) => track.type === "track" && !track.isLocal).slice(0, MAX_SONGS);
  const songs = tracks.map((track, index) => ({
    uri: track.uri,
    name: track.name.toLowerCase(),
    artist: (track.artists[0] ? track.artists[0].name : "").toLowerCase(),
    duration: track.duration,
    album: track.album && track.album.uri,
    index,
    plays: 0,
    date: "",
    features: {},
  }));
  if (kind === "album") {
    const wanted = [...new Set(songs.map((song) => song.album).filter((album) => album && !albums.has(album)))];
    await eachAtOnce(
      wanted,
      4,
      async (album) => {
        const read = await spacetify.catalog.album(album);
        albums.set(album, read);
      },
      (done, total) => onStep(t(`Reading albums… ${done} / ${total}`, `Lecture des albums… ${done} / ${total}`)),
    );
    for (const song of songs) {
      const album = albums.get(song.album);
      if (!album) continue;
      song.date = album.date ? album.date.iso : "";
      const same = album.tracks.find((track) => track.uri === song.uri) || album.tracks.find((track) => track.name.toLowerCase() === song.name);
      song.plays = same && same.playcount ? same.playcount : 0;
    }
  }
  if (kind === "features") {
    const wanted = songs.filter((song) => !features.has(song.uri)).map((song) => song.uri);
    await eachAtOnce(
      wanted,
      6,
      async (track) => features.set(track, (await spacetify.catalog.audioFeatures(track)) || {}),
      (done, total) => onStep(t(`Reading songs… ${done} / ${total}`, `Lecture des titres… ${done} / ${total}`)),
    );
    for (const song of songs) song.features = features.get(song.uri) || {};
  }
  return songs;
}

function sorted(songs, order) {
  const known = songs.filter((song) => {
    const value = order.value(song);
    return value !== undefined && value !== null && value !== "";
  });
  const unknown = songs.filter((song) => !known.includes(song));
  known.sort((a, b) => {
    const x = order.value(a);
    const y = order.value(b);
    const by = typeof x === "string" ? x.localeCompare(y) : x - y;
    return (order.down ? -by : by) || a.index - b.index;
  });
  return [...known, ...unknown];
}

// ------------------------------------------------------------ the window

async function open(uri) {
  const box = document.createElement("div");
  box.className = "stsort";
  const grid = document.createElement("div");
  grid.className = "stsort-grid";
  const actions = document.createElement("div");
  actions.className = "stsort-actions";
  const info = document.createElement("small");
  const save = document.createElement("button");
  save.className = "stsort-btn stsort-quiet";
  save.textContent = t("Save as a playlist", "Enregistrer en playlist");
  const play = document.createElement("button");
  play.className = "stsort-btn";
  play.textContent = t("Play", "Lire");
  actions.append(info, save, play);
  box.append(grid, actions);
  const popup = spacetify.ui.popup({ title: t("Sort and play", "Trier et lire"), content: box, width: 560 });

  let chosen = ORDERS[0];
  for (const order of ORDERS) {
    const choice = document.createElement("button");
    choice.className = "stsort-choice";
    choice.textContent = t(order.en, order.fr);
    choice.setAttribute("aria-pressed", String(order === chosen));
    choice.addEventListener("click", () => {
      chosen = order;
      for (const other of grid.children) other.setAttribute("aria-pressed", String(other === choice));
    });
    grid.append(choice);
  }

  let name = t("Liked Songs", "Titres likés");
  if (uri.startsWith("spotify:playlist:")) spacetify.catalog.playlist(uri).then((about) => (name = about.name), () => {});
  if (uri.startsWith("spotify:album:")) spacetify.catalog.album(uri).then((about) => (name = about.name), () => {});

  const go = async (then) => {
    play.disabled = save.disabled = true;
    try {
      const songs = await songsOf(uri, chosen.kind, (text) => {
        if (popup.element.isConnected) info.textContent = text;
      });
      if (!songs.length) {
        info.textContent = t("There is no song to sort here.", "Il n'y a aucun titre à trier ici.");
        return;
      }
      await then(sorted(songs, chosen).map((song) => song.uri));
    } catch (error) {
      spacetify.log.warn(error);
      info.textContent = t("Spotify did not answer: try again in a moment.", "Spotify n'a pas répondu : réessaie dans un instant.");
    } finally {
      play.disabled = save.disabled = false;
    }
  };
  play.addEventListener("click", () =>
    go(async (uris) => {
      await spacetify.player.playTracks(uris);
      popup.close();
    }),
  );
  save.addEventListener("click", () =>
    go(async (uris) => {
      const made = await spacetify.library.createPlaylist(`${name} · ${t(chosen.en, chosen.fr)}`.slice(0, 100), { tracks: uris });
      popup.close();
      spacetify.navigate(`/playlist/${made.split(":")[2]}`);
    }),
  );
}

let menu = null;
function build() {
  if (menu) menu.remove();
  menu = spacetify.ui.contextMenuItem({
    label: t("Sort and play…", "Trier et lire…"),
    icon: ICON,
    when: (target) => target.type === "playlist" || target.type === "album" || /:collection$/.test(target.uri),
    onClick: (target) => open(/:collection$/.test(target.uri) ? LIKED : target.uri),
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
