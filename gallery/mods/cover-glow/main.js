// Cover Glow: the cover lights up the panel around it.
//
// A blurred copy of the cover sits behind it, so the glow always has the
// cover's own colours, and follows it when the song changes. It breathes
// slowly while the music plays and stands still when it is paused.

const ATTR = "data-stcg";
const GLOW = "stcg-glow";
const PANEL_COVER = '#Desktop_PanelContainer_Id [data-testid="cover-art-image"]';
const BAR_COVER = '[data-testid="now-playing-bar"] [data-testid="cover-art-image"]';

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

draw();
spacetify.settings.onChange(draw);
spacetify.observe(PANEL_COVER, (image) => attach(image, false));
spacetify.observe(BAR_COVER, (image) => attach(image, true));

spacetify.player.ready().then(
  () => {
    const playing = (state) => document.documentElement.toggleAttribute("data-stcg-playing", !!(state && state.isPlaying));
    playing(spacetify.player.state());
    spacetify.player.onChange(playing);
  },
  () => {},
);
