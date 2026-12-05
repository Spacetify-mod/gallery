// Play Next: straight to the top of the queue.
//
// Spotify's "Add to queue" puts a song after everything already queued.
// "Play next" puts it first, right after the song playing. It works with
// several songs selected together, and with a whole album or playlist, in
// its order.

const TOAST_ID = "stpn-toast";
const MAX = 500;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 2h9v1.5H1zm0 4h9v1.5H1zm0 4h5v1.5H1zm8.5-.75V15l4.75-2.875z"/></svg>';

spacetify.addStyle(`
  #${TOAST_ID} { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById(TOAST_ID);
  if (!box) {
    box = document.createElement("div");
    box.id = TOAST_ID;
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3000);
}

async function tracksOf(target) {
  if (target.type === "track" || target.type === "episode") {
    return target.uris && target.uris.length ? [...target.uris] : [target.uri];
  }
  const tracks = await spacetify.library.tracks(target.uri);
  return tracks.map((track) => track.uri).slice(0, MAX);
}

let item = null;
function build() {
  if (item) item.remove();
  item = spacetify.ui.contextMenuItem({
    label: t("Play next", "Lire ensuite"),
    icon: ICON,
    when: (target) => ["track", "episode", "album", "playlist"].includes(target.type),
    onClick: async (target) => {
      try {
        const uris = await tracksOf(target);
        if (!uris.length) return;
        await spacetify.player.playNext(uris);
        toast(uris.length === 1 ? t("Plays next", "Sera lu ensuite") : t(`${uris.length} songs play next`, `${uris.length} titres seront lus ensuite`));
      } catch (error) {
        spacetify.log.warn(error);
        toast(t("Spotify did not take it: try again in a moment.", "Spotify ne l'a pas pris : réessaie dans un instant."));
      }
    },
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
