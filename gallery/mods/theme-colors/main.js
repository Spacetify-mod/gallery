// Theme Colors: a workbench for colors.toml.
//
// A page lists Spotify's 16 colour sets and their tokens, with the colour
// each one has right now (the active theme's, or Spotify's own). Click a
// swatch to change it: Spotify follows at once. "Copy colors.toml" gives
// the whole file, ready for a theme; "Undo my changes" puts everything
// back. The changes are never saved: they are gone when Spotify restarts.

const SETS = [
  "base", "app-frame", "bright-accent", "muted-accent", "positive", "positive-subdued", "negative",
  "negative-subdued", "warning", "warning-subdued", "announcement", "announcement-subdued", "inverted",
  "inverted-dark", "inverted-light", "over-media",
];
const TOKENS = [
  "background-base", "background-highlight", "background-press",
  "background-elevated-base", "background-elevated-highlight", "background-elevated-press",
  "background-tinted-base", "background-tinted-highlight", "background-tinted-press",
  "text-base", "text-subdued", "text-bright-accent", "text-negative", "text-warning", "text-positive", "text-announcement",
  "essential-base", "essential-subdued", "essential-bright-accent", "essential-negative", "essential-warning",
  "essential-positive", "essential-announcement", "decorative-base", "decorative-subdued",
];

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 1a7 7 0 1 0 0 14c.9 0 1.5-.6 1.5-1.4 0-.4-.2-.7-.4-1-.2-.3-.4-.6-.4-1 0-.8.7-1.4 1.5-1.4H12a3 3 0 0 0 3-3C15 3.8 11.9 1 8 1zM4.5 8.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm2-3a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm3 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm2.5 2a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>';

spacetify.addStyle(`
  .sttc-page h1 { margin: 8px 0 4px; font-size: 32px; }
  .sttc-page > p { margin: 0 0 16px; color: var(--text-subdued); max-width: 720px; }
  .sttc-actions { display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; }
  .sttc-btn { padding: 8px 18px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
  .sttc-btn.sttc-quiet { background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
  .sttc-set { margin-bottom: 24px; }
  .sttc-set h2 { margin: 0 0 8px; font-size: 18px; }
  .sttc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 6px; }
  .sttc-token { display: flex; align-items: center; gap: 10px; padding: 6px 8px; border-radius: 6px; background: var(--background-elevated-base); }
  .sttc-token.sttc-changed { outline: 2px solid var(--essential-bright-accent, #1ed760); }
  .sttc-swatch { position: relative; width: 28px; height: 28px; flex-shrink: 0; border-radius: 6px; overflow: hidden;
    border: 1px solid rgba(127,127,127,.4); background-image: linear-gradient(45deg,#888 25%,transparent 25%,transparent 75%,#888 75%),
    linear-gradient(45deg,#888 25%,transparent 25%,transparent 75%,#888 75%); background-size: 8px 8px; background-position: 0 0,4px 4px; }
  .sttc-swatch span { position: absolute; inset: 0; }
  .sttc-swatch input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; border: 0; padding: 0; }
  .sttc-name { flex: 1; min-width: 0; font-size: 12px; line-height: 16px; overflow-wrap: anywhere; }
  .sttc-name code { display: block; color: var(--text-subdued); font-size: 12px; }
`);

// --------------------------------------------------------- reading colours

const hex2 = (value) => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, "0");

// "rgb(15, 16, 32)" or "#0f1020" → "#0f1020" (with alpha when it is not 1).
function toHex(value) {
  const text = String(value || "").trim();
  if (/^#[0-9a-f]{3,8}$/i.test(text)) return text.toLowerCase();
  const probe = document.createElement("span");
  probe.style.color = text;
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  const match = /rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\)/.exec(computed);
  if (!match) return null;
  let alpha = match[4] === undefined ? 1 : match[4].endsWith("%") ? parseFloat(match[4]) / 100 : parseFloat(match[4]);
  const color = `#${hex2(+match[1])}${hex2(+match[2])}${hex2(+match[3])}`;
  return alpha >= 1 ? color : `${color}${hex2(alpha * 255)}`;
}

// The colours of one set, read from an element that wears it, like Spotify's own.
function readSet(set) {
  const holder = document.createElement("div");
  holder.className = set === "base" ? "encore-dark-theme" : `encore-dark-theme encore-${set}-set`;
  holder.style.display = "none";
  document.body.appendChild(holder);
  const inner = document.createElement("div");
  inner.className = `encore-${set}-set`;
  holder.appendChild(inner);
  const style = getComputedStyle(inner);
  const colors = {};
  for (const token of TOKENS) {
    const value = style.getPropertyValue(`--${token}`).trim();
    if (value) colors[token] = toHex(value);
  }
  holder.remove();
  return colors;
}

// ------------------------------------------------------- changing colours

const changes = {};
let changeStyle = null;

function applyChanges() {
  if (changeStyle) changeStyle();
  const rules = Object.entries(changes)
    .map(([set, tokens]) => {
      const selector = set === "base" ? ".encore-dark-theme,\n.encore-dark-theme .encore-base-set" : `.encore-dark-theme .encore-${set}-set`;
      const body = Object.entries(tokens).map(([token, value]) => `--${token}: ${value} !important;`).join(" ");
      return body ? `${selector} { ${body} }` : "";
    })
    .join("\n");
  changeStyle = rules ? spacetify.addStyle(rules) : null;
}

function toml() {
  const lines = [
    "# Made with Theme Colors in spacetify. Every set and colour is explained in",
    "# docs/themes.md (https://github.com/spacetify-mod/spacetify/blob/main/docs/themes.md).",
  ];
  for (const set of SETS) {
    const colors = readSet(set);
    const tokens = TOKENS.filter((token) => colors[token]);
    if (!tokens.length) continue;
    lines.push("", `[${set}]`);
    for (const token of tokens) lines.push(`${token} = "${colors[token]}"`);
  }
  return `${lines.join("\n")}\n`;
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------ the page

const page = spacetify.ui.page({
  render(container) {
    container.classList.add("sttc-page");
    const title = document.createElement("h1");
    title.textContent = t("Theme Colors", "Couleurs du thème");
    const intro = document.createElement("p");
    intro.textContent = t(
      "Every colour Spotify uses right now. Click a swatch to change it: Spotify follows at once. Nothing is saved: copy the file before you close Spotify.",
      "Toutes les couleurs qu'utilise Spotify en ce moment. Clique sur une pastille pour la changer : Spotify suit tout de suite. Rien n'est enregistré : copie le fichier avant de fermer Spotify.",
    );
    const actions = document.createElement("div");
    actions.className = "sttc-actions";
    const copyButton = document.createElement("button");
    copyButton.className = "sttc-btn";
    copyButton.textContent = t("Copy colors.toml", "Copier colors.toml");
    const undo = document.createElement("button");
    undo.className = "sttc-btn sttc-quiet";
    undo.textContent = t("Undo my changes", "Annuler mes changements");
    actions.append(copyButton, undo);
    const sets = document.createElement("div");
    container.append(title, intro, actions, sets);

    const draw = () => {
      sets.replaceChildren();
      for (const set of SETS) {
        const colors = readSet(set);
        const section = document.createElement("section");
        section.className = "sttc-set";
        const name = document.createElement("h2");
        name.textContent = `[${set}]`;
        const grid = document.createElement("div");
        grid.className = "sttc-grid";
        for (const token of TOKENS) {
          if (!colors[token]) continue;
          const row = document.createElement("label");
          row.className = "sttc-token";
          if (changes[set] && changes[set][token]) row.classList.add("sttc-changed");
          const swatch = document.createElement("span");
          swatch.className = "sttc-swatch";
          const fill = document.createElement("span");
          fill.style.background = colors[token];
          const input = document.createElement("input");
          input.type = "color";
          input.value = colors[token].slice(0, 7);
          input.addEventListener("input", () => {
            // The alpha of a translucent colour is kept.
            const alpha = colors[token].length === 9 ? colors[token].slice(7) : "";
            changes[set] = changes[set] || {};
            changes[set][token] = `${input.value}${alpha}`;
            fill.style.background = changes[set][token];
            row.classList.add("sttc-changed");
            applyChanges();
          });
          swatch.append(fill, input);
          const label = document.createElement("span");
          label.className = "sttc-name";
          label.textContent = token;
          const code = document.createElement("code");
          code.textContent = colors[token];
          label.append(code);
          row.append(swatch, label);
          grid.append(row);
        }
        section.append(name, grid);
        sets.append(section);
      }
    };

    copyButton.addEventListener("click", async () => {
      const done = await copy(toml());
      copyButton.textContent = done ? t("Copied!", "Copié !") : t("Copy failed", "Copie impossible");
      setTimeout(() => (copyButton.textContent = t("Copy colors.toml", "Copier colors.toml")), 2000);
    });
    undo.addEventListener("click", () => {
      for (const set of Object.keys(changes)) delete changes[set];
      applyChanges();
      draw();
    });
    draw();
  },
});

let button = null;
function build() {
  if (button) button.remove();
  button = spacetify.ui.topbarButton({ label: t("Theme Colors", "Couleurs du thème"), icon: ICON, onClick: () => page.open() });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
