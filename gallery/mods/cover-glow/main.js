// Cover Glow: the cover lights up the panel around it.
//
// A blurred copy of the cover sits behind it, so the glow always has the
// cover's own colours, and follows it when the song changes. It breathes
// slowly while the music plays and stands still when it is paused.
// With "ambience" on, the player bar and the Now Playing panel also take
// on the cover's main colour, a little darkened so text stays readable.

const ATTR = "data-stcg";
const GLOW = "stcg-glow";
const PANEL_COVER = '#Desktop_PanelContainer_Id [data-testid="cover-art-image"]';
const BAR_COVER = '[data-testid="now-playing-bar"] [data-testid="cover-art-image"]';
const BAR = '[data-testid="now-playing-bar"]';
const PANEL = "#Desktop_PanelContainer_Id";

const setting = (name, low, high, fallback) => Math.max(low, Math.min(high, Number(spacetify.settings.get(name)) || fallback));

let style = null;
function draw() {
  if (style) style();
  const strength = setting("strength", 0, 100, 70) / 100;
  const size = setting("size", 0, 120, 30);
  style = spacetify.addStyle(`
    [${ATTR}] { position: relative; isolation: isolate; overflow: visible !important; }
    .${GLOW} { position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit;
      background-size: cover; background-position: center; transform: scale(1.08);
      filter: blur(${size}px) saturate(1.6); opacity: ${strength}; transition: background-image .6s, opacity .6s; }
    .${GLOW}.stcg-small { filter: blur(${Math.round(size / 3)}px) saturate(1.6); transform: scale(1.25); }
    @keyframes stcg-breathe { 0%, 100% { transform: scale(1.04); opacity: ${strength * 0.8}; } 50% { transform: scale(1.14); opacity: ${strength}; } }
    html[data-stcg-playing] .${GLOW}.stcg-breathe:not(.stcg-small) { animation: stcg-breathe 6s ease-in-out infinite; }
    html[data-stcg-ambience] ${BAR} { background: linear-gradient(90deg, var(--stcg-ambience) 0%, transparent 70%), var(--background-base, #000) !important;
      transition: background .8s; }
    html[data-stcg-ambience] ${PANEL} { background: linear-gradient(180deg, var(--stcg-ambience) 0%, transparent 60%), var(--background-base, #121212) !important; }
  `);
}

// The glow sits next to the cover, inside the same frame, and copies its picture.
function attach(image, small) {
  const frame = image.parentElement;
  if (!frame || frame.querySelector(`:scope > .${GLOW}`)) return;
  frame.setAttribute(ATTR, "");
  const glow = document.createElement("div");
  glow.className = `${GLOW}${small ? " stcg-small" : ""}`;
  frame.prepend(glow);
  const follow = () => {
    const src = image.currentSrc || image.src;
    if (src) glow.style.backgroundImage = `url("${src.replace(/"/g, "%22")}")`;
    glow.classList.toggle("stcg-breathe", !!spacetify.settings.get("breathe"));
    glow.hidden = small && !spacetify.settings.get("player_bar");
  };
  follow();
  new MutationObserver(follow).observe(image, { attributes: true, attributeFilter: ["src", "srcset"] });
  spacetify.settings.onChange(follow);
}

// ------------------------------------------------------------ ambience

// The cover's main colour: its pixels averaged, the grey ones counting less.
function colourOf(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 24;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, 24, 24);
        const data = context.getImageData(0, 0, 24, 24).data;
        let r = 0, g = 0, b = 0, weight = 0;
        for (let i = 0; i < data.length; i += 4) {
          const max = Math.max(data[i], data[i + 1], data[i + 2]);
          const min = Math.min(data[i], data[i + 1], data[i + 2]);
          const w = 0.15 + (max - min) / 255;
          r += data[i] * w;
          g += data[i + 1] * w;
          b += data[i + 2] * w;
          weight += w;
        }
        resolve([r / weight, g / weight, b / weight]);
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

let lastSrc = null;
async function ambience() {
  const root = document.documentElement;
  const image = document.querySelector(`${BAR_COVER}`);
  const src = image && (image.currentSrc || image.src);
  if (!spacetify.settings.get("ambience") || !src) {
    root.removeAttribute("data-stcg-ambience");
    lastSrc = null;
    return;
  }
  if (src === lastSrc) return;
  lastSrc = src;
  const colour = await colourOf(src);
  if (lastSrc !== src) return;
  if (!colour) return;
  // Darkened to at most 45 % brightness, so white text stays readable.
  const top = Math.max(...colour, 1);
  const scale = Math.min(1, 115 / top);
  const [r, g, b] = colour.map((value) => Math.round(value * scale));
  root.style.setProperty("--stcg-ambience", `rgb(${r}, ${g}, ${b})`);
  root.setAttribute("data-stcg-ambience", "");
}

draw();
spacetify.settings.onChange(draw);
spacetify.settings.onChange(ambience);
spacetify.observe(BAR_COVER, (image) => {
  ambience();
  new MutationObserver(ambience).observe(image, { attributes: true, attributeFilter: ["src", "srcset"] });
});
spacetify.observe(PANEL_COVER, (image) => attach(image, false));
spacetify.observe(BAR_COVER, (image) => attach(image, true));

spacetify.player.ready().then(
  () => {
    const playing = (state) => document.documentElement.toggleAttribute("data-stcg-playing", !!(state && state.isPlaying));
    playing(spacetify.player.state());
    spacetify.player.onChange(playing);
    // The cover of the player bar is drawn a moment after the song changes.
    spacetify.player.onTrackChange(() => {
      setTimeout(ambience, 300);
      setTimeout(ambience, 1500);
    });
  },
  () => {},
);
