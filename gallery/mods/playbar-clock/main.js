// Player Bar Clock: the time of day, next to the volume.
//
// It ticks on the second when seconds show, on the minute otherwise, so it
// costs nothing. Click it for a small window that changes the format, the
// seconds and the date; the same choices are in spacetify's app.

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);
const lang = () => document.documentElement.lang || undefined;

spacetify.addStyle(`
  .spacetify-button[data-spacetify-extension="playbar-clock"] { width: auto; min-width: 32px; padding: 0 8px; border-radius: 16px; }
  .spacetify-button[data-spacetify-extension="playbar-clock"]:hover { transform: none; background: var(--background-tinted-highlight, rgba(255,255,255,.1)); }
  .spacetify-button[data-spacetify-extension="playbar-clock"] .spacetify-letter {
    font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; letter-spacing: .01em; }
  .stpc { display: grid; gap: 14px; white-space: normal; }
  .stpc-big { font-size: 44px; line-height: 52px; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
  .stpc-day { color: var(--text-subdued); text-align: center; margin-top: -10px; }
  .stpc-day::first-letter { text-transform: uppercase; }
  .stpc-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .stpc-choices { display: flex; gap: 6px; }
  .stpc-choices button, .stpc-toggle { border: 0; border-radius: 999px; padding: 6px 14px; cursor: pointer; font: inherit; font-size: 13px;
    background: var(--background-tinted-base, rgba(255,255,255,.07)); color: var(--text-base); }
  .stpc-choices button[aria-pressed="true"], .stpc-toggle[aria-pressed="true"] { background: var(--text-base); color: var(--background-base); font-weight: 700; }
`);

function hourCycle() {
  const format = spacetify.settings.get("format");
  if (format === "24h") return "h23";
  if (format === "12h") return "h12";
  return undefined;
}

function timeText(now, withSeconds) {
  const options = { hour: "numeric", minute: "2-digit" };
  const cycle = hourCycle();
  if (cycle) options.hourCycle = cycle;
  if (withSeconds) options.second = "2-digit";
  let text = now.toLocaleTimeString(lang(), options);
  if (!spacetify.settings.get("ampm")) text = text.replace(/\s?([ap]\.?\s?m\.?)$/i, "");
  return text;
}

function dateText(now) {
  return now.toLocaleDateString(lang(), { weekday: "short", day: "numeric", month: "short" });
}

function label(now) {
  const time = timeText(now, !!spacetify.settings.get("seconds"));
  return spacetify.settings.get("date") ? `${dateText(now)} · ${time}` : time;
}

let button = null;
let timer = null;
function tick() {
  clearTimeout(timer);
  const now = new Date();
  if (button) {
    const letter = button.element.querySelector(".spacetify-letter");
    if (letter) letter.textContent = label(now);
    button.setLabel(now.toLocaleString(lang(), { dateStyle: "full", timeStyle: "short" }));
  }
  const step = spacetify.settings.get("seconds") ? 1000 : 60000;
  timer = setTimeout(tick, step - (now.getTime() % step) + 20);
}

function choices(name, values) {
  const row = document.createElement("div");
  row.className = "stpc-choices";
  for (const [value, text] of values) {
    const choice = document.createElement("button");
    choice.type = "button";
    choice.textContent = text;
    choice.setAttribute("aria-pressed", String(spacetify.settings.get(name) === value));
    choice.addEventListener("click", () => {
      spacetify.settings.set(name, value);
      for (const other of row.children) other.setAttribute("aria-pressed", String(other === choice));
    });
    row.append(choice);
  }
  return row;
}

function toggle(name) {
  const box = document.createElement("button");
  box.type = "button";
  box.className = "stpc-toggle";
  const show = () => {
    box.setAttribute("aria-pressed", String(!!spacetify.settings.get(name)));
    box.textContent = spacetify.settings.get(name) ? t("On", "Oui") : t("Off", "Non");
  };
  show();
  box.addEventListener("click", () => {
    spacetify.settings.set(name, !spacetify.settings.get(name));
    show();
  });
  return box;
}

function row(text, control) {
  const line = document.createElement("div");
  line.className = "stpc-row";
  const name = document.createElement("span");
  name.textContent = text;
  line.append(name, control);
  return line;
}

function openClock() {
  const box = document.createElement("div");
  box.className = "stpc";
  const big = document.createElement("div");
  big.className = "stpc-big";
  const day = document.createElement("div");
  day.className = "stpc-day";
  box.append(
    big,
    day,
    row(t("Format", "Format"), choices("format", [["auto", t("Auto", "Auto")], ["24h", "24 h"], ["12h", "12 h"]])),
    row(t("Seconds", "Secondes"), toggle("seconds")),
    row(t("Date", "Date"), toggle("date")),
    row("AM / PM", toggle("ampm")),
  );
  const draw = () => {
    const now = new Date();
    big.textContent = timeText(now, true);
    day.textContent = now.toLocaleDateString(lang(), { dateStyle: "full" });
  };
  draw();
  const every = setInterval(draw, 250);
  spacetify.ui.popup({ title: t("Clock", "Horloge"), content: box, width: 420, onClose: () => clearInterval(every) });
}

function build() {
  if (button) button.remove();
  // No icon: the button shows its label's text, replaced by the time.
  button = spacetify.ui.playbarButton({ label: t("Clock", "Horloge"), onClick: openClock });
  tick();
}

build();
spacetify.settings.onChange(tick);
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
