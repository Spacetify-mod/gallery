// Pixel Art: covers and pictures drawn in big pixels.
//
// An SVG filter keeps one dot of colour every few pixels and spreads it
// over its square, so pictures become pixel art without being downloaded
// again. The size of the pixels, which pictures change and the palette are
// settings; the button in the player bar switches it on and off.

const FILTER = "stpx-filter";
const COVERS = [
  'img[src*="i.scdn.co/image"]',
  'img[src*="mosaic.scdn.co"]',
  'img[src*="image-cdn"]',
  'img[src*="spotifycdn.com"]',
  'img[src*="pickasso"]',
];

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 1h4v4H1zm5 0h4v4H6zm5 0h4v4h-4zM1 6h4v4H1zm10 0h4v4h-4zM1 11h4v4H1zm5 0h4v4H6zm5 0h4v4h-4z" opacity=".55"/><path d="M6 6h4v4H6z"/></svg>';

const size = () => Math.max(3, Math.min(40, Math.round(Number(spacetify.settings.get("size")) || 8)));

// Each colour channel kept to a few steps: 4 per channel gives 64 colours.
const PALETTES = {
  original: "",
  retro: `<feComponentTransfer>
      <feFuncR type="discrete" tableValues="0 .33 .67 1"/>
      <feFuncG type="discrete" tableValues="0 .33 .67 1"/>
      <feFuncB type="discrete" tableValues="0 .33 .67 1"/>
    </feComponentTransfer>`,
  "gameboy": `<feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer>
      <feFuncR type="discrete" tableValues=".06 .19 .55 .61"/>
      <feFuncG type="discrete" tableValues=".22 .38 .67 .74"/>
      <feFuncB type="discrete" tableValues=".06 .19 .06 .06"/>
    </feComponentTransfer>`,
};

let holder = null;
function drawFilter() {
  const step = size();
  const palette = PALETTES[spacetify.settings.get("palette")] || "";
  if (!holder) {
    holder = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    holder.setAttribute("aria-hidden", "true");
    holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    document.body.appendChild(holder);
  }
  // One dot every `step` pixels, kept from the picture, then grown into a square.
  holder.innerHTML = `<filter id="${FILTER}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
    <feFlood x="${Math.floor(step / 2)}" y="${Math.floor(step / 2)}" width="1" height="1"/>
    <feComposite width="${step}" height="${step}"/>
    <feTile result="dots"/>
    <feComposite in="SourceGraphic" in2="dots" operator="in"/>
    <feMorphology operator="dilate" radius="${Math.ceil(step / 2)}"/>
    ${palette}
  </filter>`;
}

let style = null;
function apply() {
  if (style) style();
  style = null;
  const on = !!spacetify.settings.get("on");
  if (button) button.setActive(on);
  if (!on) return;
  drawFilter();
  const targets = spacetify.settings.get("where") === "everything" ? ["img"] : COVERS;
  style = spacetify.addStyle(`
    ${targets.join(", ")} { filter: url("#${FILTER}") !important; image-rendering: pixelated; }
  `);
}

let button = null;
function build() {
  if (button) button.remove();
  button = null;
  if (spacetify.settings.get("button")) {
    button = spacetify.ui.playbarButton({
      label: t("Pixel art", "Pixel art"),
      icon: ICON,
      onClick: () => spacetify.settings.set("on", !spacetify.settings.get("on")),
    });
  }
  apply();
}

build();
spacetify.settings.onChange((name) => (name === "button" ? build() : apply()));
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
