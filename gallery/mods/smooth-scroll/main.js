// Smooth Scrolling: the wheel glides.
//
// Each wheel step sets where the page should go; every frame the page
// moves a part of the way there, so steps blend into one soft movement.
// Ctrl+wheel (zoom), sideways scrolling, touchpads (they are smooth
// already) and boxes you type in are left to Spotify.

const clamp = (value, low, high, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(low, Math.min(high, number)) : fallback;
};
const speed = () => clamp(spacetify.settings.get("speed"), 50, 300, 100) / 100;
// The part of the way done each frame: 0.35 when snappy, 0.08 when very soft.
const ease = () => 0.35 - (clamp(spacetify.settings.get("smoothness"), 0, 100, 50) / 100) * 0.27;

spacetify.addStyle(`
  /* Lists that glide are drawn by the graphics card, so they stay fluid. */
  .main-view-container__scroll-node, .os-viewport, [data-overlayscrollbars-viewport] { will-change: scroll-position; }
`);

const moving = new Map(); // element → target top

function scrollerOf(start) {
  for (let node = start; node && node !== document.documentElement; node = node.parentElement) {
    if (!(node instanceof HTMLElement)) continue;
    if (node.scrollHeight <= node.clientHeight + 1) continue;
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === "auto" || overflow === "scroll" || overflow === "overlay") return node;
  }
  return null;
}

function step(element) {
  const target = moving.get(element);
  if (target === undefined) return;
  const left = target - element.scrollTop;
  if (Math.abs(left) < 0.6 || !element.isConnected) {
    if (element.isConnected) element.scrollTop = target;
    moving.delete(element);
    return;
  }
  const before = element.scrollTop;
  element.scrollTop = before + left * ease();
  // The page could not move (it reached an end): stop there.
  if (element.scrollTop === before) {
    moving.delete(element);
    return;
  }
  requestAnimationFrame(() => step(element));
}

// A touchpad sends many tiny steps; a mouse wheel sends big round ones.
const isWheel = (event) => event.deltaMode !== 0 || (Math.abs(event.deltaY) >= 50 && Number.isInteger(event.deltaY));

document.addEventListener(
  "wheel",
  (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.shiftKey || !event.deltaY) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || !isWheel(event)) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest("input, textarea, select, [contenteditable='true'], .monaco-editor")) return;
    const element = scrollerOf(target);
    if (!element) return;
    const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? element.clientHeight : 1;
    const max = element.scrollHeight - element.clientHeight;
    const from = moving.has(element) ? moving.get(element) : element.scrollTop;
    const to = Math.max(0, Math.min(max, from + event.deltaY * unit * speed()));
    // Already at an end: let the wheel go to whatever is around.
    if (to === from && !moving.has(element)) return;
    event.preventDefault();
    const wasMoving = moving.has(element);
    moving.set(element, to);
    if (!wasMoving) requestAnimationFrame(() => step(element));
  },
  { passive: false, capture: true },
);

// Grabbing the scroll bar, or a key that scrolls, takes over at once.
const cancel = () => moving.clear();
document.addEventListener("mousedown", cancel, true);
document.addEventListener("keydown", cancel, true);
