// Compare Playlists: what two playlists share.
//
// Right-click a playlist, pick another one (or Liked Songs, or an album),
// and see three lists: the songs in both, the ones only in the first, the
// ones only in the second. Each list can be played at once or saved as a
// new playlist. A song counts as the same when it is the same recording.

const LIKED = "spotify:collection";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6 2.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zm4 0a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM8 4.2a4 4 0 0 0 0 7.6 4 4 0 0 0 0-7.6z"/></svg>';

spacetify.addStyle(`
  .stcs { display: flex; flex-direction: column; gap: 14px; white-space: normal; }
  .stcs-pick { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .stcs select { flex: 1; min-width: 200px; padding: 8px 10px; border-radius: 6px; border: 1px solid var(--essential-subdued, #727272);
    background: var(--background-base); color: var(--text-base); font: inherit; }
  .stcs-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
  .stcs-tab { padding: 6px 14px; border: 0; border-radius: 999px; font: inherit; font-size: 13px; cursor: pointer;
    background: var(--background-tinted-base, rgba(255,255,255,.1)); color: var(--text-base); }
  .stcs-tab[aria-selected="true"] { background: var(--text-base); color: var(--background-base); font-weight: 700; }
  .stcs-list { display: grid; gap: 2px; max-height: 40vh; overflow-y: auto; }
  .stcs-row { display: flex; gap: 10px; align-items: center; padding: 4px 6px; border-radius: 4px; }
  .stcs-row:hover { background: var(--background-elevated-highlight); }
  .stcs-row img { width: 36px; height: 36px; border-radius: 3px; object-fit: cover; flex-shrink: 0; }
  .stcs-row b { display: block; font-weight: 500; }
  .stcs-row span { color: var(--text-subdued); font-size: 12px; }
  .stcs-row b, .stcs-row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stcs-row > div { min-width: 0; }
  .stcs-actions { display: flex; gap: 8px; justify-content: flex-end; align-items: center; }
  .stcs-actions small { flex: 1; color: var(--text-subdued); }
  .stcs-btn { padding: 8px 16px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
  .stcs-btn.stcs-quiet { background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
  .stcs-btn:disabled { opacity: .5; cursor: default; }
  .stcs-empty { color: var(--text-subdued); padding: 8px 0; }
`);

const nameOf = async (uri) => {
  if (uri === LIKED) return t("Liked Songs", "Titres likés");
  if (uri.startsWith("spotify:album:")) return (await spacetify.catalog.album(uri)).name;
  return (await spacetify.catalog.playlist(uri)).name;
};

function rows(list, tracks) {
  list.replaceChildren();
  if (!tracks.length) {
    const empty = document.createElement("div");
    empty.className = "stcs-empty";
    empty.textContent = t("No song here.", "Aucun titre ici.");
    list.append(empty);
    return;
  }
  for (const track of tracks.slice(0, 500)) {
    const row = document.createElement("div");
    row.className = "stcs-row";
    if (track.image) {
      const image = document.createElement("img");
      image.src = track.image;
      image.alt = "";
      row.append(image);
    }
    const words = document.createElement("div");
    const name = document.createElement("b");
    name.textContent = track.name;
    const by = document.createElement("span");
    by.textContent = track.artists.map((artist) => artist.name).join(", ");
    words.append(name, by);
    row.append(words);
    list.append(row);
  }
}

async function compare(first) {
  const box = document.createElement("div");
  box.className = "stcs";
  const popup = spacetify.ui.popup({ title: t("Compare playlists", "Comparer des playlists"), content: box, width: 600 });
  const pick = document.createElement("div");
  pick.className = "stcs-pick";
  const label = document.createElement("span");
  label.textContent = t("Compare with", "Comparer avec");
  const select = document.createElement("select");
  const go = document.createElement("button");
  go.className = "stcs-btn";
  go.textContent = t("Compare", "Comparer");
  pick.append(label, select, go);
  const result = document.createElement("div");
  result.className = "stcs";
  box.append(pick, result);

  const add = (value, text) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    select.append(option);
  };
  if (first !== LIKED) add(LIKED, t("Liked Songs", "Titres likés"));
  for (const playlist of await spacetify.library.playlists().catch(() => [])) {
    if (playlist.uri !== first) add(playlist.uri, playlist.name);
  }

  let firstName = "";
  nameOf(first).then((name) => (firstName = name), () => (firstName = t("this playlist", "cette playlist")));

  go.addEventListener("click", async () => {
    const second = select.value;
    if (!second) return;
    go.disabled = true;
    result.replaceChildren(document.createTextNode(t("Reading both lists…", "Lecture des deux listes…")));
    let a;
    let b;
    let secondName;
    try {
      [a, b, secondName] = await Promise.all([spacetify.library.tracks(first), spacetify.library.tracks(second), nameOf(second)]);
    } catch (error) {
      spacetify.log.warn(error);
      result.textContent = t("One of the lists could not be read.", "Une des listes n'a pas pu être lue.");
      go.disabled = false;
      return;
    }
    go.disabled = false;
    const inA = new Set(a.map((track) => track.uri));
    const inB = new Set(b.map((track) => track.uri));
    const unique = (tracks) => tracks.filter((track, index) => tracks.findIndex((other) => other.uri === track.uri) === index);
    const groups = [
      { name: t("In both", "Dans les deux"), tracks: unique(a.filter((track) => inB.has(track.uri))) },
      { name: t(`Only in ${firstName}`, `Seulement dans ${firstName}`), tracks: unique(a.filter((track) => !inB.has(track.uri))) },
      { name: t(`Only in ${secondName}`, `Seulement dans ${secondName}`), tracks: unique(b.filter((track) => !inA.has(track.uri))) },
    ];
    const tabs = document.createElement("div");
    tabs.className = "stcs-tabs";
    tabs.setAttribute("role", "tablist");
    const list = document.createElement("div");
    list.className = "stcs-list";
    const actions = document.createElement("div");
    actions.className = "stcs-actions";
    const count = document.createElement("small");
    const play = document.createElement("button");
    play.className = "stcs-btn stcs-quiet";
    play.textContent = t("Play", "Lire");
    const save = document.createElement("button");
    save.className = "stcs-btn";
    save.textContent = t("Save as a playlist", "Enregistrer en playlist");
    actions.append(count, play, save);
    let shown = groups[0];
    const show = (group) => {
      shown = group;
      for (const tab of tabs.children) tab.setAttribute("aria-selected", String(tab.textContent.startsWith(group.name)));
      rows(list, group.tracks);
      count.textContent = t(`${group.tracks.length} songs`, `${group.tracks.length} titres`);
      play.disabled = save.disabled = !group.tracks.length;
    };
    for (const group of groups) {
      const tab = document.createElement("button");
      tab.className = "stcs-tab";
      tab.setAttribute("role", "tab");
      tab.textContent = `${group.name} · ${group.tracks.length}`;
      tab.addEventListener("click", () => show(group));
      tabs.append(tab);
    }
    play.addEventListener("click", () => {
      spacetify.player.playTracks(shown.tracks.map((track) => track.uri));
      popup.close();
    });
    save.addEventListener("click", async () => {
      save.disabled = true;
      try {
        const uri = await spacetify.library.createPlaylist(`${shown.name} (${firstName} · ${secondName})`.slice(0, 100), {
          tracks: shown.tracks.map((track) => track.uri),
        });
        popup.close();
        spacetify.navigate(`/playlist/${uri.split(":")[2]}`);
      } catch (error) {
        spacetify.log.warn(error);
        save.disabled = false;
        count.textContent = t("Spotify did not make the playlist.", "Spotify n'a pas créé la playlist.");
      }
    });
    result.replaceChildren(tabs, list, actions);
    show(groups[0]);
  });
}

let menu = null;
function build() {
  if (menu) menu.remove();
  menu = spacetify.ui.contextMenuItem({
    label: t("Compare with another playlist", "Comparer avec une autre playlist"),
    icon: ICON,
    when: (target) => target.type === "playlist" || target.type === "album" || /:collection$/.test(target.uri),
    onClick: (target) => compare(/:collection$/.test(target.uri) ? LIKED : target.uri),
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
