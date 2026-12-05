// Play on YouTube: from a song to its video.
//
// Opens a search for the song's title and main artist on YouTube (or
// YouTube Music) in the browser, so the official video comes first. No key
// or account is needed, and nothing is sent anywhere but YouTube's search.

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M15.3 4.2a2 2 0 0 0-1.4-1.4C12.7 2.5 8 2.5 8 2.5s-4.7 0-5.9.3A2 2 0 0 0 .7 4.2C.4 5.4.4 8 .4 8s0 2.6.3 3.8a2 2 0 0 0 1.4 1.4c1.2.3 5.9.3 5.9.3s4.7 0 5.9-.3a2 2 0 0 0 1.4-1.4c.3-1.2.3-3.8.3-3.8s0-2.6-.3-3.8zM6.5 10.3V5.7L10.4 8z"/></svg>';

// "Song (feat. X) - Remastered 2011" → "Song": what a video would be called.
const plain = (name) =>
  String(name)
    .replace(/\s*[([](feat|ft|with|prod)\.?[^)\]]*[)\]]/gi, "")
    .replace(/\s[-–—]\s.*(remaster|version|edit|mono|stereo).*$/i, "")
    .trim();

async function open(uri) {
  let track = null;
  const now = spacetify.player.state();
  if (now && now.track && now.track.uri === uri) track = now.track;
  else track = await spacetify.catalog.track(uri).catch(() => null);
  if (!track) return;
  const query = `${track.artists[0] ? `${track.artists[0].name} ` : ""}${plain(track.name)}`;
  const music = spacetify.settings.get("site") === "YouTube Music";
  const url = music
    ? `https://music.youtube.com/search?q=${encodeURIComponent(query)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${query} official video`)}`;
  spacetify.openUrl(url);
  if (spacetify.settings.get("pause") && now && now.isPlaying) spacetify.player.pause().catch(() => {});
}

let pieces = [];
function build() {
  for (const piece of pieces) piece.remove();
  pieces = [
    spacetify.ui.contextMenuItem({
      label: t("Play on YouTube", "Lire sur YouTube"),
      icon: ICON,
      when: (target) => target.type === "track",
      onClick: (target) => open(target.uri),
    }),
  ];
  if (spacetify.settings.get("button")) {
    pieces.push(
      spacetify.ui.playbarButton({
        label: t("Play on YouTube", "Lire sur YouTube"),
        icon: ICON,
        onClick: () => {
          const now = spacetify.player.state();
          if (now && now.track && now.track.type === "track") open(now.track.uri);
        },
      }),
    );
  }
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.settings.onChange(build);
