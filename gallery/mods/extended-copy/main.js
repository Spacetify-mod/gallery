// Copy Anything: what Spotify knows, ready to paste.
//
// Right-click a song (or a selection), an album, an artist, a playlist,
// a podcast or an episode, then Copy…: a small window shows every way to
// copy it, each with a preview. One click copies, one line per item.

const MAX = 200;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M5 2.5A1.5 1.5 0 0 1 6.5 1h7A1.5 1.5 0 0 1 15 2.5v8a1.5 1.5 0 0 1-1.5 1.5H12v-1.5h1.5v-8h-7V4H5zM1 5.5A1.5 1.5 0 0 1 2.5 4h7A1.5 1.5 0 0 1 11 5.5v8A1.5 1.5 0 0 1 9.5 15h-7A1.5 1.5 0 0 1 1 13.5zm1.5 0v8h7v-8z"/></svg>';

spacetify.addStyle(`
  .stec { display: grid; gap: 4px; white-space: normal; }
  .stec-count { color: var(--text-subdued); margin: 0 0 8px; }
  .stec button { display: grid; grid-template-columns: 150px 1fr; gap: 12px; align-items: baseline; width: 100%; padding: 10px 12px;
    border: 0; border-radius: 6px; background: transparent; color: var(--text-base); font: inherit; text-align: left; cursor: pointer; }
  .stec button:hover, .stec button:focus-visible { background: var(--background-tinted-highlight, rgba(255,255,255,.1)); outline: none; }
  .stec button b { font-size: 14px; }
  .stec button span { color: var(--text-subdued); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-family, inherit); }
  .stec button.stec-done b { color: var(--text-bright-accent, #1ed760); }
  #stec-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("stec-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stec-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 2500);
}

const kindOf = (uri) => uri.split(":")[1];
const idOf = (uri) => uri.split(":")[2];
const linkOf = (uri) => `https://open.spotify.com/${kindOf(uri)}/${idOf(uri)}`;
const artistsOf = (item) => (item && item.artists ? item.artists.map((artist) => artist.name).join(", ") : "");

// Everything Spotify knows about one item, or a little when that is all.
async function dataOf(uri) {
  try {
    switch (kindOf(uri)) {
      case "track":
        return await spacetify.catalog.track(uri);
      case "album": {
        const album = await spacetify.catalog.album(uri);
        return { ...album, tracks: album.tracks.map((track) => ({ uri: track.uri, name: track.name, duration: track.duration, playcount: track.playcount })) };
      }
      case "artist": {
        const artist = await spacetify.catalog.artist(uri);
        return { ...artist, topTracks: artist.topTracks.map((track) => ({ uri: track.uri, name: track.name, playcount: track.playcount })) };
      }
      case "playlist":
        return await spacetify.catalog.playlist(uri);
      default:
        return { uri };
    }
  } catch (error) {
    spacetify.log.warn(error);
    return { uri };
  }
}

// Four at a time, in order.
async function allData(uris) {
  const results = new Array(uris.length);
  let next = 0;
  const worker = async () => {
    while (next < uris.length) {
      const index = next++;
      results[index] = await dataOf(uris[index]);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return results;
}

function formats(items) {
  const kind = kindOf(items[0].uri);
  const names = items.map((item) => item.name || item.uri);
  const list = [[t("Name", "Nom"), names]];
  if (kind === "track" || kind === "album") {
    list.push([t("Artists", "Artistes"), items.map(artistsOf)]);
    list.push([t("Name – Artist", "Nom – Artiste"), items.map((item, index) => [names[index], artistsOf(item)].filter(Boolean).join(" – "))]);
  }
  if (kind === "playlist") list.push([t("Owner", "Créateur"), items.map((item) => (item.owner ? item.owner.name : ""))]);
  list.push(
    [t("Link", "Lien"), items.map((item) => linkOf(item.uri))],
    ["URI", items.map((item) => item.uri)],
    ["ID", items.map((item) => idOf(item.uri))],
    [t("Markdown link", "Lien Markdown"), items.map((item, index) => `[${names[index]}](${linkOf(item.uri)})`)],
  );
  if (kind === "track" && items.some((item) => item.date)) {
    list.push([t("Release date", "Date de sortie"), items.map((item) => (item.date ? item.date.iso : ""))]);
  }
  list.push([t("All the data (JSON)", "Toutes les données (JSON)"), [JSON.stringify(items.length === 1 ? items[0] : items, null, 2)]]);
  return list;
}

async function open(target) {
  const uris = (target.uris && target.uris.length ? [...new Set(target.uris)] : [target.uri]).slice(0, MAX);
  const box = document.createElement("div");
  box.className = "stec";
  box.textContent = t("Reading…", "Lecture…");
  const popup = spacetify.ui.popup({ title: t("Copy", "Copier"), content: box, width: 600 });
  const items = await allData(uris);
  if (!popup.element.isConnected) return;
  const rows = [];
  if (items.length > 1) {
    const count = document.createElement("p");
    count.className = "stec-count";
    count.textContent = t(`${items.length} items, one per line`, `${items.length} éléments, un par ligne`);
    rows.push(count);
  }
  for (const [label, lines] of formats(items)) {
    const text = lines.join("\n");
    const row = document.createElement("button");
    row.type = "button";
    const name = document.createElement("b");
    name.textContent = label;
    const preview = document.createElement("span");
    preview.textContent = lines[0].replace(/\s+/g, " ").slice(0, 120) + (lines.length > 1 ? " …" : "");
    row.append(name, preview);
    row.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        popup.close();
        toast(t(`Copied: ${label}`, `Copié : ${label}`));
      } catch (error) {
        spacetify.log.warn(error);
        toast(t("The clipboard refused it.", "Le presse-papiers l'a refusé."));
      }
    });
    rows.push(row);
  }
  box.replaceChildren(...rows);
  const first = box.querySelector("button");
  if (first) first.focus();
}

let item = null;
function build() {
  if (item) item.remove();
  item = spacetify.ui.contextMenuItem({
    label: t("Copy…", "Copier…"),
    icon: ICON,
    when: (target) => ["track", "album", "artist", "playlist", "show", "episode"].includes(target.type),
    onClick: open,
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
