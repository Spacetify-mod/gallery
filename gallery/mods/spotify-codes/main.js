// Spotify Codes: the scannable code of anything, as on mobile.
//
// Right-click a song, an album, a playlist, an artist, a podcast or an
// episode, then Spotify Code. The code is drawn by Spotify's own code
// service, on a card in the colour of the cover; the Spotify app on a
// phone opens it with its camera. It can be saved as a picture, copied, or
// its link copied.

const CODES = "https://scannables.scdn.co/uri/plain/png";
const KINDS = ["track", "album", "playlist", "artist", "episode", "show"];

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="0" y="5" width="1.6" height="6" rx=".8"/><rect x="2.9" y="1" width="1.6" height="14" rx=".8"/><rect x="5.8" y="3.5" width="1.6" height="9" rx=".8"/><rect x="8.7" y="6" width="1.6" height="4" rx=".8"/><rect x="11.5" y="2" width="1.6" height="12" rx=".8"/><rect x="14.4" y="5" width="1.6" height="6" rx=".8"/></svg>';

spacetify.addStyle(`
  .stsc { display: grid; gap: 18px; justify-items: center; white-space: normal; }
  .stsc-card { width: 100%; border-radius: 12px; overflow: hidden; box-shadow: 0 8px 32px rgba(0,0,0,.45); background: var(--stsc-bg, #121212); }
  .stsc-cover { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; }
  .stsc-code { display: block; width: 100%; aspect-ratio: 4; }
  .stsc-name { text-align: center; }
  .stsc-name b { display: block; font-size: 16px; }
  .stsc-name span { color: var(--text-subdued); font-size: 13px; }
  .stsc-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .stsc-actions button { border: 0; border-radius: 999px; padding: 8px 18px; cursor: pointer; font: inherit; font-weight: 700; font-size: 14px;
    background: var(--background-tinted-base, rgba(255,255,255,.07)); color: var(--text-base); }
  .stsc-actions button:first-child { background: var(--text-base); color: var(--background-base); }
  .stsc-actions button:hover { transform: scale(1.03); }
  .stsc-help { color: var(--text-subdued); font-size: 12px; text-align: center; }
`);

const hex = (r, g, b) => [r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("");
const light = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b > 150;

// A colour as three numbers, from any CSS colour.
function rgbOf(css) {
  const probe = document.createElement("span");
  probe.style.color = css;
  document.body.appendChild(probe);
  const found = getComputedStyle(probe).color.match(/[\d.]+/g) || ["18", "18", "18"];
  probe.remove();
  return found.slice(0, 3).map(Number);
}

// The main colour of a cover: the average of its saturated pixels, darkened
// enough for the white bars to read well.
async function coverColour(src) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 24;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, 24, 24);
  const data = context.getImageData(0, 0, 24, 24).data;
  let r = 0, g = 0, b = 0, weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    const w = 1 + (max - min) / 16;
    r += data[i] * w;
    g += data[i + 1] * w;
    b += data[i + 2] * w;
    weight += w;
  }
  const scale = Math.min(1, 150 / Math.max(1, (0.299 * r + 0.587 * g + 0.114 * b) / weight));
  return [(r / weight) * scale, (g / weight) * scale, (b / weight) * scale];
}

// What the item is called, and its picture.
async function describe(uri) {
  const kind = uri.split(":")[1];
  try {
    if (kind === "track") {
      const track = await spacetify.catalog.track(uri);
      return { name: track.name, by: track.artists.map((artist) => artist.name).join(", "), image: track.image };
    }
    if (kind === "album") {
      const album = await spacetify.catalog.album(uri);
      return { name: album.name, by: album.artists.map((artist) => artist.name).join(", "), image: album.image };
    }
    if (kind === "artist") {
      const artist = await spacetify.catalog.artist(uri);
      return { name: artist.name, by: t("Artist", "Artiste"), image: artist.image };
    }
    if (kind === "playlist") {
      const playlist = await spacetify.catalog.playlist(uri);
      return { name: playlist.name, by: playlist.owner ? playlist.owner.name : "", image: playlist.image };
    }
  } catch (error) {
    spacetify.log.warn(error);
  }
  return { name: "", by: "", image: null };
}

async function colours(image) {
  const style = spacetify.settings.get("style");
  if (style === "black") return { bg: [0, 0, 0], bars: "white" };
  if (style === "white") return { bg: [255, 255, 255], bars: "black" };
  if (style === "cover" && image) {
    try {
      return { bg: await coverColour(image), bars: "white" };
    } catch {
      // The theme's colour then.
    }
  }
  const bg = rgbOf("var(--background-elevated-base, #282828)");
  return { bg, bars: light(...bg) ? "black" : "white" };
}

const linkOf = (uri) => `https://open.spotify.com/${uri.split(":").slice(1).join("/")}`;

function button(text, onClick) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  element.addEventListener("click", onClick);
  return element;
}

async function show(uri) {
  const box = document.createElement("div");
  box.className = "stsc";
  box.textContent = t("Drawing the code…", "Dessin du code…");
  const popup = spacetify.ui.popup({ title: t("Spotify Code", "Code Spotify"), content: box, width: 400 });
  const about = await describe(uri);
  const { bg, bars } = await colours(about.image);
  if (!popup.element.isConnected) return;
  const codeUrl = `${CODES}/${hex(...bg)}/${bars}/640/${uri}`;

  const card = document.createElement("div");
  card.className = "stsc-card";
  card.style.setProperty("--stsc-bg", `rgb(${bg.map(Math.round).join(",")})`);
  if (about.image) {
    const cover = document.createElement("img");
    cover.className = "stsc-cover";
    cover.src = about.image;
    cover.alt = "";
    card.append(cover);
  }
  const code = document.createElement("img");
  code.className = "stsc-code";
  code.src = codeUrl;
  code.alt = t("Spotify Code", "Code Spotify");
  card.append(code);

  const name = document.createElement("div");
  name.className = "stsc-name";
  if (about.name) {
    const title = document.createElement("b");
    title.textContent = about.name;
    const by = document.createElement("span");
    by.textContent = about.by;
    name.append(title, by);
  }

  const actions = document.createElement("div");
  actions.className = "stsc-actions";
  const saved = (element, text) => {
    const before = element.textContent;
    element.textContent = text;
    setTimeout(() => (element.textContent = before), 1600);
  };
  const picture = async () => (await fetch(codeUrl)).blob();
  actions.append(
    button(t("Save picture", "Enregistrer l'image"), async (event) => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await picture());
      link.download = `${(about.name || uri.split(":")[2]).replace(/[\\/:*?"<>|]+/g, " ").trim()} - Spotify Code.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      saved(event.currentTarget, t("Saved", "Enregistrée"));
    }),
    button(t("Copy picture", "Copier l'image"), async (event) => {
      const target = event.currentTarget;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": await picture() })]);
        saved(target, t("Copied", "Copiée"));
      } catch {
        await navigator.clipboard.writeText(codeUrl);
        saved(target, t("Link copied", "Lien copié"));
      }
    }),
    button(t("Copy link", "Copier le lien"), async (event) => {
      await navigator.clipboard.writeText(linkOf(uri));
      saved(event.currentTarget, t("Copied", "Copié"));
    }),
  );

  const help = document.createElement("p");
  help.className = "stsc-help";
  help.textContent = t(
    "On your phone: Spotify → Search → the camera icon, then point it at the code.",
    "Sur ton téléphone : Spotify → Rechercher → l'icône d'appareil photo, puis vise le code.",
  );
  box.replaceChildren(card, name, actions, help);
}

let pieces = [];
function build() {
  for (const piece of pieces) piece.remove();
  pieces = [
    spacetify.ui.contextMenuItem({
      label: t("Spotify Code", "Code Spotify"),
      icon: ICON,
      when: (target) => KINDS.includes(target.type) && (!target.uris || target.uris.length <= 1),
      onClick: (target) => show(target.uri),
    }),
  ];
  if (spacetify.settings.get("button")) {
    pieces.push(
      spacetify.ui.playbarButton({
        label: t("Spotify Code", "Code Spotify"),
        icon: ICON,
        onClick: () => {
          const now = spacetify.player.state();
          if (now && now.track) show(now.track.uri);
        },
      }),
    );
  }
}

build();
spacetify.settings.onChange(build);
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
