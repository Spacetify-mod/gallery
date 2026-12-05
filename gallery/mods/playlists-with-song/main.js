// In My Playlists: where is this song?
//
// Right-click a song: every playlist of your library is read, and the ones
// that have it are listed, with Liked Songs. The same song from another
// album (a single, a best-of, a remaster) is found too, and marked as
// another version. Playlists are read four at a time and kept in memory a
// few minutes, so a second search is instant.

const KEEP_MS = 10 * 60 * 1000;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 2.5h9V4H1zm0 3.5h9v1.5H1zm0 3.5h5V11H1zm10.5-1a2.5 2.5 0 1 1-.01 5 2.5 2.5 0 0 1 .01-5zm2.2 4.1 1.8 1.8-1 1-1.8-1.8z"/></svg>';

spacetify.addStyle(`
  .stpw { display: flex; flex-direction: column; gap: 12px; white-space: normal; }
  .stpw-what { color: var(--text-subdued); font-size: 13px; }
  .stpw-list { display: grid; gap: 4px; max-height: 52vh; overflow-y: auto; }
  .stpw-item { display: flex; align-items: center; gap: 12px; padding: 6px 8px; border-radius: 6px; cursor: pointer; }
  .stpw-item:hover { background: var(--background-elevated-highlight); }
  .stpw-item img, .stpw-item .stpw-blank { width: 44px; height: 44px; border-radius: 4px; object-fit: cover; flex-shrink: 0;
    background: var(--background-elevated-highlight); }
  .stpw-item b { display: block; font-weight: 600; }
  .stpw-item span { color: var(--text-subdued); font-size: 13px; }
  .stpw-tag { margin-left: auto; padding: 2px 8px; border-radius: 999px; font-size: 11px; white-space: nowrap;
    background: var(--background-tinted-base, rgba(255,255,255,.1)); color: var(--text-subdued); }
`);

const cache = new Map();

async function contentsOf(playlist) {
  const kept = cache.get(playlist.uri);
  if (kept && kept.length === playlist.totalLength && Date.now() - kept.at < KEEP_MS) return kept.tracks;
  const tracks = await spacetify.library.tracks(playlist.uri).catch(() => []);
  cache.set(playlist.uri, { tracks, length: playlist.totalLength, at: Date.now() });
  return tracks;
}

// A song's name without "- Remastered 2011", "(Radio Edit)" and the like.
const plain = (name) =>
  String(name)
    .toLowerCase()
    .replace(/\s+[-–]\s+.*$/, "")
    .replace(/\s*[([].*?[)\]]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function item(list, image, title, line, tag, onClick) {
  const row = document.createElement("div");
  row.className = "stpw-item";
  row.tabIndex = 0;
  if (image) {
    const picture = document.createElement("img");
    picture.src = image;
    picture.alt = "";
    row.append(picture);
  } else {
    const blank = document.createElement("div");
    blank.className = "stpw-blank";
    row.append(blank);
  }
  const words = document.createElement("div");
  const name = document.createElement("b");
  name.textContent = title;
  const under = document.createElement("span");
  under.textContent = line;
  words.append(name, under);
  row.append(words);
  if (tag) {
    const badge = document.createElement("small");
    badge.className = "stpw-tag";
    badge.textContent = tag;
    row.append(badge);
  }
  row.addEventListener("click", onClick);
  row.addEventListener("keydown", (event) => {
    if (event.key === "Enter") onClick();
  });
  list.append(row);
}

async function look(uri) {
  const box = document.createElement("div");
  box.className = "stpw";
  const what = document.createElement("div");
  what.className = "stpw-what";
  what.textContent = t("Reading your playlists…", "Lecture de tes playlists…");
  const list = document.createElement("div");
  list.className = "stpw-list";
  box.append(what, list);
  const popup = spacetify.ui.popup({ title: t("In my playlists", "Dans mes playlists"), content: box, width: 520 });

  let song;
  try {
    song = await spacetify.catalog.track(uri);
  } catch {
    what.textContent = t("This song could not be read.", "Impossible de lire ce titre.");
    return;
  }
  const name = plain(song.name);
  const artist = song.artists[0] && song.artists[0].uri;
  const onlyMine = spacetify.settings.get("only_mine");
  const playlists = (await spacetify.library.playlists().catch(() => [])).filter((playlist) => !onlyMine || playlist.isOwnedBySelf);

  const found = [];
  const [liked] = await spacetify.library.contains([uri]).catch(() => [false]);
  let read = 0;
  const queue = playlists.slice();
  const close = () => popup.element.isConnected;
  async function worker() {
    while (queue.length && close()) {
      const playlist = queue.shift();
      const tracks = await contentsOf(playlist);
      read += 1;
      what.textContent = t(`Reading your playlists… ${read} / ${playlists.length}`, `Lecture de tes playlists… ${read} / ${playlists.length}`);
      if (tracks.some((track) => track.uri === uri)) found.push({ playlist, same: true });
      else if (tracks.some((track) => track.artists[0] && track.artists[0].uri === artist && plain(track.name) === name)) {
        found.push({ playlist, same: false });
      }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (!close()) return;

  found.sort((a, b) => playlists.indexOf(a.playlist) - playlists.indexOf(b.playlist));
  const total = found.length + (liked ? 1 : 0);
  what.textContent = total
    ? t(`“${song.name}” is in ${total} of your lists.`, `« ${song.name} » est dans ${total} de tes listes.`)
    : t(`“${song.name}” is in none of your ${playlists.length} playlists.`, `« ${song.name} » n'est dans aucune de tes ${playlists.length} playlists.`);
  if (liked) {
    item(list, null, t("Liked Songs", "Titres likés"), t("Your library", "Ta bibliothèque"), "", () => {
      popup.close();
      spacetify.navigate("/collection/tracks");
    });
  }
  for (const { playlist, same } of found) {
    const by = playlist.isOwnedBySelf ? t("By you", "Par toi") : playlist.owner ? playlist.owner.name : "";
    item(list, playlist.image, playlist.name, by, same ? "" : t("another version", "autre version"), () => {
      popup.close();
      spacetify.navigate(`/playlist/${playlist.uri.split(":")[2]}`);
    });
  }
}

let menu = null;
function build() {
  if (menu) menu.remove();
  menu = spacetify.ui.contextMenuItem({
    label: t("Find in my playlists", "Trouver dans mes playlists"),
    icon: ICON,
    when: (target) => target.type === "track",
    onClick: (target) => look(target.uri),
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
