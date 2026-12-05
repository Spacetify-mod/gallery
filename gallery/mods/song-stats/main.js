// Song Stats: what Spotify measured about a song.
//
// Right-click a song (or use the button for the one playing): its tempo,
// key, time signature and loudness, then bars for energy, danceability,
// mood, acoustics, voice and live feel, and how many times it was played.
// Everything comes from Spotify itself.

const KEYS = ["C", "C♯/D♭", "D", "D♯/E♭", "E", "F", "F♯/G♭", "G", "G♯/A♭", "A", "A♯/B♭", "B"];
const KEYS_FR = ["Do", "Do♯/Ré♭", "Ré", "Ré♯/Mi♭", "Mi", "Fa", "Fa♯/Sol♭", "Sol", "Sol♯/La♭", "La", "La♯/Si♭", "Si"];

const lang = () => String(document.documentElement.lang || "en");
const t = (en, fr) => (lang().toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1.5 14.5h13V16h-13zM2 8h2.5v5H2zm4-5h2.5v10H6zm4 3h2.5v7H10z"/></svg>';

spacetify.addStyle(`
  .stss { display: flex; flex-direction: column; gap: 18px; white-space: normal; }
  .stss-head { display: flex; gap: 14px; align-items: center; }
  .stss-head img { width: 64px; height: 64px; border-radius: 4px; object-fit: cover; }
  .stss-head b { display: block; font-size: 16px; }
  .stss-head span { color: var(--text-subdued); font-size: 13px; }
  .stss-facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .stss-fact { padding: 10px; border-radius: 8px; background: var(--background-elevated-highlight); text-align: center; }
  .stss-fact b { display: block; font-size: 20px; line-height: 26px; }
  .stss-fact span { color: var(--text-subdued); font-size: 12px; }
  .stss-bars { display: grid; gap: 10px; }
  .stss-bar { display: grid; grid-template-columns: 130px 1fr 40px; align-items: center; gap: 10px; font-size: 13px; }
  .stss-track { height: 8px; border-radius: 4px; background: var(--background-tinted-highlight, rgba(255,255,255,.15)); overflow: hidden; }
  .stss-fill { height: 100%; border-radius: 4px; background: var(--essential-bright-accent, #1ed760); }
  .stss-bar em { font-style: normal; color: var(--text-subdued); text-align: right; font-variant-numeric: tabular-nums; }
  .stss-none { color: var(--text-subdued); }
`);

const number = (value) => new Intl.NumberFormat(lang()).format(value);

function fact(value, label) {
  const box = document.createElement("div");
  box.className = "stss-fact";
  const big = document.createElement("b");
  big.textContent = value;
  const small = document.createElement("span");
  small.textContent = label;
  box.append(big, small);
  return box;
}

function bar(label, value) {
  const row = document.createElement("div");
  row.className = "stss-bar";
  const name = document.createElement("span");
  name.textContent = label;
  const track = document.createElement("div");
  track.className = "stss-track";
  const fill = document.createElement("div");
  fill.className = "stss-fill";
  fill.style.width = `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
  track.append(fill);
  const percent = document.createElement("em");
  percent.textContent = `${Math.round(value * 100)}`;
  row.append(name, track, percent);
  return row;
}

async function show(uri) {
  const box = document.createElement("div");
  box.className = "stss";
  box.textContent = t("Reading what Spotify knows…", "Lecture de ce que sait Spotify…");
  const popup = spacetify.ui.popup({ title: t("Song stats", "Stats du titre"), content: box, width: 560 });
  const [track, features] = await Promise.all([
    spacetify.catalog.track(uri).catch(() => null),
    spacetify.catalog.audioFeatures(uri).catch(() => null),
  ]);
  if (!popup.element.isConnected) return;
  box.replaceChildren();
  if (track) {
    const head = document.createElement("div");
    head.className = "stss-head";
    if (track.image) {
      const image = document.createElement("img");
      image.src = track.image;
      image.alt = "";
      head.append(image);
    }
    const text = document.createElement("div");
    const name = document.createElement("b");
    name.textContent = track.name;
    const by = document.createElement("span");
    by.textContent = [track.artists.map((artist) => artist.name).join(", "), track.date && track.date.year].filter(Boolean).join(" · ");
    text.append(name, by);
    head.append(text);
    box.append(head);
  }
  if (!features) {
    const none = document.createElement("p");
    none.className = "stss-none";
    none.textContent = t("Spotify has no measures for this song.", "Spotify n'a pas de mesures pour ce titre.");
    box.append(none);
    if (track && track.playcount) box.append(fact(number(track.playcount), t("plays", "écoutes")));
    return;
  }
  const keys = t(KEYS, KEYS_FR);
  const facts = document.createElement("div");
  facts.className = "stss-facts";
  facts.append(
    fact(features.tempo ? `${Math.round(features.tempo)}` : "–", t("BPM", "BPM")),
    fact(
      features.key >= 0 ? `${keys[features.key]} ${features.mode === 1 ? t("major", "majeur") : t("minor", "mineur")}` : "–",
      t("key", "tonalité"),
    ),
    fact(features.timeSignature ? `${features.timeSignature}/4` : "–", t("time", "mesure")),
    fact(track && track.playcount ? number(track.playcount) : features.loudness !== undefined ? `${features.loudness.toFixed(1)} dB` : "–",
      track && track.playcount ? t("plays", "écoutes") : t("loudness", "volume")),
  );
  const bars = document.createElement("div");
  bars.className = "stss-bars";
  const rows = [
    [t("Energy", "Énergie"), features.energy],
    [t("Danceability", "Dansant"), features.danceability],
    [t("Happy mood", "Humeur joyeuse"), features.valence],
    [t("Acoustic", "Acoustique"), features.acousticness],
    [t("Instrumental", "Instrumental"), features.instrumentalness],
    [t("Spoken words", "Paroles parlées"), features.speechiness],
    [t("Live feel", "Ambiance live"), features.liveness],
  ];
  for (const [label, value] of rows) if (typeof value === "number") bars.append(bar(label, value));
  box.append(facts, bars);
}

let pieces = [];
function build() {
  for (const piece of pieces) piece.remove();
  pieces = [
    spacetify.ui.contextMenuItem({
      label: t("Song stats", "Stats du titre"),
      icon: ICON,
      when: (target) => target.type === "track",
      onClick: (target) => show(target.uri),
    }),
  ];
  if (spacetify.settings.get("button")) {
    pieces.push(
      spacetify.ui.playbarButton({
        label: t("Song stats", "Stats du titre"),
        icon: ICON,
        onClick: () => {
          const now = spacetify.player.state();
          if (now && now.track && now.track.type === "track") show(now.track.uri);
        },
      }),
    );
  }
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
spacetify.settings.onChange(build);
