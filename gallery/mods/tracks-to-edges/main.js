// Move to Top or Bottom: no more dragging songs across a long playlist.
//
// Right-click a song of a playlist you made (or several, selected with
// Shift or Ctrl), then Move to top or Move to bottom. The songs keep their
// order. The entries only show in playlists you can change.

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const UP =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 1h14v1.5H1zm7 2.4 4.6 4.6-1.06 1.06-2.79-2.79V15h-1.5V6.27L4.46 9.06 3.4 8z"/></svg>';
const DOWN =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 13.5h14V15H1zm7-.9L3.4 8l1.06-1.06 2.79 2.79V1h1.5v8.73l2.79-2.79L12.6 8z"/></svg>';

spacetify.addStyle(`
  #stte-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("stte-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stte-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3000);
}

// The playlists you can change, read again from time to time.
let mine = null;
async function readMine() {
  try {
    const playlists = await spacetify.library.playlists();
    mine = new Map(playlists.filter((playlist) => playlist.isOwnedBySelf).map((playlist) => [playlist.uri, playlist.name]));
  } catch (error) {
    spacetify.log.warn(error);
  }
}
readMine();
setInterval(readMine, 60000);

const editable = (target) =>
  target.type === "track" &&
  typeof target.contextUri === "string" &&
  target.contextUri.startsWith("spotify:playlist:") &&
  (!mine || mine.has(target.contextUri));

async function move(target, where) {
  const uris = target.uris && target.uris.length ? [...target.uris] : [target.uri];
  try {
    const moved = await spacetify.library.moveInPlaylist(target.contextUri, uris, where);
    const name = (mine && mine.get(target.contextUri)) || t("the playlist", "la playlist");
    if (!moved) toast(t("Nothing to move", "Rien à déplacer"));
    else if (where === "top") toast(moved > 1 ? t(`${moved} songs moved to the top of ${name}`, `${moved} titres déplacés en haut de ${name}`) : t(`Moved to the top of ${name}`, `Déplacé en haut de ${name}`));
    else toast(moved > 1 ? t(`${moved} songs moved to the bottom of ${name}`, `${moved} titres déplacés en bas de ${name}`) : t(`Moved to the bottom of ${name}`, `Déplacé en bas de ${name}`));
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("Spotify did not move it: is the playlist sorted by custom order?", "Spotify ne l'a pas déplacé : la playlist est-elle triée par ordre personnalisé ?"));
  }
}

let items = [];
function build() {
  for (const item of items) item.remove();
  items = [
    spacetify.ui.contextMenuItem({
      label: t("Move to top", "Déplacer en haut"),
      icon: UP,
      when: editable,
      onClick: (target) => move(target, "top"),
    }),
    spacetify.ui.contextMenuItem({
      label: t("Move to bottom", "Déplacer en bas"),
      icon: DOWN,
      when: editable,
      onClick: (target) => move(target, "bottom"),
    }),
  ];
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
