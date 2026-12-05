// Song Notes: notes on songs, albums, artists and playlists.
//
// Right-click anything to write a note on it; the button in the player bar
// opens the note of the song playing, and lights up when it has one. Every
// note is listed on a page of its own, newest first, with a search. Notes
// stay on this computer, in Spotify's storage.

const STORE = "spacetify:song-notes";
const MAX_LENGTH = 5000;
const TYPES = ["track", "album", "artist", "playlist", "show", "episode"];

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M3 1.5h7.4L14 5.1V13a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13V3a1.5 1.5 0 0 1 1-1.5zm.5 1.5v10h9V6H9.5V3h-6zm1.5 4.5h6V9H5zm0 2.5h4v1.5H5z"/></svg>';

spacetify.addStyle(`
  .stsn-editor { display: flex; flex-direction: column; gap: 12px; white-space: normal; }
  .stsn-what { color: var(--text-subdued); font-size: 13px; }
  .stsn-text { width: 100%; min-height: 160px; box-sizing: border-box; padding: 10px 12px; border-radius: 6px; resize: vertical;
    border: 1px solid var(--essential-subdued, #727272); background: var(--background-base); color: var(--text-base);
    font: inherit; font-size: 14px; line-height: 21px; }
  .stsn-text:focus { outline: 2px solid var(--essential-bright-accent, #1ed760); border-color: transparent; }
  .stsn-row { display: flex; gap: 8px; justify-content: flex-end; align-items: center; }
  .stsn-row .stsn-info { flex: 1; color: var(--text-subdued); font-size: 12px; }
  .stsn-btn { padding: 8px 18px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
  .stsn-btn.stsn-quiet { background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
  .stsn-page h1 { margin: 8px 0 16px; font-size: 32px; }
  .stsn-search { width: min(420px, 100%); padding: 10px 14px; margin-bottom: 20px; border-radius: 999px; border: 0;
    background: var(--background-elevated-base); color: var(--text-base); font: inherit; }
  .stsn-list { display: grid; gap: 10px; }
  .stsn-card { padding: 14px 16px; border-radius: 8px; background: var(--background-elevated-base); cursor: pointer; }
  .stsn-card:hover { background: var(--background-elevated-highlight); }
  .stsn-card h3 { margin: 0 0 2px; font-size: 16px; }
  .stsn-card .stsn-what { margin-bottom: 8px; }
  .stsn-card p { margin: 0; white-space: pre-wrap; color: var(--text-base); font-size: 14px; line-height: 21px; }
  .stsn-empty { color: var(--text-subdued); }
`);

// ------------------------------------------------------------ the notes

const load = () => {
  try {
    const data = JSON.parse(localStorage.getItem(STORE) || "{}");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
};
const save = (notes) => localStorage.setItem(STORE, JSON.stringify(notes));

const kindOf = (uri) => String(uri).split(":")[1];
const kindName = (kind) =>
  ({
    track: t("Song", "Titre"),
    album: t("Album", "Album"),
    artist: t("Artist", "Artiste"),
    playlist: t("Playlist", "Playlist"),
    show: t("Podcast", "Podcast"),
    episode: t("Episode", "Épisode"),
  })[kind] || kind;

// A name and a line under it, to know what a note is about.
async function describe(uri) {
  const kind = kindOf(uri);
  try {
    if (kind === "track") {
      const track = await spacetify.catalog.track(uri);
      return { name: track.name, by: track.artists.map((artist) => artist.name).join(", ") };
    }
    if (kind === "album") {
      const album = await spacetify.catalog.album(uri);
      return { name: album.name, by: album.artists.map((artist) => artist.name).join(", ") };
    }
    if (kind === "artist") return { name: (await spacetify.catalog.artist(uri)).name, by: "" };
    if (kind === "playlist") {
      const playlist = await spacetify.catalog.playlist(uri);
      return { name: playlist.name, by: playlist.owner ? playlist.owner.name : "" };
    }
  } catch {
    // Shown with its link instead.
  }
  return { name: uri, by: "" };
}

// ------------------------------------------------------------ the editor

async function edit(uri) {
  const notes = load();
  const note = notes[uri] || null;
  const box = document.createElement("div");
  box.className = "stsn-editor";
  const what = document.createElement("div");
  what.className = "stsn-what";
  what.textContent = note && note.name ? `${kindName(kindOf(uri))} · ${note.name}${note.by ? ` · ${note.by}` : ""}` : kindName(kindOf(uri));
  const text = document.createElement("textarea");
  text.className = "stsn-text";
  text.maxLength = MAX_LENGTH;
  text.placeholder = t("Your note…", "Ta note…");
  text.value = note ? note.text : "";
  const row = document.createElement("div");
  row.className = "stsn-row";
  const info = document.createElement("span");
  info.className = "stsn-info";
  info.textContent = note ? t(`Written ${new Date(note.updated).toLocaleString(document.documentElement.lang || undefined)}`, `Écrite le ${new Date(note.updated).toLocaleString(document.documentElement.lang || undefined)}`) : "";
  const remove = document.createElement("button");
  remove.className = "stsn-btn stsn-quiet";
  remove.textContent = t("Delete", "Supprimer");
  remove.hidden = !note;
  const ok = document.createElement("button");
  ok.className = "stsn-btn";
  ok.textContent = t("Save", "Enregistrer");
  row.append(info, remove, ok);
  box.append(what, text, row);

  const popup = spacetify.ui.popup({ title: t("Note", "Note"), content: box, width: 520 });
  setTimeout(() => text.focus(), 50);

  // The name is looked up once, so the notes page can show it later.
  const named = note && note.name ? Promise.resolve({ name: note.name, by: note.by }) : describe(uri);
  named.then((found) => {
    if (!note || !note.name) what.textContent = `${kindName(kindOf(uri))} · ${found.name}${found.by ? ` · ${found.by}` : ""}`;
  });

  ok.addEventListener("click", async () => {
    const value = text.value.trim();
    const all = load();
    if (value) {
      const found = await named;
      all[uri] = { text: value, name: found.name, by: found.by, updated: Date.now() };
    } else {
      delete all[uri];
    }
    save(all);
    popup.close();
    refresh();
  });
  remove.addEventListener("click", () => {
    const all = load();
    delete all[uri];
    save(all);
    popup.close();
    refresh();
  });
  text.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) ok.click();
  });
}

// ------------------------------------------------------------ the page

const page = spacetify.ui.page({
  render(container) {
    container.classList.add("stsn-page");
    const title = document.createElement("h1");
    title.textContent = t("My notes", "Mes notes");
    const search = document.createElement("input");
    search.className = "stsn-search";
    search.type = "search";
    search.placeholder = t("Search the notes", "Chercher dans les notes");
    const list = document.createElement("div");
    list.className = "stsn-list";
    container.append(title, search, list);

    const draw = () => {
      const query = search.value.trim().toLowerCase();
      const entries = Object.entries(load())
        .filter(([, note]) => !query || `${note.name} ${note.by} ${note.text}`.toLowerCase().includes(query))
        .sort((a, b) => b[1].updated - a[1].updated);
      list.replaceChildren();
      if (!entries.length) {
        const empty = document.createElement("p");
        empty.className = "stsn-empty";
        empty.textContent = query
          ? t("No note matches.", "Aucune note ne correspond.")
          : t("No note yet: right-click a song, an album, an artist or a playlist, then Note.", "Pas encore de note : fais un clic droit sur un titre, un album, un artiste ou une playlist, puis Note.");
        list.append(empty);
        return;
      }
      for (const [uri, note] of entries) {
        const card = document.createElement("div");
        card.className = "stsn-card";
        const name = document.createElement("h3");
        name.textContent = note.name || uri;
        const what = document.createElement("div");
        what.className = "stsn-what";
        what.textContent = `${kindName(kindOf(uri))}${note.by ? ` · ${note.by}` : ""} · ${new Date(note.updated).toLocaleDateString(document.documentElement.lang || undefined)}`;
        const text = document.createElement("p");
        text.textContent = note.text;
        card.append(name, what, text);
        card.addEventListener("click", (event) => {
          if (event.altKey) edit(uri);
          else spacetify.navigate(uri);
        });
        card.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          edit(uri);
        });
        list.append(card);
      }
    };
    search.addEventListener("input", draw);
    draw();
    const onStorage = (event) => {
      if (event.key === STORE) draw();
    };
    window.addEventListener("storage", onStorage);
    pageDraw = draw;
    return () => {
      window.removeEventListener("storage", onStorage);
      pageDraw = null;
    };
  },
});
let pageDraw = null;

// ------------------------------------------------------------ the entries

let pieces = [];
let button = null;

function current() {
  const now = spacetify.player.state();
  return now && now.track ? now.track.uri : null;
}

function refresh() {
  if (pageDraw) pageDraw();
  if (!button) return;
  const uri = current();
  const has = !!(uri && load()[uri]);
  button.setActive(has);
  button.setLabel(has ? t("Song Notes: this song has a note", "Song Notes : ce titre a une note") : t("Song Notes: write a note on this song", "Song Notes : écrire une note sur ce titre"));
}

function build() {
  for (const piece of pieces) piece.remove();
  pieces = [];
  button = null;
  pieces.push(
    spacetify.ui.contextMenuItem({
      label: t("Note", "Note"),
      icon: ICON,
      when: (target) => TYPES.includes(target.type),
      onClick: (target) => edit(target.uri),
    }),
  );
  pieces.push(
    spacetify.ui.topbarButton({
      label: t("My notes", "Mes notes"),
      icon: ICON,
      onClick: () => page.open(),
    }),
  );
  if (spacetify.settings.get("button")) {
    button = spacetify.ui.playbarButton({
      label: t("Song Notes", "Song Notes"),
      icon: ICON,
      onClick: () => {
        const uri = current();
        if (uri) edit(uri);
        else page.open();
      },
    });
    pieces.push(button);
  }
  refresh();
}

build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.settings.onChange(build);
spacetify.player.ready().then(() => spacetify.player.onTrackChange(refresh), () => {});
