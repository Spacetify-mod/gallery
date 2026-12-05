// Immersive View: only the music.
//
// The button in the top bar, F11 or Ctrl + Shift + I hide the parts chosen
// in the settings; Escape, F11 or the small button in the corner bring them
// back. Nothing is removed from Spotify: the parts are only hidden.

const STORE = "spacetify:immersive-view";
const EXIT_ID = "stiv-exit";
const ATTR = "data-stiv";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1.5 1.5H6V3H3v3H1.5zm8.5 0h4.5V6H13V3h-3zM1.5 10H3v3h3v1.5H1.5zm11.5 0h1.5v4.5H10V13h3z"/></svg>';
const EXIT_ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M4.5 1.5H6V6H1.5V4.5h3zm5.5 0h1.5v3h3V6H10zM1.5 10H6v4.5H4.5v-3h-3zm8.5 0h4.5v1.5h-3v3H10z"/></svg>';

// The bar with the search, which took the top bar's place in recent versions.
const NAV = '[data-testid="global-nav-bar"]';

const PARTS = {
  topbar: '[data-testid="topbar"]',
  left: "#Desktop_LeftSidebar_Id",
  right: "#Desktop_PanelContainer_Id",
  player: '[data-testid="now-playing-bar"]',
};

// Hidden parts give their room to the music: the layout's columns follow.
spacetify.addStyle(`
  html[${ATTR}~="topbar"] ${PARTS.topbar} { visibility: hidden !important; pointer-events: none !important; }
  html[${ATTR}~="topbar"] ${NAV} { display: none !important; }
  html[${ATTR}~="left"] ${PARTS.left},
  html[${ATTR}~="right"] ${PARTS.right} { display: none !important; }
  html[${ATTR}~="player"] ${PARTS.player} { display: none !important; }
  html[${ATTR}~="left"] #main-view, html[${ATTR}~="right"] #main-view { grid-column: 1 / -1 !important; }
  #${EXIT_ID} { position: fixed; z-index: 2147481500; top: 10px; right: 10px; width: 32px; height: 32px; border: 0;
    border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; opacity: .25;
    background: var(--background-elevated-base); color: var(--text-base); transition: opacity .2s; -webkit-app-region: no-drag; }
  #${EXIT_ID}:hover, #${EXIT_ID}:focus-visible { opacity: 1; }
`);

let on = false;

function remembered() {
  try {
    return localStorage.getItem(STORE) === "on";
  } catch {
    return false;
  }
}

function apply() {
  const parts = on ? Object.keys(PARTS).filter((part) => spacetify.settings.get(part)) : [];
  if (parts.length) document.documentElement.setAttribute(ATTR, parts.join(" "));
  else document.documentElement.removeAttribute(ATTR);
  spacetify.window.setControlsVisible(!(on && spacetify.settings.get("window_buttons"))).catch(() => {});
  let exit = document.getElementById(EXIT_ID);
  if (on && !exit) {
    exit = document.createElement("button");
    exit.id = EXIT_ID;
    exit.innerHTML = EXIT_ICON;
    exit.addEventListener("click", () => set(false));
    document.body.appendChild(exit);
  }
  if (!on && exit) exit.remove();
  if (exit) {
    exit.title = t("Leave immersive view (Esc)", "Quitter la vue immersive (Échap)");
    exit.setAttribute("aria-label", exit.title);
  }
  if (on && !escape) escape = spacetify.keyboard.add("escape", () => set(false));
  if (!on && escape) {
    escape();
    escape = null;
  }
  button.setActive(on);
  button.setLabel(on ? t("Immersive View: on", "Vue immersive : activée") : t("Immersive View", "Vue immersive"));
  // Spotify sizes its pages when the window changes size: tell it the room changed.
  requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
}

function set(value) {
  on = value;
  try {
    localStorage.setItem(STORE, on ? "on" : "off");
  } catch {
    // Only the next start forgets it.
  }
  apply();
}

const button = spacetify.ui.topbarButton({
  label: t("Immersive View", "Vue immersive"),
  icon: ICON,
  onClick: () => set(!on),
});

spacetify.keyboard.add("f11", () => set(!on));
spacetify.keyboard.add("ctrl+shift+i", () => set(!on));
// Escape is only taken while the view is on: Spotify needs it otherwise.
let escape = null;

on = spacetify.settings.get("remember") && remembered();
apply();
spacetify.settings.onChange(apply);
new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
