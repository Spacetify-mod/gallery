// Play After This Song: switch what plays, without cutting the song.
//
// Right-click an album, a playlist, an artist, a podcast or a song and
// choose "Play after this song". When the song playing reaches its last
// moments, what you chose starts. A button in the player bar shows it is
// planned; click it to call it off. Skipping or picking another song
// yourself also calls it off, so it never surprises you.

const KINDS = ["album", "playlist", "artist", "show", "track", "episode"];
const EARLY_MS = 350;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 2.5h9V4H1zm0 3.75h9v1.5H1zM1 10h5v1.5H1zm8.5-1.6 5.25 3.1-5.25 3.1z"/></svg>';

spacetify.addStyle(`
  #stpa-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  if (!spacetify.settings.get("notify")) return;
  let box = document.getElementById("stpa-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stpa-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3500);
}

// What is planned: { uri, name, after } where after is the song it waits for.
let planned = null;
let timer = null;
let button = null;

function showButton() {
  if (!planned) {
    if (button) button.remove();
    button = null;
    return;
  }
  const label = t(`Then: ${planned.name} (click to call it off)`, `Ensuite : ${planned.name} (clic pour annuler)`);
  if (!button) {
    button = spacetify.ui.playbarButton({ label, icon: ICON, onClick: () => cancel(true) });
    button.setActive(true);
  } else button.setLabel(label);
}

function cancel(said) {
  planned = null;
  clearTimeout(timer);
  showButton();
  if (said) toast(t("Switch called off", "Changement annulé"));
}

async function go() {
  const now = planned;
  if (!now) return;
  planned = null;
  clearTimeout(timer);
  showButton();
  try {
    await spacetify.player.playUri(now.uri);
    toast(t(`Now playing: ${now.name}`, `Lecture de : ${now.name}`));
  } catch (error) {
    spacetify.log.warn(error);
    toast(t(`${now.name} could not be played`, `Impossible de lire ${now.name}`));
  }
}

// The timer is set again at each change (pause, seek, speed), so it always
// fires just before the end of the song.
function arm() {
  clearTimeout(timer);
  if (!planned) return;
  const state = spacetify.player.state();
  if (!state || !state.track) return;
  if (state.track.uri !== planned.after) {
    // The song changed before its end: the player moved on by itself only
    // if we missed the moment; otherwise you chose another song.
    if (planned.ending) go();
    else cancel(true);
    return;
  }
  if (state.isPaused || !state.duration) return;
  const left = (state.duration - state.position) / (state.speed || 1);
  planned.ending = left < 1500;
  timer = setTimeout(go, Math.max(0, left - EARLY_MS));
}

async function nameOf(target) {
  try {
    if (target.type === "track") return (await spacetify.catalog.track(target.uri)).name;
    if (target.type === "album") return (await spacetify.catalog.album(target.uri)).name;
    if (target.type === "artist") return (await spacetify.catalog.artist(target.uri)).name;
  } catch {
    // The name is only shown: its kind will do.
  }
  const kinds = {
    playlist: t("this playlist", "cette playlist"),
    show: t("this podcast", "ce podcast"),
    episode: t("this episode", "cet épisode"),
    album: t("this album", "cet album"),
    artist: t("this artist", "cet artiste"),
    track: t("this song", "ce titre"),
  };
  return kinds[target.type];
}

// A playlist's name, from its page title when it is the page on screen.
function shownName(target) {
  if (target.type !== "playlist" && target.type !== "show") return null;
  const id = target.uri.split(":")[2];
  if (!spacetify.currentPath().includes(id)) return null;
  const title = document.querySelector('[data-testid="entityTitle"], [data-testid="adaptiveEntityTitle"]');
  return title ? title.textContent.trim() : null;
}

async function plan(target) {
  const state = spacetify.player.state();
  if (!state || !state.track) {
    await spacetify.player.playUri(target.uri);
    return;
  }
  const name = shownName(target) || (await nameOf(target));
  planned = { uri: target.uri, name, after: state.track.uri, ending: false };
  showButton();
  arm();
  toast(t(`${name} will start after this song`, `${name} démarrera après ce titre`));
}

let items = [];
function build() {
  for (const item of items) item.remove();
  items = [
    spacetify.ui.contextMenuItem({
      label: t("Play after this song", "Lire après ce titre"),
      icon: ICON,
      when: (target) => KINDS.includes(target.type) && target.uris.length === 1,
      onClick: (target) => plan(target).catch((error) => spacetify.log.warn(error)),
    }),
  ];
  showButton();
}

build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.player.ready().then(() => spacetify.player.onChange(arm), () => {});
