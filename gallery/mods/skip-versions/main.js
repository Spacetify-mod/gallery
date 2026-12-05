// Skip Versions: no remix, live or sped-up version unless you want it.
//
// Only the song's own title is read, with care: "Live Forever" is not a live
// version, "Original Mix" is not a remix. When you play an album or a
// playlist made of these versions (a live album, a remix EP), or a single
// song on its own, nothing is skipped: you chose it.

const TOAST_ID = "stsv-toast";
const LOOP_WINDOW_MS = 15000;
const LOOP_MAX = 8;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M2 3.2v9.6a.7.7 0 0 0 1.06.6l7.2-4.8a.7.7 0 0 0 0-1.2l-7.2-4.8A.7.7 0 0 0 2 3.2zM11.5 3h1.5v10h-1.5z"/><path d="M13.7 1.3 15 2.6 2.6 15 1.3 13.7z" opacity=".9"/></svg>';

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

// ------------------------------------------------------- what is a version

// The part of a title that names a version: "(Live at Wembley)",
// "- Acoustic", "[Sped Up]".
const versionPart = (title) => {
  const parts = [];
  for (const match of String(title).matchAll(/[([]([^)\]]+)[)\]]/g)) parts.push(match[1]);
  const dash = String(title).split(/\s[-–—]\s/).slice(1);
  return [...parts, ...dash].join(" | ");
};

const KINDS = {
  remix: { en: "remix", fr: "remix", test: (part) => /\b(re-?mix(ed)?|rmx|bootleg|vip mix|club mix|dub mix)/i.test(part) && !/\b(original|radio|album|extended) mix\b/i.test(part) },
  live: { en: "live version", fr: "version live", test: (part) => /\blive\b|\bunplugged\b|\bin concert\b/i.test(part) },
  speed: { en: "sped up or slowed", fr: "accélérée ou ralentie", test: (part, title) => /\b(sped[ -]?up|speed[ -]?up|slowed|reverb|nightcore|daycore)\b/i.test(part) || /\b(sped[ -]?up|slowed \+ reverb|nightcore)\b/i.test(title) },
  acoustic: { en: "acoustic version", fr: "version acoustique", test: (part) => /\bacoustic\b|\bacústic|\bacoustique\b/i.test(part) },
  instrumental: { en: "instrumental", fr: "instrumentale", test: (part) => /\b(instrumental|karaoke|backing track|off vocal)\b/i.test(part) },
};

const words = () =>
  String(spacetify.settings.get("words") || "")
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);

// The kind of version a title is, if it is one you skip.
function unwanted(title) {
  const part = versionPart(title);
  for (const [name, kind] of Object.entries(KINDS)) {
    if (spacetify.settings.get(name) && part && kind.test(part, title)) return t(kind.en, kind.fr);
  }
  const lower = String(title).toLowerCase();
  const word = words().find((candidate) => lower.includes(candidate));
  return word ? `« ${word} »` : null;
}

// You chose it: a song played on its own, or an album or playlist that is
// itself one of these versions (its name says so).
const contextNames = new Map();
async function chosen(state) {
  const context = state.context && state.context.uri;
  if (!context || context === state.track.uri) return true;
  if (context.startsWith("spotify:album:")) {
    const name = state.track.album && state.track.album.uri === context ? state.track.album.name : null;
    if (name && unwanted(name)) return true;
  }
  if (context.startsWith("spotify:playlist:")) {
    if (!contextNames.has(context)) {
      const name = await spacetify.catalog.playlist(context).then((p) => p.name, () => "");
      contextNames.set(context, name);
    }
    if (unwanted(contextNames.get(context))) return true;
  }
  return false;
}

// ------------------------------------------------------------ skipping

let skips = [];
let lastSkipped = null;

async function check(track) {
  if (!track || track.type !== "track" || !spacetify.settings.get("enabled")) return;
  const why = unwanted(track.name);
  if (!why) return;
  const state = spacetify.player.state();
  if (!state || !state.track || state.track.uri !== track.uri) return;
  if (await chosen(state).catch(() => false)) return;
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
    toast(t("Every song here is a version you skip: paused.", "Tous les titres ici sont des versions que tu passes : mis en pause."));
    return;
  }
  skips.push(now);
  await spacetify.player.next().catch(() => spacetify.player.pause().catch(() => {}));
  if (spacetify.settings.get("notify")) {
    toast(t(`« ${track.name} » skipped (${why})`, `« ${track.name} » passé (${why})`));
  }
}

// ------------------------------------------------------------ the button

const label = () =>
  spacetify.settings.get("enabled")
    ? t("Skip Versions: on", "Skip Versions : activé")
    : t("Skip Versions: off", "Skip Versions : désactivé");

const button = spacetify.ui.playbarButton({
  label: label(),
  icon: ICON,
  onClick: () => spacetify.settings.set("enabled", !spacetify.settings.get("enabled")),
});

function refresh() {
  button.setActive(!!spacetify.settings.get("enabled"));
  button.setLabel(label());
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
