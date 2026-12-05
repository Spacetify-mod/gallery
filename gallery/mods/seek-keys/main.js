// Seek Keys: move through the song with the keyboard.
//
// 1 to 9 jump to 10 % to 90 % of the song and 0 to its start; the left and
// right arrows go back or forward a few seconds (Shift for three times as
// far). A small bubble shows where you landed. Keys typed in a text field
// are left alone.

const BUBBLE_ID = "stsk-bubble";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  #${BUBBLE_ID} { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-radius: 999px;
    background: var(--background-elevated-highlight); color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4);
    font-size: 14px; font-variant-numeric: tabular-nums; pointer-events: none; }
  #${BUBBLE_ID} .stsk-bar { width: 120px; height: 4px; border-radius: 2px; background: var(--background-tinted-highlight, rgba(255,255,255,.2)); overflow: hidden; }
  #${BUBBLE_ID} .stsk-fill { height: 100%; background: var(--essential-bright-accent, #1ed760); }
`);

const time = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

let bubbleTimer = null;
function bubble(position, duration) {
  let box = document.getElementById(BUBBLE_ID);
  if (!box) {
    box = document.createElement("div");
    box.id = BUBBLE_ID;
    box.setAttribute("role", "status");
    box.innerHTML = '<span class="stsk-time"></span><div class="stsk-bar"><div class="stsk-fill"></div></div>';
    document.body.appendChild(box);
  }
  box.querySelector(".stsk-time").textContent = `${time(position)} / ${time(duration)}`;
  box.querySelector(".stsk-fill").style.width = `${duration ? Math.round((position / duration) * 100) : 0}%`;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => box.remove(), 1200);
}

async function seekTo(position) {
  const now = spacetify.player.state();
  if (!now || !now.track || !now.duration) return;
  const target = Math.max(0, Math.min(now.duration - 500, Math.round(position)));
  await spacetify.player.seek(target);
  bubble(target, now.duration);
}

function jump(fraction) {
  const now = spacetify.player.state();
  if (now && now.track) seekTo(now.duration * fraction);
}

function move(direction, times) {
  const now = spacetify.player.state();
  if (!now || !now.track) return;
  const step = Math.max(1, Math.min(600, Number(spacetify.settings.get("step")) || 10));
  seekTo(now.position + direction * step * times * 1000);
}

// Keys turned off in the settings are given back to Spotify.
let stops = [];
function bind() {
  for (const stop of stops) stop();
  stops = [];
  if (spacetify.settings.get("digits")) {
    for (let digit = 0; digit <= 9; digit++) stops.push(spacetify.keyboard.add(String(digit), () => jump(digit / 10)));
  }
  if (spacetify.settings.get("arrows")) {
    stops.push(spacetify.keyboard.add("arrowleft", () => move(-1, 1)));
    stops.push(spacetify.keyboard.add("arrowright", () => move(1, 1)));
    stops.push(spacetify.keyboard.add("shift+arrowleft", () => move(-1, 3)));
    stops.push(spacetify.keyboard.add("shift+arrowright", () => move(1, 3)));
  }
}
bind();
spacetify.settings.onChange(bind);

spacetify.player.ready().catch(() => {
  spacetify.log.warn(t("The player was not found: the keys wait for it.", "Le lecteur est introuvable : les touches l'attendent."));
});
