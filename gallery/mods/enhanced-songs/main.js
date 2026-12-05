// Enhanced Songs: only the songs Spotify would add to a playlist.
//
// Spotify's "Enhance" slips suggestions between the songs of your own
// playlists. This plays the suggestions alone, for any playlist, even one
// you do not own: a radio of new songs that fit it. Songs already in the
// playlist are never suggested, and the ones you liked can be left out.

const TOAST_ID = "stes-toast";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6.5 1 8 4.5 11.5 6 8 7.5 6.5 11 5 7.5 1.5 6 5 4.5zm6 7 .9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/></svg>';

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
  toastTimer = setTimeout(() => box.remove(), 3500);
}

async function play(uri) {
  toast(t("Asking Spotify for suggestions…", "Spotify cherche des suggestions…"));
  const count = Math.max(5, Math.min(100, Math.round(Number(spacetify.settings.get("count")) || 50)));
  try {
    const inside = await spacetify.library.tracks(uri).catch(() => []);
    const skip = inside.map((track) => track.uri).slice(0, 500);
    let tracks = await spacetify.catalog.recommendedTracks(uri, { limit: count, skip });
    if (spacetify.settings.get("skip_liked") && tracks.length) {
      const liked = await spacetify.library.contains(tracks.map((track) => track.uri)).catch(() => []);
      tracks = tracks.filter((_, index) => !liked[index]);
    }
    if (!tracks.length) {
      toast(t("Spotify has no suggestion for this playlist.", "Spotify n'a aucune suggestion pour cette playlist."));
      return;
    }
    await spacetify.player.playTracks(tracks.map((track) => track.uri));
    toast(t(`${tracks.length} suggested songs playing`, `${tracks.length} titres suggérés en lecture`));
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("Spotify did not give its suggestions: try again in a moment.", "Spotify n'a pas donné ses suggestions : réessaie dans un instant."));
  }
}

let item = null;
function build() {
  if (item) item.remove();
  item = spacetify.ui.contextMenuItem({
    label: t("Play suggested songs", "Lire les titres suggérés"),
    icon: ICON,
    when: (target) => target.type === "playlist",
    onClick: (target) => play(target.uri),
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
