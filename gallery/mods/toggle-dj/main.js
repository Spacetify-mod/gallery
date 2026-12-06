// Show DJ: Your DJ in the library, or not.
//
// Spotify puts Your DJ at the top of the library and gives no way to take
// it out or to bring it back. This adds a "Your DJ" switch to Spotify's
// settings, drawn like Spotify's own switches, right after the explicit
// content one.

const DJ = "spotify:playlist:37i9dQZF1EYkqdzj48dyYq";
const SETTINGS = '[data-testid="settings-page"]';
const ANCHOR = '[id="desktop.settings.explicitContentFilter"]';
const SECTION = "sttd-section";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  #sttd-toast { position: fixed; z-index: 2147481500; left: 50%; bottom: 110px; transform: translateX(-50%);
    max-width: 70vw; padding: 10px 16px; border-radius: 8px; background: var(--background-elevated-highlight);
    color: var(--text-base); box-shadow: 0 8px 24px rgba(0,0,0,.4); font-size: 14px; pointer-events: none; }
`);

let toastTimer = null;
function toast(text) {
  let box = document.getElementById("sttd-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "sttd-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 2500);
}

const shown = async () => (await spacetify.library.contains(DJ))[0];

async function show(on) {
  try {
    if (on) await spacetify.library.save(DJ);
    else await spacetify.library.unsave(DJ);
    toast(on ? t("Your DJ is back in your library", "Votre DJ est de retour dans votre bibliothèque") : t("Your DJ is out of your library", "Votre DJ a quitté votre bibliothèque"));
  } catch (error) {
    spacetify.log.warn(error);
    toast(t("Spotify did not take it: try again in a moment.", "Spotify ne l'a pas pris : réessaie dans un instant."));
  }
}

// A copy of the explicit content section, its words changed: it looks
// exactly like Spotify's own settings, in every theme.
async function addSection(input) {
  const page = input.closest(SETTINGS);
  const row = input.closest("[data-settings-row]");
  const model = row && row.parentElement;
  if (!page || !model || page.querySelector(`.${SECTION}`)) return;
  const section = model.cloneNode(true);
  section.classList.add(SECTION);
  const heading = section.querySelector("h2");
  if (heading) heading.textContent = t("Your DJ", "Votre DJ");
  const copy = section.querySelector("[data-settings-row]");
  for (const extra of [...section.children]) if (extra !== heading && extra !== copy && extra.tagName !== "HR") extra.remove();
  const label = copy.querySelector("label[for]");
  const help = label && label.nextElementSibling;
  if (label) {
    label.textContent = t("Show Your DJ in your library", "Afficher Votre DJ dans votre bibliothèque");
    label.setAttribute("for", "sttd-input");
  }
  if (help) {
    help.textContent = t(
      "Your DJ stays available from Search even when it is not in your library.",
      "Votre DJ reste disponible depuis la recherche même quand il n'est pas dans votre bibliothèque.",
    );
    while (help.nextElementSibling) help.nextElementSibling.remove();
  }
  const box = copy.querySelector('input[type="checkbox"]');
  box.id = "sttd-input";
  box.checked = false;
  box.disabled = true;
  model.after(section);
  try {
    box.checked = await shown();
  } catch (error) {
    spacetify.log.warn(error);
  }
  box.disabled = false;
  box.addEventListener("change", () => show(box.checked));
}

spacetify.observe(ANCHOR, (input) => addSection(input));

new MutationObserver(() => {
  const old = document.querySelector(`.${SECTION}`);
  const anchor = document.querySelector(ANCHOR);
  if (old) old.remove();
  if (anchor) addSection(anchor);
}).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

let item = null;
function build() {
  if (item) item.remove();
  item = spacetify.ui.contextMenuItem({
    label: t("Remove Your DJ from your library", "Retirer Votre DJ de votre bibliothèque"),
    when: (target) => target.uri === DJ,
    onClick: () => show(false),
  });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
