// Go to Song: find the song playing in its list.
//
// The button in the player bar, or Ctrl+Shift+G, opens the playlist, album
// or Liked Songs the song is playing from, scrolls down to it and lights it
// up. Spotify only draws the rows on screen, so the list is scrolled to
// where the song should be, then searched around, then read from the top.
// When the song plays from nowhere in particular, its album opens.

const ROW = '[data-testid="tracklist-row"]';
const FLASH = "stgs-flash";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 1a5 5 0 0 1 5 5c0 3.5-5 9-5 9S3 9.5 3 6a5 5 0 0 1 5-5zm0 2.8A2.2 2.2 0 1 0 8 8.2a2.2 2.2 0 0 0 0-4.4z"/></svg>';

spacetify.addStyle(`
  @keyframes stgs-glow { 0%, 100% { background: transparent; } 25%, 75% { background: rgba(255,255,255,.16); } }
  ${ROW}.${FLASH} { animation: stgs-glow 1.2s ease 2; border-radius: 4px; }
  #stgs-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("stgs-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stgs-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3000);
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const idOf = (uri) => String(uri).split(":").pop();

// Where a list lives in Spotify, or null for lists that have no page.
function pathOf(uri) {
  const parts = String(uri || "").split(":");
  if (parts[1] === "playlist") return `/playlist/${parts[2]}`;
  if (parts[1] === "album") return `/album/${parts[2]}`;
  if (parts[1] === "user" && parts[3] === "collection") return "/collection/tracks";
  if (parts[1] === "collection") return "/collection/tracks";
  return null;
}

// The song of a row: from its link on playlists; albums have no link on
// their songs, so from the data Spotify drew the row with.
function trackIdOf(row) {
  const link = row.querySelector('a[href*="/track/"]');
  const found = link && link.getAttribute("href").match(/\/track\/([A-Za-z0-9]+)/);
  if (found) return found[1];
  const key = Object.keys(row).find((name) => name.startsWith("__reactFiber"));
  for (let fiber = key && row[key], depth = 0; fiber && depth < 12; fiber = fiber.return, depth++) {
    const props = fiber.memoizedProps;
    if (props && typeof props.uri === "string" && props.uri.startsWith("spotify:track:")) return props.uri.split(":")[2];
  }
  return null;
}

const rowOf = (trackId) => [...document.querySelectorAll(ROW)].find((row) => trackIdOf(row) === trackId) || null;

// The element that scrolls the list.
function scrollerOf(element) {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

// The position of a row in the list, from 0, as Spotify numbers it.
const indexOf = (row) => {
  const holder = row.closest("[aria-rowindex]");
  return holder ? Number(holder.getAttribute("aria-rowindex")) - 2 : NaN;
};

// Scrolls so the row at this position is drawn, measuring from the rows
// on screen, a few times since Spotify draws as it goes.
async function scrollNear(scroller, index) {
  for (let tries = 0; tries < 6; tries++) {
    const rows = [...document.querySelectorAll(ROW)];
    const seen = rows.find((row) => Number.isFinite(indexOf(row)));
    if (!seen) return;
    const height = seen.getBoundingClientRect().height || 56;
    const off = (index - indexOf(seen)) * height;
    const top = seen.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += top + off - scroller.clientHeight / 3;
    await frames();
    await pause(90);
    const now = rows.length ? [...document.querySelectorAll(ROW)].map(indexOf).filter(Number.isFinite) : [];
    if (now.length && Math.min(...now) <= index && Math.max(...now) >= index) return;
  }
}

async function find(trackId, guess) {
  let row = rowOf(trackId);
  if (row) return row;
  const first = document.querySelector(ROW);
  const scroller = first && scrollerOf(first);
  if (!scroller) return null;
  if (guess >= 0) {
    await scrollNear(scroller, guess);
    row = rowOf(trackId);
    if (row) return row;
    // A sorted or filtered list: look a little around.
    const start = scroller.scrollTop;
    for (const step of [-1, 1, -2, 2]) {
      scroller.scrollTop = start + step * scroller.clientHeight * 0.8;
      await frames();
      await pause(90);
      row = rowOf(trackId);
      if (row) return row;
    }
  }
  // Read the whole list from the top.
  scroller.scrollTop = 0;
  for (let steps = 0; steps < 600; steps++) {
    await frames();
    await pause(70);
    row = rowOf(trackId);
    if (row) return row;
    const before = scroller.scrollTop;
    scroller.scrollTop += scroller.clientHeight * 0.85;
    if (scroller.scrollTop === before) break;
  }
  return null;
}

let busy = false;
async function go() {
  if (busy) return;
  const now = spacetify.player.state();
  const track = now && now.track;
  if (!track) {
    toast(t("Nothing is playing.", "Rien n'est en lecture."));
    return;
  }
  busy = true;
  try {
    const contextUri = now.context && now.context.uri;
    let listUri = pathOf(contextUri) ? contextUri : track.album && track.album.uri;
    const path = pathOf(listUri);
    if (!path) {
      toast(t("This song has no list to go to.", "Ce titre n'a pas de liste où aller."));
      return;
    }
    if (spacetify.currentPath() !== path) spacetify.navigate(path);
    await spacetify.waitFor(ROW, { timeout: 8000 });
    await pause(250);
    let guess = -1;
    const listed = await spacetify.library.tracks(listUri.includes(":collection") ? "spotify:collection" : listUri).catch(() => null);
    if (listed) guess = listed.findIndex((item) => item.uri === track.uri);
    const row = await find(idOf(track.uri), guess);
    if (!row) {
      toast(t("The song is not in this list any more.", "Le titre n'est plus dans cette liste."));
      return;
    }
    row.scrollIntoView({ block: "center" });
    row.classList.remove(FLASH);
    void row.offsetWidth;
    row.classList.add(FLASH);
    setTimeout(() => row.classList.remove(FLASH), 2600);
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("The list did not open.", "La liste ne s'est pas ouverte."));
  } finally {
    busy = false;
  }
}

spacetify.keyboard.add("ctrl+shift+g", go);

let button = null;
function build() {
  if (button) button.remove();
  button = null;
  if (!spacetify.settings.get("button")) return;
  button = spacetify.ui.playbarButton({ label: t("Go to the song playing", "Aller au titre en cours"), icon: ICON, onClick: go });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.settings.onChange(build);
