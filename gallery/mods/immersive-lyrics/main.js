// Immersive Lyrics: the words, big, on the music.
//
// Spotify's own lyrics, shown large over the cover of the song, blurred
// and slowly turning. The line being sung is lit up word by word: with the
// timing of each syllable when Spotify has it, otherwise spread over the
// line by the length of its words. Long breaks show three breathing dots.
// Click a line to go there; scroll to read ahead, it comes back by itself.
// The page opens from the player bar or with Ctrl+Alt+L; full screen hides
// the rest of Spotify (Escape leaves it).

const LEAD_MS = 120;
const BREAK_MS = 5000;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 3h8v1.5H1zm0 3.5h6V8H1zm0 3.5h5v1.5H1zm11.5-9 .9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9zM11 8.5h1.5v4.6A2 2 0 1 1 11 11.2z"/></svg>';
const FULL =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 1h5v1.5H2.5V6H1zm9 0h5v5h-1.5V2.5H10zM1 10h1.5v3.5H6V15H1zm13.5 0H15v5h-5v-1.5h3.5z"/></svg>';

spacetify.addStyle(`
  .stil { position: absolute; inset: 0; overflow: hidden; color: #fff; background: #111; display: flex; flex-direction: column; }
  .stil.stil-full { position: fixed; z-index: 2147481200; }
  .stil-bg { position: absolute; inset: -30%; pointer-events: none; }
  .stil-bg img { position: absolute; width: 70%; aspect-ratio: 1; object-fit: cover; filter: blur(70px) saturate(1.7) brightness(.75); opacity: .9; }
  .stil-bg img:nth-child(1) { left: 0; top: 0; }
  .stil-bg img:nth-child(2) { right: 0; bottom: 0; transform: rotate(180deg); }
  .stil.stil-move .stil-bg { animation: stil-turn 60s linear infinite; }
  @keyframes stil-turn { to { transform: rotate(360deg); } }
  .stil::after { content: ""; position: absolute; inset: 0; background: rgba(0,0,0,.28); pointer-events: none; }
  .stil-head { position: relative; z-index: 1; display: flex; align-items: center; gap: 14px; padding: 20px 28px 8px; }
  .stil-head img { width: 56px; height: 56px; border-radius: 6px; box-shadow: 0 6px 18px rgba(0,0,0,.4); object-fit: cover; }
  .stil-head b { display: block; font-size: 18px; }
  .stil-head span { opacity: .75; font-size: 14px; }
  .stil-head > div { flex: 1; min-width: 0; }
  .stil-head b, .stil-head span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stil-icon { width: 36px; height: 36px; border: 0; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
    background: rgba(255,255,255,.12); color: #fff; }
  .stil-icon:hover { background: rgba(255,255,255,.22); }
  .stil-view { position: relative; z-index: 1; flex: 1; overflow: hidden;
    mask-image: linear-gradient(transparent, #000 12%, #000 80%, transparent); }
  .stil-list { padding: 0 8vw 60vh; transition: transform .55s cubic-bezier(.2,.7,.2,1); will-change: transform; }
  .stil-line { margin: 0 0 .55em; font-weight: 800; line-height: 1.22; letter-spacing: -.01em; cursor: pointer;
    transform-origin: left center; transition: opacity .4s, filter .4s, transform .4s; opacity: .42; filter: blur(1.2px); transform: scale(.96); }
  .stil-line:hover { opacity: .75; filter: none; }
  .stil-line.stil-now { opacity: 1; filter: none; transform: none; }
  .stil-line.stil-done { opacity: .5; }
  .stil-word { --p: 0; color: transparent; -webkit-background-clip: text; background-clip: text;
    background-image: linear-gradient(90deg, #fff calc(var(--p) * (100% + .35em) - .35em), rgba(255,255,255,.45) calc(var(--p) * (100% + .35em))); }
  .stil-done .stil-word { --p: 1; }
  .stil-line.stil-static { cursor: default; opacity: .95; filter: none; transform: none; }
  .stil-static .stil-word { --p: 1; }
  .stil-break { display: flex; gap: .3em; height: .9em; align-items: center; margin-bottom: .55em; opacity: 0; transition: opacity .4s; }
  .stil-break.stil-now { opacity: 1; }
  .stil-break i { width: .28em; height: .28em; border-radius: 50%; background: #fff; opacity: calc(.3 + var(--d, 0) * .7);
    transform: scale(calc(.8 + var(--d, 0) * .4)); }
  .stil-say { position: relative; z-index: 1; padding: 30vh 8vw; font-size: 28px; font-weight: 700; opacity: .8; }
  .stil-from { position: absolute; z-index: 1; right: 20px; bottom: 12px; font-size: 11px; opacity: .55; }
`);

// ------------------------------------------------------------ timing

let lyrics = null;
let lines = [];
let now = { position: 0, isPlaying: false, at: Date.now() };
const position = () => now.position + (now.isPlaying ? Date.now() - now.at : 0) + LEAD_MS;

// Words with a start and an end: from the syllables when Spotify gives
// them, otherwise shared out by length over the time the line is sung.
function timed(line, end) {
  if (line.syllables && line.syllables.length && line.syllables.some((part) => part.text)) {
    return line.syllables.map((part) => ({ text: part.text, start: part.start, end: part.end || part.start + 300 }));
  }
  const pieces = line.text.split(/(\s+)/).filter((piece) => piece.length);
  const letters = pieces.reduce((sum, piece) => sum + (/\s/.test(piece) ? 0 : piece.length), 0) || 1;
  const span = Math.min(end - line.start, 700 + letters * 95);
  let at = line.start;
  return pieces.map((piece) => {
    if (/\s/.test(piece)) return { text: piece, start: at, end: at };
    const length = (piece.length / letters) * span;
    const word = { text: piece, start: at, end: at + length };
    at += length;
    return word;
  });
}

function prepare(found) {
  lyrics = found;
  lines = [];
  if (!found || !found.lines.length) return;
  const all = found.lines.filter((line) => line.text.trim() && line.text.trim() !== "♪");
  all.forEach((line, index) => {
    const next = all[index + 1];
    const end = line.end || (next ? next.start : line.start + 6000);
    if (index === 0 && line.start > BREAK_MS && found.sync !== "none") lines.push({ pause: true, start: 0, end: line.start });
    lines.push({ text: line.text, start: line.start, end, words: found.sync === "none" ? null : timed(line, end) });
    if (next && found.sync !== "none" && next.start - end > BREAK_MS) lines.push({ pause: true, start: end, end: next.start });
  });
}

// ------------------------------------------------------------ the stage

let stage = null;
let parts = null;
let full = false;
let escape = null;
let follow = true;
let followTimer = null;
let offset = 0;
let shownIndex = -2;

function build() {
  const root = document.createElement("div");
  root.className = "stil";
  const bg = document.createElement("div");
  bg.className = "stil-bg";
  const head = document.createElement("div");
  head.className = "stil-head";
  const cover = document.createElement("img");
  cover.alt = "";
  const words = document.createElement("div");
  const title = document.createElement("b");
  const by = document.createElement("span");
  words.append(title, by);
  const fullButton = document.createElement("button");
  fullButton.className = "stil-icon";
  fullButton.innerHTML = FULL;
  fullButton.addEventListener("click", () => setFull(!full));
  head.append(cover, words, fullButton);
  const view = document.createElement("div");
  view.className = "stil-view";
  const list = document.createElement("div");
  list.className = "stil-list";
  view.append(list);
  const from = document.createElement("div");
  from.className = "stil-from";
  root.append(bg, head, view, from);
  view.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      follow = false;
      offset = Math.max(0, offset + event.deltaY);
      list.style.transform = `translateY(${-offset}px)`;
      clearTimeout(followTimer);
      followTimer = setTimeout(() => {
        follow = true;
        shownIndex = -2;
      }, 3500);
    },
    { passive: false },
  );
  return { root, bg, cover, title, by, view, list, from, fullButton };
}

function setFull(on) {
  if (!stage) return;
  full = on;
  stage.root.classList.toggle("stil-full", on);
  stage.fullButton.setAttribute("aria-label", on ? t("Leave full screen", "Quitter le plein écran") : t("Full screen", "Plein écran"));
  stage.fullButton.title = stage.fullButton.getAttribute("aria-label");
  if (on && stage.root.parentElement !== document.body) {
    stage.home = stage.root.parentElement;
    document.body.append(stage.root);
  } else if (!on && stage.home && stage.home.isConnected) {
    stage.home.append(stage.root);
  }
  if (on && !escape) escape = spacetify.keyboard.add("escape", () => setFull(false));
  if (!on && escape) {
    escape();
    escape = null;
  }
  shownIndex = -2;
}

function fill() {
  if (!stage) return;
  const state = spacetify.player.state();
  const track = state && state.track;
  stage.title.textContent = track ? track.name : "";
  stage.by.textContent = track ? track.artists.map((artist) => artist.name).join(", ") : "";
  stage.cover.src = (track && track.image) || "";
  stage.cover.style.visibility = track && track.image ? "visible" : "hidden";
  stage.bg.replaceChildren();
  if (track && track.image) {
    for (let copy = 0; copy < 2; copy++) {
      const image = document.createElement("img");
      image.src = track.image;
      image.alt = "";
      stage.bg.append(image);
    }
  }
  stage.root.classList.toggle("stil-move", !!spacetify.settings.get("motion"));
  stage.root.style.fontSize = `${Math.max(20, Math.min(64, Math.round(Number(spacetify.settings.get("size")) || 34)))}px`;
  stage.list.replaceChildren();
  stage.list.style.transform = "translateY(0)";
  offset = 0;
  shownIndex = -2;
  stage.from.textContent = lyrics && lyrics.provider ? t(`Lyrics by ${lyrics.provider}`, `Paroles : ${lyrics.provider}`) : "";
  if (!lines.length) {
    const say = document.createElement("div");
    say.className = "stil-say";
    say.textContent = !track
      ? t("Play a song to see its lyrics.", "Lance un titre pour voir ses paroles.")
      : lyrics === undefined
        ? t("Looking for the lyrics…", "Recherche des paroles…")
        : t("Spotify has no lyrics for this song.", "Spotify n'a pas les paroles de ce titre.");
    stage.list.append(say);
    return;
  }
  for (const line of lines) {
    if (line.pause) {
      line.element = document.createElement("div");
      line.element.className = "stil-break";
      line.dots = [0, 1, 2].map(() => document.createElement("i"));
      line.element.append(...line.dots);
    } else {
      line.element = document.createElement("div");
      line.element.className = line.words ? "stil-line" : "stil-line stil-static";
      for (const word of line.words || [{ text: line.text }]) {
        word.element = document.createElement("span");
        word.element.className = "stil-word";
        word.element.textContent = word.text;
        line.element.append(word.element);
      }
      if (line.words) line.element.addEventListener("click", () => spacetify.player.seek(line.start).catch(() => {}));
    }
    stage.list.append(line.element);
  }
}

function frame() {
  if (!stage || !stage.root.isConnected) return;
  requestAnimationFrame(frame);
  if (!lines.length || !lines[0].words && !lines[0].pause) return;
  const at = position();
  let index = -1;
  for (let i = 0; i < lines.length; i++) if (lines[i].start <= at) index = i;
  if (index !== shownIndex) {
    lines.forEach((line, i) => {
      line.element.classList.toggle("stil-now", i === index);
      line.element.classList.toggle("stil-done", i < index);
      if (line.words && i !== index) for (const word of line.words) word.element.style.removeProperty("--p");
    });
    shownIndex = index;
    if (follow) {
      const target = index >= 0 ? lines[index].element : lines[0].element;
      offset = Math.max(0, target.offsetTop - stage.view.clientHeight * 0.32);
      stage.list.style.transform = `translateY(${-offset}px)`;
    }
  }
  const line = lines[index];
  if (!line) return;
  if (line.pause) {
    const left = (at - line.start) / Math.max(1, line.end - line.start);
    line.dots.forEach((dot, i) => dot.style.setProperty("--d", String(Math.max(0, Math.min(1, left * 3 - i)))));
    return;
  }
  for (const word of line.words) {
    const p = word.end <= word.start ? (at >= word.start ? 1 : 0) : Math.max(0, Math.min(1, (at - word.start) / (word.end - word.start)));
    word.element.style.setProperty("--p", p.toFixed(3));
  }
}

// ------------------------------------------------------------ the song

let asked = null;
async function load(track) {
  const uri = track && track.type === "track" ? track.uri : null;
  asked = uri;
  lyrics = undefined;
  lines = [];
  fill();
  if (!uri) return;
  const found = await spacetify.catalog.lyrics(uri).catch(() => null);
  if (asked !== uri) return;
  prepare(found);
  if (!found) lyrics = null;
  fill();
}

const page = spacetify.ui.page({
  render(container) {
    stage = build();
    container.append(stage.root);
    const state = spacetify.player.state();
    if (state) now = { position: state.position, isPlaying: state.isPlaying, at: Date.now() };
    load(state && state.track);
    requestAnimationFrame(frame);
    return () => {
      if (full) setFull(false);
      stage.root.remove();
      stage = null;
    };
  },
});

spacetify.player.ready().then(
  () => {
    spacetify.player.onChange((state) => {
      now = state ? { position: state.position, isPlaying: state.isPlaying, at: Date.now() } : now;
    });
    spacetify.player.onTrackChange((track) => {
      if (stage) load(track);
    });
  },
  () => {},
);

const toggle = () => (page.isOpen ? history.back() : page.open());
spacetify.keyboard.add("ctrl+alt+l", toggle);

let button = null;
function make() {
  if (button) button.remove();
  button = spacetify.ui.playbarButton({ label: t("Immersive lyrics", "Paroles immersives"), icon: ICON, onClick: toggle });
}
make();
new MutationObserver(make).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.settings.onChange(() => stage && fill());
