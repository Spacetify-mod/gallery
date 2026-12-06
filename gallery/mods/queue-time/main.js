// Queue Time: how long until the music runs out.
//
// At the top of the queue panel: the time left in the song playing, the
// songs you queued and the rest of the album or playlist, and the time of
// day it all ends. Without shuffle the whole album or playlist is counted,
// not just the part Spotify shows in the queue.

const PANEL = "#queue-panel";
const LINE = "stqt-line";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8z"/><path d="M7.25 3.5h1.5v4.19l2.78 2.78-1.06 1.06-3.22-3.22z"/></svg>';

spacetify.addStyle(`
  .${LINE} { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin: 4px 16px 12px; padding: 10px 12px;
    border-radius: 8px; background: var(--background-tinted-base, rgba(255,255,255,.07)); font-size: 13px; color: var(--text-subdued); }
  .${LINE} b { color: var(--text-base); font-size: 15px; font-variant-numeric: tabular-nums; }
`);

const lang = () => document.documentElement.lang || undefined;

function duration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(minutes / 60);
  if (!hours) return `${minutes} min`;
  return `${hours} h ${String(minutes % 60).padStart(2, "0")}`;
}

const sum = (tracks) => tracks.reduce((total, track) => total + (track.duration || 0), 0);

// Albums and playlists read once, then kept a few minutes.
const lists = new Map();
async function tracksOf(uri) {
  const kept = lists.get(uri);
  if (kept && Date.now() - kept.at < 5 * 60000) return kept.tracks;
  const tracks = await spacetify.library.tracks(uri);
  lists.set(uri, { at: Date.now(), tracks });
  return tracks;
}

const readable = (uri) => /^spotify:(playlist|album):/.test(uri || "") || /collection/.test(uri || "");

// Milliseconds left, and whether that is everything or only what Spotify shows.
async function remaining() {
  const now = spacetify.player.state();
  if (!now || !now.track) return null;
  const queue = await spacetify.player.queue();
  let total = Math.max(0, now.duration - now.position) + sum(queue.queued);
  let exact = true;
  if (spacetify.settings.get("count") !== "queued") {
    const context = now.context && now.context.uri;
    let counted = false;
    if (!now.shuffle && readable(context)) {
      try {
        const tracks = await tracksOf(context.includes("collection") ? "spotify:collection:tracks" : context);
        const index = tracks.findIndex((track) => track.uri === now.track.uri);
        if (index >= 0) {
          total += sum(tracks.slice(index + 1));
          counted = true;
        }
      } catch {
        // Count what the queue shows then.
      }
    }
    if (!counted) {
      total += sum(queue.next);
      exact = queue.next.length < 40;
    }
  }
  return { total, exact, playing: now.isPlaying };
}

function words(result) {
  const end = new Date(Date.now() + result.total).toLocaleTimeString(lang(), { hour: "numeric", minute: "2-digit" });
  const left = `${result.exact ? "" : "+ "}${duration(result.total)}`;
  return { left, end: result.playing ? t(`ends around ${end}`, `fin vers ${end}`) : t("paused", "en pause") };
}

let button = null;
let busy = false;
async function update() {
  if (busy) return;
  const panel = document.querySelector(PANEL);
  if (!panel && !button) return;
  busy = true;
  try {
    const result = await remaining();
    if (panel) {
      let line = panel.querySelector(`.${LINE}`);
      if (!line) {
        line = document.createElement("div");
        line.className = LINE;
        panel.prepend(line);
      }
      if (!result) line.textContent = t("Nothing in the queue", "Rien dans la file d'attente");
      else {
        const { left, end } = words(result);
        const big = document.createElement("b");
        big.textContent = left;
        line.replaceChildren(big, document.createTextNode(`${t("left", "restantes")} · ${end}`));
      }
    }
    if (button) {
      if (!result) button.setLabel(t("Queue time", "Durée de la file"));
      else {
        const { left, end } = words(result);
        button.setLabel(`${t("Queue", "File d'attente")} : ${left} · ${end}`);
      }
    }
  } catch (error) {
    spacetify.log.warn(error);
  } finally {
    busy = false;
  }
}

function build() {
  if (button) button.remove();
  button = null;
  if (spacetify.settings.get("button")) {
    button = spacetify.ui.playbarButton({
      label: t("Queue time", "Durée de la file"),
      icon: ICON,
      onClick: () => {
        const open = document.querySelector('[data-testid="control-button-queue"]');
        if (open && !document.querySelector(PANEL)) open.click();
      },
    });
  }
  update();
}

spacetify.observe(PANEL, () => update());
spacetify.settings.onChange(() => {
  lists.clear();
  build();
});
spacetify.player.ready().then(
  () => {
    build();
    // Spotify reports the position often: once every few seconds is enough,
    // except when the song or the pause changes.
    let last = "";
    let at = 0;
    spacetify.player.onChange((now) => {
      const key = now && now.track ? `${now.track.uri}|${now.isPlaying}|${now.shuffle}` : "";
      if (key === last && Date.now() - at < 5000) return;
      last = key;
      at = Date.now();
      update();
    });
    setInterval(update, 15000);
  },
  () => {},
);
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
