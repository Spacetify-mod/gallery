// Skip by Length: no more 20-second skits in the middle of an album.
//
// Songs shorter or longer than the lengths you choose are skipped. A song
// you started on its own is never skipped: you chose it. If every song
// around is skipped, the music pauses instead of skipping forever.

const LOOP_WINDOW_MS = 8000;
const LOOP_MAX = 6;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 3h1.5v10H1zm12.5 0H15v10h-1.5zM4 7.25h5.4L7.7 5.53l1.06-1.06L12.3 8l-3.53 3.53-1.06-1.06 1.72-1.72H4z"/></svg>';

spacetify.addStyle(`
  #stsl-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("stsl-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stsl-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3000);
}

const clock = (ms) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

// Why this length is unwanted, or null.
function unwanted(track) {
  const min = Math.max(0, Number(spacetify.settings.get("min")) || 0) * 1000;
  const max = Math.max(0, Number(spacetify.settings.get("max")) || 0) * 60000;
  if (!track.duration) return null;
  if (min && track.duration < min) return t(`shorter than ${clock(min)}`, `moins de ${clock(min)}`);
  if (max && track.duration > max) return t(`longer than ${clock(max)}`, `plus de ${clock(max)}`);
  return null;
}

let skips = [];
let lastSkipped = null;

async function check(track) {
  if (!track || !spacetify.settings.get("enabled")) return;
  if (track.type !== "track" && !(track.type === "episode" && spacetify.settings.get("podcasts"))) return;
  const why = unwanted(track);
  if (!why) return;
  const state = spacetify.player.state();
  if (!state || !state.track || state.track.uri !== track.uri) return;
  // Played on its own: you chose it.
  const context = state.context && state.context.uri;
  if (!context || context === track.uri) return;
  if (lastSkipped === track.uri) return;
  lastSkipped = track.uri;
  setTimeout(() => {
    if (lastSkipped === track.uri) lastSkipped = null;
  }, 3000);
  const now = Date.now();
  skips = skips.filter((at) => now - at < LOOP_WINDOW_MS);
  if (skips.length >= LOOP_MAX) {
    skips = [];
    await spacetify.player.pause().catch(() => {});
    toast(t("Every song here has a length you skip: paused.", "Tous les titres ici ont une durée que tu passes : mis en pause."));
    return;
  }
  skips.push(now);
  await spacetify.player.next().catch(() => spacetify.player.pause().catch(() => {}));
  if (spacetify.settings.get("notify")) toast(t(`« ${track.name} » skipped (${why})`, `« ${track.name} » passé (${why})`));
}

const label = () => (spacetify.settings.get("enabled") ? t("Skip by Length: on", "Skip by Length : activé") : t("Skip by Length: off", "Skip by Length : désactivé"));

let button = null;
function build() {
  if (button) button.remove();
  button = null;
  if (spacetify.settings.get("button")) {
    button = spacetify.ui.playbarButton({
      label: label(),
      icon: ICON,
      onClick: () => spacetify.settings.set("enabled", !spacetify.settings.get("enabled")),
    });
    button.setActive(!!spacetify.settings.get("enabled"));
  }
}

build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.settings.onChange(() => {
  build();
  const now = spacetify.player.state();
  if (now) check(now.track);
});
spacetify.player.ready().then(() => {
  spacetify.player.onTrackChange(check);
  const now = spacetify.player.state();
  if (now) check(now.track);
}, () => {});
