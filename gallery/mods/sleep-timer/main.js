// Sleep Timer: the music stops by itself.
//
// The moon in the player bar opens the choices: a number of minutes, the
// end of this song, or a number of songs. Before stopping, the volume goes
// down gently, then comes back to where it was once the music is paused,
// so it is right for next time. The moon turns green while a timer runs,
// and its label says how long is left.

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6.2 1.1a.75.75 0 0 1 .2.8 5.6 5.6 0 0 0 7.7 7.7.75.75 0 0 1 1 .97A7.1 7.1 0 1 1 5.43.86a.75.75 0 0 1 .77.24zM4.6 2.9a5.6 5.6 0 1 0 8.5 8.5A7.1 7.1 0 0 1 4.6 2.9z"/><path d="M11 1h1v1h1v1h-1v1h-1V3h-1V2h1z"/></svg>';

spacetify.addStyle(`
  .stst { display: grid; gap: 16px; white-space: normal; }
  .stst-left { font-size: 40px; line-height: 48px; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
  .stst-sub { color: var(--text-subdued); text-align: center; margin-top: -12px; }
  .stst h3 { margin: 4px 0 -6px; font-size: 13px; font-weight: 700; color: var(--text-subdued); }
  .stst-grid { display: flex; flex-wrap: wrap; gap: 8px; }
  .stst-grid button, .stst-row button { border: 0; border-radius: 999px; padding: 8px 16px; cursor: pointer; font: inherit; font-size: 14px;
    background: var(--background-tinted-base, rgba(255,255,255,.07)); color: var(--text-base); }
  .stst-grid button:hover, .stst-row button:hover { background: var(--background-tinted-highlight, rgba(255,255,255,.14)); }
  .stst-row { display: flex; gap: 8px; align-items: center; }
  .stst [hidden] { display: none !important; }
  .stst-row input { width: 72px; padding: 8px 10px; border-radius: 6px; border: 1px solid var(--essential-subdued, #727272);
    background: transparent; color: var(--text-base); font: inherit; }
  .stst-row .stst-main { background: var(--text-base); color: var(--background-base); font-weight: 700; }
`);

// The running timer: until a time, until the end of a song, or for some songs.
let timer = null; // { mode: "time" | "songs", endsAt, songsLeft }
let ticker = null;
let fading = null; // { volume } while the volume goes down
let button = null;
let view = null; // the open popup's refresh function

const fadeSeconds = () => Math.max(0, Math.min(120, Number(spacetify.settings.get("fade")) || 0));

const clock = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
};

// Time left before the music stops, when it can be known.
function left() {
  if (!timer) return null;
  if (timer.mode === "time") return timer.endsAt - Date.now();
  if (timer.songsLeft > 1) return null;
  const now = spacetify.player.state();
  if (!now || !now.duration) return null;
  return now.duration - now.position;
}

function describe() {
  if (!timer) return "";
  const ms = left();
  if (timer.mode === "time") return t(`Stops in ${clock(ms)}`, `Arrêt dans ${clock(ms)}`);
  if (timer.songsLeft > 1) return t(`Stops after ${timer.songsLeft} songs`, `Arrêt après ${timer.songsLeft} titres`);
  return ms === null ? t("Stops at the end of this song", "Arrêt à la fin de ce titre") : t(`Stops at the end of this song, in ${clock(ms)}`, `Arrêt à la fin de ce titre, dans ${clock(ms)}`);
}

function paint() {
  if (button) {
    button.setActive(!!timer);
    button.setLabel(timer ? describe() : t("Sleep timer", "Minuteur de sommeil"));
  }
  if (view) view();
}

async function finish() {
  const volume = fading ? fading.volume : null;
  stop(false);
  try {
    await spacetify.player.pause();
  } catch (error) {
    spacetify.log.warn(error);
  }
  if (volume !== null) setTimeout(() => spacetify.player.setVolume(volume).catch(() => {}), 1200);
}

async function step() {
  if (!timer) return;
  const ms = left();
  const fade = fadeSeconds() * 1000;
  if (ms !== null && fade && ms <= fade && ms > 0) {
    const now = spacetify.player.state();
    if (now && now.isPlaying) {
      if (!fading) fading = { volume: await spacetify.player.getVolume().catch(() => 1) };
      spacetify.player.setVolume(fading.volume * Math.max(0, ms / fade)).catch(() => {});
    }
  }
  if (timer.mode === "time" && ms <= 0) {
    await finish();
    return;
  }
  // At the end of the last song, stop a moment before the next one starts.
  if (timer.mode === "songs" && timer.songsLeft <= 1 && ms !== null && ms <= 700) {
    const now = spacetify.player.state();
    if (now && now.isPlaying) await finish();
    return;
  }
  paint();
}

function start(next) {
  stop(true);
  timer = next;
  ticker = setInterval(step, 250);
  paint();
}

function stop(keepVolume) {
  clearInterval(ticker);
  ticker = null;
  if (fading && keepVolume) spacetify.player.setVolume(fading.volume).catch(() => {});
  fading = null;
  timer = null;
  paint();
}

const minutes = (count) => start({ mode: "time", endsAt: Date.now() + count * 60000 });
const songs = (count) => start({ mode: "songs", songsLeft: count });

function choice(text, onClick) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  element.addEventListener("click", () => {
    onClick();
    if (popup) popup.close();
  });
  return element;
}

let popup = null;
function open() {
  const box = document.createElement("div");
  box.className = "stst";
  const big = document.createElement("div");
  big.className = "stst-left";
  const sub = document.createElement("div");
  sub.className = "stst-sub";

  const times = document.createElement("div");
  times.className = "stst-grid";
  for (const count of [5, 10, 15, 30, 45, 60, 90]) {
    times.append(choice(count < 60 ? `${count} min` : count === 60 ? t("1 hour", "1 heure") : t("1 h 30", "1 h 30"), () => minutes(count)));
  }
  const ends = document.createElement("div");
  ends.className = "stst-grid";
  ends.append(choice(t("End of this song", "Fin de ce titre"), () => songs(1)));
  for (const count of [2, 3, 5, 10]) ends.append(choice(t(`${count} songs`, `${count} titres`), () => songs(count)));

  const own = document.createElement("div");
  own.className = "stst-row";
  const input = document.createElement("input");
  input.type = "number";
  input.min = "1";
  input.max = "600";
  input.value = "20";
  input.setAttribute("aria-label", t("Minutes", "Minutes"));
  own.append(input, document.createTextNode("min"), choice(t("Start", "Lancer"), () => minutes(Math.max(1, Math.min(600, Number(input.value) || 20)))));
  own.lastChild.classList.add("stst-main");

  const running = document.createElement("div");
  running.className = "stst-row";
  running.append(
    choice(t("+5 min", "+5 min"), () => {
      if (timer && timer.mode === "time") timer.endsAt += 5 * 60000;
      else minutes(5);
    }),
    choice(t("Turn off", "Arrêter le minuteur"), () => stop(true)),
  );

  const title = (text) => {
    const heading = document.createElement("h3");
    heading.textContent = text;
    return heading;
  };
  box.append(big, sub, running, title(t("Stop in", "Arrêter dans")), times, own, title(t("Stop after", "Arrêter après")), ends);

  view = () => {
    const ms = left();
    big.textContent = timer ? (ms === null ? "♪" : clock(ms)) : "–";
    sub.textContent = timer ? describe() : t("No timer running", "Aucun minuteur en cours");
    running.hidden = !timer;
  };
  view();
  popup = spacetify.ui.popup({
    title: t("Sleep timer", "Minuteur de sommeil"),
    content: box,
    width: 460,
    onClose: () => {
      view = null;
      popup = null;
    },
  });
}

function build() {
  if (button) button.remove();
  button = spacetify.ui.playbarButton({ label: t("Sleep timer", "Minuteur de sommeil"), icon: ICON, onClick: open });
  paint();
}

build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

spacetify.player.ready().then(
  () => {
    spacetify.player.onTrackChange(() => {
      if (!timer || timer.mode !== "songs") return;
      timer.songsLeft -= 1;
      // Missed the end (a skip): stop now.
      if (timer.songsLeft <= 0) finish();
      else paint();
    });
  },
  () => {},
);
