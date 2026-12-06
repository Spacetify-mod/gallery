// AI Artist Blocker: real artists only.
//
// The list of AI artists is CennoxX's spotify-ai-blocker list (MIT), more
// than 10 000 artists checked by people and kept up to date on GitHub. It
// is read twice a day and kept on this computer. Their songs are skipped
// and an AI badge marks them in lists, on their page and in the player
// bar. A right-click on an artist adds it to the list, or takes it out if
// it is not AI: your choices win over the list.

const LIST = "https://raw.githubusercontent.com/CennoxX/spotify-ai-blocker/main/SpotifyAiArtists.csv";
const STORE = "spacetify:ai-artist-blocker";
const MAX_AGE = 12 * 3600 * 1000;
const BADGE = "staib-badge";
// The name at the top of an artist's page.
const TITLE = '[data-testid="adaptiveEntityTitle"], [data-testid="entityTitle"]';
const LOOP_WINDOW_MS = 8000;
const LOOP_MAX = 6;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0zm4.2 2.73L2.73 12.2A6.5 6.5 0 0 0 12.2 2.73zM8 1.5a6.5 6.5 0 0 0-6.06 8.85l8.9-8.9A6.48 6.48 0 0 0 8 1.5z"/></svg>';

spacetify.addStyle(`
  .${BADGE} { display: inline-flex; align-items: center; height: 16px; margin: 0 4px; padding: 0 5px; border-radius: 3px; vertical-align: 1px;
    background: #e5484d; color: #fff; font-size: 10px; font-weight: 800; letter-spacing: .04em; line-height: 16px; text-decoration: none; }
  .${BADGE}.staib-big { height: 26px; margin-left: 12px; padding: 0 10px; font-size: 14px; line-height: 26px; border-radius: 6px; vertical-align: middle; letter-spacing: .04em; }
  #staib-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("staib-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "staib-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3500);
}

// ------------------------------------------------------------ the list

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {};
  }
}
const saved = load();
let known = new Set(saved.ids || []);
const mine = { ai: new Set(saved.ai || []), human: new Set(saved.human || []) };

function store(extra = {}) {
  const current = load();
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...current, ai: [...mine.ai], human: [...mine.human], ...extra }));
  } catch (error) {
    spacetify.log.warn(error);
  }
}

async function refresh() {
  if (known.size && Date.now() - (saved.at || 0) < MAX_AGE) return;
  try {
    const response = await fetch(LIST, { cache: "no-cache" });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const ids = (await response.text())
      .split(/\r?\n/)
      .map((line) => line.split(",").pop().trim())
      .filter((id) => /^[A-Za-z0-9]{22}$/.test(id));
    if (ids.length > 100) {
      known = new Set(ids);
      saved.at = Date.now();
      store({ ids, at: saved.at });
      spacetify.log.info(`${ids.length} AI artists in the list`);
      paintAll();
      const now = spacetify.player.state();
      if (now) check(now.track);
    }
  } catch (error) {
    spacetify.log.warn("The list could not be read, the last one is kept:", error);
  }
}

const idOf = (uri) => String(uri || "").split(":").pop();
const isAi = (id) => !mine.human.has(id) && (mine.ai.has(id) || known.has(id));

// ------------------------------------------------------------ skipping

let skips = [];
let lastSkipped = null;

async function check(track) {
  if (!track || track.type !== "track" || !spacetify.settings.get("skip")) return;
  const ai = track.artists.filter((artist) => isAi(idOf(artist.uri)));
  if (!ai.length) return;
  const state = spacetify.player.state();
  if (!state || !state.track || state.track.uri !== track.uri) return;
  const context = state.context && state.context.uri;
  if (!context || context === track.uri) return;
  if (spacetify.settings.get("liked")) {
    const [liked] = await spacetify.library.contains(track.uri).catch(() => [false]);
    if (liked) return;
  }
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
    toast(t("Every song here is by an AI artist: paused.", "Tous les titres ici sont d'artistes IA : mis en pause."));
    return;
  }
  skips.push(now);
  await spacetify.player.next().catch(() => spacetify.player.pause().catch(() => {}));
  if (spacetify.settings.get("notify")) {
    toast(t(`« ${track.name} » skipped: ${ai[0].name} is an AI artist`, `« ${track.name} » passé : ${ai[0].name} est un artiste IA`));
  }
}

// ------------------------------------------------------------ badges

function badge(big) {
  const tag = document.createElement("span");
  tag.className = `${BADGE}${big ? " staib-big" : ""}`;
  tag.textContent = t("AI", "IA");
  tag.title = t("Artist made by AI", "Artiste créé par IA");
  return tag;
}

function paintLink(link) {
  const match = (link.getAttribute("href") || "").match(/\/artist\/([A-Za-z0-9]{22})/);
  const next = link.nextElementSibling;
  const has = next && next.classList.contains(BADGE);
  const want = !!(match && spacetify.settings.get("badge") && isAi(match[1]));
  if (want && !has) link.after(badge(false));
  if (!want && has) next.remove();
}

function paintPage() {
  const path = spacetify.currentPath();
  const match = path.match(/^\/artist\/([A-Za-z0-9]{22})/);
  const title = document.querySelector(TITLE);
  const old = document.querySelector(`.${BADGE}.staib-big`);
  const want = !!(match && title && spacetify.settings.get("badge") && isAi(match[1]));
  if (old && (!want || !title || !title.contains(old))) old.remove();
  // Inside the name itself, so it sits on the same line.
  if (want && !title.querySelector(`.${BADGE}`)) (title.querySelector("h1, span") || title).append(badge(true));
}

function paintAll() {
  for (const link of document.querySelectorAll('a[href*="/artist/"]')) paintLink(link);
  paintPage();
}

const LINKS = '[data-testid="tracklist-row"] a[href*="/artist/"], [data-testid="now-playing-widget-v2"] a[href*="/artist/"], [data-testid="context-item-info-artist"]';
spacetify.observe(LINKS, (link) => paintLink(link));
spacetify.observe(TITLE, () => paintPage());
spacetify.onNavigate(() => setTimeout(paintPage, 300));
setInterval(paintPage, 2000);

// ------------------------------------------------------------ menu

let items = [];
function build() {
  for (const item of items) item.remove();
  items = [
    spacetify.ui.contextMenuItem({
      label: t("This is an AI artist", "C'est un artiste IA"),
      icon: ICON,
      when: (target) => target.type === "artist" && !isAi(idOf(target.uri)),
      onClick: (target) => {
        const id = idOf(target.uri);
        mine.human.delete(id);
        mine.ai.add(id);
        store();
        paintAll();
        toast(t("Marked as an AI artist: its songs will be skipped", "Marqué comme artiste IA : ses titres seront passés"));
      },
    }),
    spacetify.ui.contextMenuItem({
      label: t("This is not an AI artist", "Ce n'est pas un artiste IA"),
      icon: ICON,
      when: (target) => target.type === "artist" && isAi(idOf(target.uri)),
      onClick: (target) => {
        const id = idOf(target.uri);
        mine.ai.delete(id);
        mine.human.add(id);
        store();
        paintAll();
        toast(t("This artist will not be skipped any more", "Cet artiste ne sera plus passé"));
      },
    }),
  ];
}

build();
new MutationObserver(() => {
  build();
  for (const tag of document.querySelectorAll(`.${BADGE}`)) tag.remove();
  paintAll();
}).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.settings.onChange(() => {
  paintAll();
  const now = spacetify.player.state();
  if (now) check(now.track);
});

refresh();
setInterval(refresh, 60 * 60 * 1000);
spacetify.player.ready().then(() => {
  spacetify.player.onTrackChange(check);
  const now = spacetify.player.state();
  if (now) check(now.track);
}, () => {});
