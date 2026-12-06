// Made For You: your mixes, one click away.
//
// Spotify hides its "Made For You" page deep in the home page. A crown in
// the top bar (and Ctrl+Shift+M) opens it: Daily Mixes, Discover Weekly,
// Release Radar, Daylist and the other mixes made for this account. The
// crown turns green while the page is open.

const SECTION = "spotify:section:0JQ5DAUnp4wcj0bCb3wh3P";
const PATH = `/section/${SECTION.split(":")[2]}`;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.56 3.27a.5.5 0 0 1 .88 0l2.95 5.6a1 1 0 0 0 1.52.29l4.28-3.66a.5.5 0 0 1 .8.52l-2.83 10.25a1 1 0 0 1-.96.73H5.81a1 1 0 0 1-.96-.73L2.02 6.02a.5.5 0 0 1 .8-.52l4.28 3.66a1 1 0 0 0 1.52-.3z"/><path d="M5 21h14"/></svg>';

const open = () => spacetify.navigate(SECTION);

let button = null;
let stopKey = null;
function build() {
  if (button) button.remove();
  if (stopKey) stopKey();
  stopKey = null;
  button = spacetify.ui.topbarButton({ label: t("Made For You", "Conçu pour vous"), icon: ICON, onClick: open });
  if (spacetify.settings.get("shortcut")) stopKey = spacetify.keyboard.add("ctrl+shift+m", open);
  mark();
}

function mark() {
  if (button) button.setActive(spacetify.currentPath().startsWith(PATH));
}

build();
spacetify.settings.onChange(build);
spacetify.onNavigate(mark);
setInterval(mark, 1500);
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
