// Desk Cat: Neko, the little cat that chases the mouse.
//
// The classic Neko runs after the pointer, sits down when it catches it,
// scratches, yawns and falls asleep when the pointer stays still, and
// scratches the edge of the window when it is pushed against it. It never
// catches clicks, rests while Spotify is in the background, and stays put
// for people who ask their computer for less motion.
//
// The cat's pictures are oneko.gif from oneko.js (github.com/adryd325/oneko.js),
// under this licence:
//
// Copyright (c) 2022 adryd
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

const SPRITE =
  "data:image/gif;base64," +
  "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" +
  "aX3JCXqvpJzN6ZzUUAAAOw==";

const ID = "stdc-neko";
const STORE = "spacetify:desk-cat";
const CELL = 32;
const TICK_MS = 100;

// Where each picture is on the sheet, in cells from the top left.
const POSES = {
  idle: [[3, 3]],
  alert: [[7, 3]],
  tired: [[3, 2]],
  sleeping: [[2, 0], [2, 1]],
  scratchSelf: [[5, 0], [6, 0], [7, 0]],
  scratchWallN: [[0, 0], [0, 1]],
  scratchWallS: [[7, 1], [6, 2]],
  scratchWallE: [[2, 2], [2, 3]],
  scratchWallW: [[4, 0], [4, 1]],
  N: [[1, 2], [1, 3]],
  NE: [[0, 2], [0, 3]],
  E: [[3, 0], [3, 1]],
  SE: [[5, 1], [5, 2]],
  S: [[6, 3], [7, 2]],
  SW: [[5, 3], [6, 1]],
  W: [[4, 2], [4, 3]],
  NW: [[1, 0], [1, 1]],
};

const size = () => Math.max(32, Math.min(96, Math.round(Number(spacetify.settings.get("size")) || 32)));
const still = window.matchMedia("(prefers-reduced-motion: reduce)");

spacetify.addStyle(`
  #${ID} { position: fixed; left: 0; top: 0; z-index: 2147481000; pointer-events: none; image-rendering: pixelated;
    background-image: url("${SPRITE}"); background-repeat: no-repeat; will-change: transform; }
`);

const neko = document.createElement("div");
neko.id = ID;
neko.setAttribute("aria-hidden", "true");

// The cat starts where it was left.
const kept = (() => {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "null");
  } catch {
    return null;
  }
})();
let x = kept && Number.isFinite(kept.x) ? kept.x : 64;
let y = kept && Number.isFinite(kept.y) ? kept.y : window.innerHeight - 140;
let mouseX = x;
let mouseY = y;
let frame = 0;
let idleTime = 0;
let idleAnimation = null;
let idleFrame = 0;

document.addEventListener(
  "mousemove",
  (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
  },
  { passive: true, capture: true },
);
window.addEventListener("beforeunload", () => {
  try {
    localStorage.setItem(STORE, JSON.stringify({ x: Math.round(x), y: Math.round(y) }));
  } catch {
    // Only the next start forgets where it was.
  }
});

function show(pose, step) {
  const frames = POSES[pose];
  const [column, row] = frames[step % frames.length];
  const scale = size() / CELL;
  neko.style.width = neko.style.height = `${size()}px`;
  neko.style.backgroundSize = `${256 * scale}px ${128 * scale}px`;
  neko.style.backgroundPosition = `${-column * size()}px ${-row * size()}px`;
  neko.style.transform = `translate(${Math.round(x - size() / 2)}px, ${Math.round(y - size() / 2)}px)`;
}

function rest() {
  idleTime += 1;
  // Now and then, a little something to do: about every twenty seconds.
  if (idleTime > 10 && idleAnimation === null && Math.random() < 1 / 200) {
    const choices = ["sleeping", "scratchSelf"];
    const edge = size();
    if (x < edge) choices.push("scratchWallW");
    if (y < edge) choices.push("scratchWallN");
    if (x > window.innerWidth - edge) choices.push("scratchWallE");
    if (y > window.innerHeight - edge) choices.push("scratchWallS");
    idleAnimation = choices[Math.floor(Math.random() * choices.length)];
  }
  if (idleAnimation === "sleeping") {
    if (idleFrame < 8) show("tired", 0);
    else show("sleeping", Math.floor(idleFrame / 4));
    if (idleFrame > 192) idleAnimation = null;
  } else if (idleAnimation) {
    show(idleAnimation, idleFrame);
    if (idleFrame > 9) idleAnimation = null;
  } else {
    show("idle", 0);
    idleFrame = 0;
    return;
  }
  idleFrame = idleAnimation ? idleFrame + 1 : 0;
}

function tick() {
  if (document.hidden) return;
  if (!neko.isConnected) document.body.append(neko);
  if (still.matches) {
    show("sleeping", 0);
    return;
  }
  frame += 1;
  const speed = size() * 0.31;
  const dx = x - mouseX;
  const dy = y - mouseY;
  const distance = Math.hypot(dx, dy);
  if (distance < speed || distance < size() * 1.5) {
    rest();
    return;
  }
  idleAnimation = null;
  idleFrame = 0;
  // Woken up: a surprised look before running.
  if (idleTime > 1) {
    show("alert", 0);
    idleTime = Math.min(idleTime, 7) - 1;
    return;
  }
  let direction = dy / distance > 0.5 ? "N" : dy / distance < -0.5 ? "S" : "";
  direction += dx / distance > 0.5 ? "W" : dx / distance < -0.5 ? "E" : "";
  x -= (dx / distance) * speed;
  y -= (dy / distance) * speed;
  x = Math.min(Math.max(size() / 2, x), window.innerWidth - size() / 2);
  y = Math.min(Math.max(size() / 2, y), window.innerHeight - size() / 2);
  show(direction || "idle", frame);
}

setInterval(tick, TICK_MS);
