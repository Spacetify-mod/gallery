// Save Playlist: a copy that does not change.
//
// Playlists made by Spotify change every week, radios every time. Right-
// click one, or an album, to make a playlist of your own with the same
// songs, in the same order; the player bar button does the same with the
// queue. The copy says where it comes from and when it was made.

const TOAST_ID = "stsp-toast";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h7.1L14 4.4v9.1a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13.5zm1.5 0v11h9V5.1L10 2.6V5H4.5V2.5zm2 0V3.5H8.5v-1zM8 7.5a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z"/></svg>';

spacetify.addStyle(`
  #${TOAST_ID} { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    display: flex; align-items: center; gap: 14px; max-width: 70vw; padding: 10px 12px 10px 16px; border-radius: 8px;
    background: var(--background-elevated-highlight); color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; }
  #${TOAST_ID} button { padding: 6px 14px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
`);

let toastTimer = null;
function toast(text, open) {
  let box = document.getElementById(TOAST_ID);
  if (!box) {
    box = document.createElement("div");
    box.id = TOAST_ID;
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  const words = document.createElement("span");
  words.textContent = text;
  box.replaceChildren(words);
  if (open) {
    const button = document.createElement("button");
    button.textContent = t("Open", "Ouvrir");
    button.addEventListener("click", () => {
      box.remove();
      open();
    });
    box.append(button);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), open ? 7000 : 3500);
}

const today = () => new Date().toLocaleDateString(document.documentElement.lang || undefined, { day: "numeric", month: "short", year: "numeric" });

async function copy(name, source, uris) {
  const tracks = [...new Set(uris.filter((uri) => /^spotify:(track|episode|local):/.test(uri)))];
  if (!tracks.length) {
    toast(t("There is nothing to save here.", "Il n'y a rien à enregistrer ici."));
    return;
  }
  toast(t(`Saving ${tracks.length} songs…`, `Enregistrement de ${tracks.length} titres…`));
  const title = spacetify.settings.get("date") ? `${name} · ${today()}` : name;
  try {
    const uri = await spacetify.library.createPlaylist(title, {
      tracks,
      description: t(`Saved from ${source} on ${today()}.`, `Enregistrée depuis ${source} le ${today()}.`),
    });
    toast(t(`“${title}” is in your library.`, `« ${title} » est dans ta bibliothèque.`), () =>
      spacetify.navigate(`/playlist/${uri.split(":")[2]}`),
    );
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("Spotify did not make the playlist.", "Spotify n'a pas créé la playlist."));
  }
}

async function save(target) {
  try {
    if (target.type === "playlist") {
      const [about, tracks] = await Promise.all([spacetify.catalog.playlist(target.uri), spacetify.library.tracks(target.uri)]);
      const by = about.owner && about.owner.name ? t(` by ${about.owner.name}`, ` de ${about.owner.name}`) : "";
      await copy(about.name, t(`“${about.name}”${by}`, `« ${about.name} »${by}`), tracks.map((track) => track.uri));
    } else {
      const album = await spacetify.catalog.album(target.uri);
      const by = album.artists.map((artist) => artist.name).join(", ");
      await copy(album.name, t(`“${album.name}”`, `« ${album.name} »`) + (by ? ` — ${by}` : ""), album.tracks.map((track) => track.uri));
    }
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("This list could not be read.", "Impossible de lire cette liste."));
  }
}

async function saveQueue() {
  try {
    const queue = await spacetify.player.queue();
    const uris = [queue.current, ...queue.queued, ...queue.next].filter(Boolean).map((track) => track.uri);
    await copy(t("My queue", "Ma file d'attente"), t("the queue", "la file d'attente"), uris);
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("The queue could not be read.", "Impossible de lire la file d'attente."));
  }
}

const pieces = [];
function build() {
  while (pieces.length) pieces.pop().remove();
  pieces.push(
    spacetify.ui.contextMenuItem({
      label: t("Save a copy", "Enregistrer une copie"),
      icon: ICON,
      when: (target) => target.type === "playlist" || target.type === "album",
      onClick: save,
    }),
    spacetify.ui.playbarButton({ label: t("Save the queue as a playlist", "Enregistrer la file d'attente en playlist"), icon: ICON, onClick: saveQueue }),
  );
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
