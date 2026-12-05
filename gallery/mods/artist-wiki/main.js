// Artist Wiki: an artist's Wikipedia page, without leaving Spotify.
//
// Wikipedia is searched in Spotify's language first, then in English, for
// the artist's name as a musician or band, so a singer called like a city
// is not mistaken for it. The summary shows over Spotify, with a link to the
// whole page. Only the artist's name is sent, to Wikipedia only.

const lang = () => String(document.documentElement.lang || "en").toLowerCase().split("-")[0];
const t = (en, fr) => (lang() === "fr" ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M.5 3.5h4v1.2h-1l2.6 6.6L7.6 7 6.2 4.7h-.9V3.5h3.9v1.2h-.8l.9 1.6.9-1.6h-.9V3.5H13v1.2h-1.1L10 8l1.4 3.3 2.7-6.6h-1V3.5h2.4v1.2h-.2l-3.6 8.8h-.6L8.9 9.5l-2.3 4h-.6L2.4 4.7H.5z"/></svg>';

spacetify.addStyle(`
  .staw { display: flex; flex-direction: column; gap: 14px; white-space: normal; }
  .staw-head { display: flex; gap: 14px; align-items: flex-start; }
  .staw-head img { width: 96px; max-height: 128px; object-fit: cover; border-radius: 6px; flex-shrink: 0; }
  .staw-head b { display: block; font-size: 18px; margin-bottom: 4px; }
  .staw-head span { color: var(--text-subdued); font-size: 13px; }
  .staw p { margin: 0; line-height: 22px; }
  .staw-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .staw-row small { color: var(--text-subdued); }
  .staw-btn { padding: 8px 16px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
`);

// Words that say a page is about someone who makes music.
const MUSIC =
  /\b(singer|rapper|band|musician|composer|songwriter|dj|disc jockey|record producer|music producer|musical (group|duo|project)|music group|boy band|girl group|chanteu\w*|rappeu\w*|musicien\w*|compositeu\w*|auteur-compositeu\w*|groupe (de|musical)|duo (de|musical)|beatmaker|producteur de musique|s[äa]nger\w*|cantante|cantor\w*|zanger\w*)\b/i;

// Names as they are compared: lowercase, no accents, no punctuation.
const plain = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

async function json(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Wikipedia answered ${response.status}`);
  return response.json();
}

// The page about this artist on one Wikipedia, or null. Its title must be
// the artist's name, maybe followed by a word in brackets ("Muse (band)"),
// and it must say it is about music: a page about someone else with the
// same name is never shown.
async function find(name, wiki) {
  const search = await json(
    `https://${wiki}.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=8&srsearch=${encodeURIComponent(name)}`,
  );
  const results = ((search.query && search.query.search) || []).filter(
    (result) => plain(result.title.replace(/\s*\([^)]*\)\s*$/, "")) === plain(name),
  );
  for (const result of results) {
    const summary = await json(`https://${wiki}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(result.title)}`).catch(() => null);
    if (!summary || summary.type === "disambiguation" || !summary.extract) continue;
    const about = `${result.title} ${summary.description || ""} ${summary.extract.slice(0, 300)}`;
    if (MUSIC.test(about)) return summary;
  }
  return null;
}

async function show(uri) {
  const box = document.createElement("div");
  box.className = "staw";
  box.textContent = t("Looking on Wikipedia…", "Recherche sur Wikipédia…");
  const popup = spacetify.ui.popup({ title: "Wikipedia", content: box, width: 620 });
  let name = "";
  try {
    name = (await spacetify.catalog.artist(uri)).name;
  } catch {
    box.textContent = t("This artist could not be read.", "Impossible de lire cet artiste.");
    return;
  }
  let page = null;
  for (const wiki of [...new Set([lang(), "en"])]) {
    page = await find(name, wiki).catch(() => null);
    if (page) break;
  }
  if (!popup.element.isConnected) return;
  box.replaceChildren();
  if (!page) {
    box.textContent = t(`Wikipedia has no page about ${name} yet.`, `Wikipédia n'a pas encore de page sur ${name}.`);
    return;
  }
  const head = document.createElement("div");
  head.className = "staw-head";
  if (page.thumbnail && page.thumbnail.source) {
    const image = document.createElement("img");
    image.src = page.thumbnail.source;
    image.alt = "";
    head.append(image);
  }
  const titles = document.createElement("div");
  const title = document.createElement("b");
  title.textContent = page.title;
  const description = document.createElement("span");
  description.textContent = page.description || "";
  titles.append(title, description);
  head.append(titles);
  const text = document.createElement("p");
  text.textContent = page.extract;
  const row = document.createElement("div");
  row.className = "staw-row";
  const source = document.createElement("small");
  source.textContent = t("From Wikipedia, under the CC BY-SA licence.", "Extrait de Wikipédia, sous licence CC BY-SA.");
  const more = document.createElement("button");
  more.className = "staw-btn";
  more.textContent = t("Read the whole page", "Lire toute la page");
  more.addEventListener("click", () => spacetify.openUrl(page.content_urls.desktop.page));
  row.append(source, more);
  box.append(head, text, row);
}

let item = null;
function build() {
  if (item) item.remove();
  item = spacetify.ui.contextMenuItem({
    label: t("Wikipedia page", "Page Wikipédia"),
    icon: ICON,
    when: (target) => target.type === "artist",
    onClick: (target) => show(target.uri),
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
