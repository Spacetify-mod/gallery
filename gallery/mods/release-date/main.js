// Full Release Date: "12 November 1987" instead of "1987".
//
// The date is Spotify's own, as precise as it knows it: when it only knows
// the year or the month, that is what shows. It is written in Spotify's
// language. The year Spotify shows stays in the page, hidden, so nothing
// breaks if Spotify redraws it.

const DATE = '[data-testid="album-page"] [data-testid="release-date"]';
const MARK = "stfd-date";

const lang = () => String(document.documentElement.lang || "en");
const t = (en, fr) => (lang().toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  [data-stfd] { display: none !important; }
  .${MARK} { color: var(--text-subdued); }
`);

const cache = new Map();
const albumUri = () => {
  const match = /^\/album\/([A-Za-z0-9]+)/.exec(spacetify.currentPath());
  return match ? `spotify:album:${match[1]}` : null;
};

function written(date) {
  const [year, month, day] = date.iso.split("-").map(Number);
  const when = new Date(Date.UTC(year, (month || 1) - 1, day || 1));
  const options = { timeZone: "UTC", year: "numeric" };
  if (date.precision !== "year") options.month = "long";
  if (date.precision === "day") options.day = "numeric";
  return { text: new Intl.DateTimeFormat(lang(), options).format(when), when };
}

function ago(when) {
  const days = Math.round((Date.now() - when.getTime()) / 86400000);
  const format = new Intl.RelativeTimeFormat(lang(), { numeric: "auto" });
  if (Math.abs(days) < 31) return format.format(-days, "day");
  if (Math.abs(days) < 365) return format.format(-Math.round(days / 30.4), "month");
  return format.format(-Math.round(days / 365.25), "year");
}

async function show(element) {
  const uri = albumUri();
  if (!uri) return;
  if (!cache.has(uri)) cache.set(uri, spacetify.catalog.album(uri).then((album) => album.date, () => null));
  const date = await cache.get(uri);
  if (!date || !element.isConnected || albumUri() !== uri) return;
  const { text, when } = written(date);
  let label = element.nextElementSibling && element.nextElementSibling.classList.contains(MARK) ? element.nextElementSibling : null;
  if (!label) {
    label = document.createElement("span");
    label.className = `${element.className} ${MARK}`;
    element.after(label);
  }
  label.textContent = spacetify.settings.get("ago") ? `${text} (${ago(when)})` : text;
  label.title = t("Release date", "Date de sortie");
  element.setAttribute("data-stfd", "");
}

spacetify.observe(DATE, (element) => {
  show(element);
  // Spotify reuses the same element when going from one album to another.
  new MutationObserver(() => show(element)).observe(element, { childList: true, characterData: true, subtree: true });
});
spacetify.settings.onChange(() => document.querySelectorAll(DATE).forEach(show));
