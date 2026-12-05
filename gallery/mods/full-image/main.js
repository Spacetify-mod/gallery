// Full-size Image: every picture at its real size.
//
// Covers are asked in the largest size Spotify keeps (often 2000 pixels and
// more, not the 640 it shows), artists with their portrait and their
// gallery. The picture opens over Spotify; it can be opened in the browser
// or its address copied.

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M2.5 2A1.5 1.5 0 0 0 1 3.5v9A1.5 1.5 0 0 0 2.5 14h11a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 13.5 2zm0 1.5h11v6.4l-3-3-3.5 3.5-2-2-2.5 2.5zM5 5a1.25 1.25 0 1 0 0 2.5A1.25 1.25 0 0 0 5 5z"/></svg>';

spacetify.addStyle(`
  .stfi { display: flex; flex-direction: column; gap: 12px; white-space: normal; }
  .stfi-main { display: block; width: 100%; max-height: 62vh; object-fit: contain; border-radius: 6px; background: #000; }
  .stfi-thumbs { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; }
  .stfi-thumbs img { width: 56px; height: 56px; object-fit: cover; border-radius: 4px; cursor: pointer; opacity: .6; border: 2px solid transparent; }
  .stfi-thumbs img[aria-current="true"] { opacity: 1; border-color: var(--essential-bright-accent, #1ed760); }
  .stfi-row { display: flex; gap: 8px; align-items: center; }
  .stfi-row span { flex: 1; color: var(--text-subdued); font-size: 12px; }
  .stfi-btn { padding: 8px 16px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
  .stfi-btn.stfi-quiet { background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
`);

// Spotify's covers: the same picture exists in a larger file.
const LARGER = [
  [/ab67616d0000(?:b273|1e02|4851)/, "ab67616d000082c1"],
  [/ab6761610000(?:e5eb|5174|f178)/, "ab6761610000e5eb"],
];
const largest = (url) => {
  if (!url) return null;
  for (const [pattern, size] of LARGER) if (pattern.test(url)) return url.replace(pattern, size);
  return url;
};

async function pictures(uri) {
  const kind = uri.split(":")[1];
  if (kind === "track") {
    const track = await spacetify.catalog.track(uri);
    return { name: track.name, urls: [track.image] };
  }
  if (kind === "album") {
    const album = await spacetify.catalog.album(uri);
    return { name: album.name, urls: [album.image] };
  }
  if (kind === "artist") {
    const artist = await spacetify.catalog.artist(uri);
    return { name: artist.name, urls: [artist.image, artist.header, ...artist.gallery] };
  }
  if (kind === "playlist") {
    const playlist = await spacetify.catalog.playlist(uri);
    return { name: playlist.name, urls: [playlist.image] };
  }
  return { name: "", urls: [] };
}

async function show(uri) {
  const box = document.createElement("div");
  box.className = "stfi";
  box.textContent = t("Looking for the picture…", "Recherche de l'image…");
  const popup = spacetify.ui.popup({ title: t("Picture", "Image"), content: box, width: 760 });
  let found;
  try {
    found = await pictures(uri);
  } catch {
    found = { name: "", urls: [] };
  }
  const urls = [...new Set(found.urls.filter(Boolean).map((url) => largest(String(url).replace(/^spotify:image:/, "https://i.scdn.co/image/"))))];
  if (!popup.element.isConnected) return;
  box.replaceChildren();
  if (!urls.length) {
    box.textContent = t("This one has no picture.", "Il n'a pas d'image.");
    return;
  }
  const main = document.createElement("img");
  main.className = "stfi-main";
  main.alt = found.name;
  const row = document.createElement("div");
  row.className = "stfi-row";
  const size = document.createElement("span");
  const open = document.createElement("button");
  open.className = "stfi-btn";
  open.textContent = t("Open in the browser", "Ouvrir dans le navigateur");
  const copy = document.createElement("button");
  copy.className = "stfi-btn stfi-quiet";
  copy.textContent = t("Copy the link", "Copier le lien");
  row.append(size, copy, open);
  const thumbs = document.createElement("div");
  thumbs.className = "stfi-thumbs";
  let current = urls[0];
  const pick = (url) => {
    current = url;
    size.textContent = "";
    main.src = url;
    for (const thumb of thumbs.children) thumb.setAttribute("aria-current", String(thumb.dataset.url === url));
  };
  main.addEventListener("load", () => {
    size.textContent = `${main.naturalWidth} × ${main.naturalHeight} px`;
  });
  // A larger file that does not exist falls back to the one Spotify gave.
  main.addEventListener("error", () => {
    const original = found.urls.find((url) => url && largest(url) === current && url !== current);
    if (original) main.src = original;
  });
  if (urls.length > 1) {
    for (const url of urls) {
      const thumb = document.createElement("img");
      thumb.src = url;
      thumb.alt = "";
      thumb.dataset.url = url;
      thumb.addEventListener("click", () => pick(url));
      thumbs.append(thumb);
    }
  }
  open.addEventListener("click", () => spacetify.openUrl(main.currentSrc || current));
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(main.currentSrc || current);
      copy.textContent = t("Copied!", "Copié !");
    } catch {
      copy.textContent = t("Copy failed", "Copie impossible");
    }
  });
  box.append(main);
  if (urls.length > 1) box.append(thumbs);
  box.append(row);
  pick(urls[0]);
}

let item = null;
function build() {
  if (item) item.remove();
  item = spacetify.ui.contextMenuItem({
    label: t("Show the picture", "Voir l'image"),
    icon: ICON,
    when: (target) => ["track", "album", "artist", "playlist"].includes(target.type),
    onClick: (target) => show(target.uri),
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
