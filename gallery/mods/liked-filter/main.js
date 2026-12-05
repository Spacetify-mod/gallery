// Liked Filter: only the songs you liked, or none of them.
//
// The button in the player bar goes off → only liked → skip liked → off.
// "Only liked" turns any playlist, album or radio into your favourites of
// it; "skip liked" helps you discover what you have not liked yet. If
// nothing is left to play, it pauses instead of skipping forever.

const TOAST_ID = "stlf-toast";
const MODES = ["off", "only liked", "skip liked"];
const LOOP_WINDOW_MS = 15000;
const LOOP_MAX = 10;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const HEART =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 14.2 1.9 8.3A3.9 3.9 0 0 1 7.4 2.8L8 3.4l.6-.6a3.9 3.9 0 0 1 5.5 5.5z"/></svg>';
const HEART_CROSSED =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 14.2 1.9 8.3A3.9 3.9 0 0 1 7.4 2.8L8 3.4l.6-.6a3.9 3.9 0 0 1 5.5 5.5z" opacity=".55"/><path d="M13.7 1.3 15 2.6 2.6 15 1.3 13.7z"/></svg>';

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

const mode = () => (MODES.includes(spacetify.settings.get("mode")) ? spacetify.settings.get("mode") : "off");

let skips = [];
let checking = null;

async function check(track) {
  const wanted = mode();
  if (wanted === "off" || !track || track.type !== "track" || track.isLocal) return;
  checking = track.uri;
  const [liked] = await spacetify.library.contains(track.uri).catch(() => [null]);
  if (liked === null || checking !== track.uri) return;
  const now = spacetify.player.state();
  if (!now || !now.track || now.track.uri !== track.uri) return;
  const skip = wanted === "only liked" ? !liked : liked;
  if (!skip) return;
  const at = Date.now();
  skips = skips.filter((time) => at - time < LOOP_WINDOW_MS);
  if (skips.length >= LOOP_MAX) {
    skips = [];
    await spacetify.player.pause().catch(() => {});
    toast(
      wanted === "only liked"
        ? t("No liked song here: paused.", "Aucun titre liké ici : mis en pause.")
        : t("You liked everything here: paused.", "Tu as tout liké ici : mis en pause."),
    );
    return;
  }
  skips.push(at);
  await spacetify.player.next().catch(() => spacetify.player.pause().catch(() => {}));
  if (spacetify.settings.get("notify")) {
    toast(
      wanted === "only liked"
        ? t(`« ${track.name} » skipped: not liked`, `« ${track.name} » passé : pas liké`)
        : t(`« ${track.name} » skipped: already liked`, `« ${track.name} » passé : déjà liké`),
    );
  }
}

const LABELS = {
  off: () => t("Liked Filter: off", "Liked Filter : désactivé"),
  "only liked": () => t("Liked Filter: only liked songs", "Liked Filter : seulement les titres likés"),
  "skip liked": () => t("Liked Filter: skip liked songs", "Liked Filter : passer les titres likés"),
};

const button = spacetify.ui.playbarButton({
  label: LABELS.off(),
  icon: HEART,
  onClick: () => {
    const next = MODES[(MODES.indexOf(mode()) + 1) % MODES.length];
    spacetify.settings.set("mode", next);
    toast(LABELS[next]());
  },
});

function refresh() {
  const current = mode();
  button.setActive(current !== "off");
  button.setLabel(LABELS[current]());
  const svg = current === "skip liked" ? HEART_CROSSED : HEART;
  const old = button.element.querySelector("svg");
  const template = document.createElement("template");
  template.innerHTML = svg;
  if (old) old.replaceWith(template.content.firstElementChild);
}
refresh();
new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

spacetify.settings.onChange(() => {
  refresh();
  const now = spacetify.player.state();
  if (now) check(now.track);
});

spacetify.player.ready().then(() => {
  spacetify.player.onTrackChange(check);
  const now = spacetify.player.state();
  if (now) check(now.track);
});
