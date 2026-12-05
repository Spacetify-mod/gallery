// Gamepad: Spotify from the couch.
//
// Any controller the computer knows works (Xbox, PlayStation, Switch and
// others), with the standard layout:
//   D-pad          move between the things on screen
//   A              open or press what is highlighted (play/pause if none)
//   B              go back
//   X              play / pause          Y      like the song
//   LB / RB        previous / next song  LT/RT  volume down / up
//   left stick     scroll                right stick  move in the song
//   Start          search                View   show this help
// Nothing runs while no controller is plugged in.

const FOCUS = "stgp-focus";
const DEAD = 0.25;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  .${FOCUS} { outline: 3px solid var(--essential-bright-accent, #1ed760) !important; outline-offset: 2px; border-radius: 4px; }
  #stgp-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
  .stgp-help { display: grid; grid-template-columns: auto 1fr; gap: 8px 18px; white-space: normal; }
  .stgp-help b { font-weight: 700; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("stgp-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stgp-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 2200);
}

// ------------------------------------------------------------ moving around

const CAN_FOCUS = 'a[href], button:not([disabled]), input:not([disabled]), [role="button"], [role="row"], [role="tab"], [role="menuitem"], [tabindex="0"]';
let current = null;

const visible = (element) => {
  const box = element.getBoundingClientRect();
  if (box.width < 4 || box.height < 4) return null;
  if (box.bottom < 0 || box.right < 0 || box.top > window.innerHeight || box.left > window.innerWidth) return null;
  const style = getComputedStyle(element);
  if (style.visibility === "hidden" || style.opacity === "0") return null;
  return box;
};

function highlight(element) {
  if (current) current.classList.remove(FOCUS);
  current = element;
  if (!element) return;
  element.classList.add(FOCUS);
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

// The closest thing in that direction, favouring things in line.
function move(dx, dy) {
  const popup = document.querySelector('[role="dialog"], [data-testid="context-menu"]');
  const scope = popup || document;
  if (current && (!current.isConnected || (popup && !popup.contains(current)))) highlight(null);
  const from = current && visible(current);
  const all = [...scope.querySelectorAll(CAN_FOCUS)].filter((element) => element !== current && !element.closest(`#stgp-toast`));
  if (!from) {
    const first = all.find((element) => visible(element) && element.closest("main, #main-view, [role=dialog], [data-testid=context-menu]")) || all.find(visible);
    highlight(first || null);
    return;
  }
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const element of all) {
    const box = visible(element);
    if (!box || element.contains(current) || current.contains(element)) continue;
    const ex = box.left + box.width / 2;
    const ey = box.top + box.height / 2;
    const along = (ex - cx) * dx + (ey - cy) * dy;
    if (along <= 4) continue;
    const across = Math.abs((ex - cx) * dy) + Math.abs((ey - cy) * dx);
    const score = along + across * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = element;
    }
  }
  if (best) highlight(best);
}

function press() {
  if (current && current.isConnected) {
    current.click();
    if (current.getAttribute("role") === "row") current.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  } else {
    spacetify.player.togglePlay();
  }
}

// ------------------------------------------------------------ actions

async function like() {
  const now = spacetify.player.state();
  const track = now && now.track;
  if (!track || track.type !== "track") return;
  const [liked] = await spacetify.library.contains([track.uri]);
  if (liked) await spacetify.library.unsave([track.uri]);
  else await spacetify.library.save([track.uri]);
  toast(liked ? t("Removed from Liked Songs", "Retiré des titres likés") : t("Added to Liked Songs", "Ajouté aux titres likés"));
}

async function volume(by) {
  const level = Math.max(0, Math.min(1, (await spacetify.player.getVolume()) + by));
  await spacetify.player.setVolume(level);
  toast(`${t("Volume", "Volume")} ${Math.round(level * 100)} %`);
}

function help() {
  const box = document.createElement("div");
  box.className = "stgp-help";
  const lines = [
    [t("D-pad", "Croix"), t("move between the things on screen", "se déplacer à l'écran")],
    ["A", t("open or press what is highlighted", "ouvrir ou appuyer sur ce qui est entouré")],
    ["B", t("go back", "revenir en arrière")],
    ["X", t("play / pause", "lecture / pause")],
    ["Y", t("like the song playing", "liker le titre en cours")],
    [t("LB / RB", "LB / RB"), t("previous / next song", "titre précédent / suivant")],
    [t("LT / RT", "LT / RT"), t("volume down / up", "baisser / monter le volume")],
    [t("Left stick", "Stick gauche"), t("scroll", "faire défiler")],
    [t("Right stick", "Stick droit"), t("move in the song", "avancer ou reculer dans le titre")],
    ["Start", t("search", "rechercher")],
  ];
  for (const [button, action] of lines) {
    const name = document.createElement("b");
    name.textContent = button;
    const text = document.createElement("span");
    text.textContent = action;
    box.append(name, text);
  }
  spacetify.ui.popup({ title: t("Controller", "Manette"), content: box, width: 460 });
}

function back() {
  const popup = document.querySelector('[role="dialog"], [data-testid="context-menu"]');
  if (popup) {
    document.activeElement && document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return;
  }
  history.back();
}

// Standard layout button numbers.
const ACTIONS = {
  0: () => (spacetify.settings.get("swap") ? back() : press()),
  1: () => (spacetify.settings.get("swap") ? press() : back()),
  2: () => spacetify.player.togglePlay(),
  3: () => like(),
  4: () => spacetify.player.previous(),
  5: () => spacetify.player.next(),
  6: () => volume(-0.05),
  7: () => volume(0.05),
  8: () => help(),
  9: () => spacetify.navigate("/search"),
  12: () => move(0, -1),
  13: () => move(0, 1),
  14: () => move(-1, 0),
  15: () => move(1, 0),
};
const REPEATS = new Set([6, 7, 12, 13, 14, 15]);

// ------------------------------------------------------------ reading the pad

const held = new Map();
let running = false;
let seekWait = 0;

function scroller() {
  const main = document.querySelector("#main-view, .main-view-container");
  if (!main) return null;
  for (const node of main.querySelectorAll("*")) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight + 10) return node;
  }
  return null;
}
let scrollNode = null;

function loop() {
  const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean);
  if (!pads.length) {
    running = false;
    return;
  }
  requestAnimationFrame(loop);
  if (!document.hasFocus()) return;
  const now = Date.now();
  for (const pad of pads) {
    pad.buttons.forEach((button, index) => {
      const key = `${pad.index}:${index}`;
      const down = button.pressed || button.value > 0.5;
      const since = held.get(key);
      if (!down) {
        held.delete(key);
        return;
      }
      const action = ACTIONS[index];
      if (!action) return;
      if (since === undefined) {
        held.set(key, now + 380);
        Promise.resolve(action()).catch((error) => spacetify.log.warn(error));
      } else if (REPEATS.has(index) && now >= since) {
        held.set(key, now + 110);
        Promise.resolve(action()).catch((error) => spacetify.log.warn(error));
      }
    });
    const [lx = 0, ly = 0, rx = 0] = pad.axes;
    if (Math.abs(ly) > DEAD || Math.abs(lx) > DEAD) {
      if (!scrollNode || !scrollNode.isConnected) scrollNode = scroller();
      if (scrollNode) scrollNode.scrollBy({ top: ly * 26, left: 0 });
    }
    if (Math.abs(rx) > 0.5 && now >= seekWait) {
      seekWait = now + 250;
      const state = spacetify.player.state();
      if (state && state.duration) {
        const to = Math.max(0, Math.min(state.duration - 1000, state.position + Math.sign(rx) * 5000));
        spacetify.player.seek(to).catch(() => {});
      }
    }
  }
}

function start() {
  if (running) return;
  running = true;
  requestAnimationFrame(loop);
}

window.addEventListener("gamepadconnected", (event) => {
  toast(t(`Controller connected: press View for help`, `Manette connectée : appuie sur View pour l'aide`));
  spacetify.log.info(`gamepad: ${event.gamepad.id}`);
  start();
});
window.addEventListener("gamepaddisconnected", () => toast(t("Controller disconnected", "Manette déconnectée")));
if (navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)) start();
