// Ad Blocker for spacetify.
//
// - Hides visual ad containers, banners, and Premium upsells using stable
//   `data-testid` selectors.
// - Automatically mutes audio/video ads and restores your exact previous volume
//   as soon as music or a podcast resumes.
// - Automatically clicks Spotify's skip button when an ad is skippable.

const STORE_KEY = "spacetify:ad-blocker:state";
const AD_TRACK_PREFIX = "spotify:ad:";

const AD_DOM_SELECTORS = [
  '[data-testid="ad-controls"]',
  '[data-testid="context-item-info-ad-subtitle"]',
  '[data-testid="ads-video-player-npv"]',
  '[data-testid="standalone-video-ad-player"]',
];

const VISUAL_AD_HIDE_SELECTORS = [
  '[data-testid="home-ads-container"]',
  '[data-testid="home-ad-card"]',
  '[data-testid="home-ad-display-asset-fallback"]',
  '[data-testid="home-ad-video-asset"]',
  '[data-testid="embedded-ad"]',
  '[data-testid="embedded-ad-carousel"]',
  '[data-testid="embedded-ad-html-creative"]',
  '[data-testid="embedded-ad-html-display"]',
  '[data-testid="canvas-ad-container"]',
  '[data-testid="canvas-ad-player"]',
  '[data-testid="ads-video-player-npv"]',
  '[data-testid="standalone-video-ad-player"]',
  '[data-testid="video-player-ad-wrapper"]',
  '[data-testid="ad-companion-card"]',
  '[data-testid="survey-ad"]',
  '[data-testid="leavebehind-advertiser"]',
  '[data-testid="sponsored-playlist-cover-art-fallback"]',
  '[data-testid="sponsored-playlist-expand-video"]',
  '[data-testid="sponsored-recommendation-modal-trigger"]',
  '[data-testid*="hpto"]',
];

const UPSELL_HIDE_SELECTORS = [
  '[data-testid="upsell-download-app-button"]',
  'a[href*="/premium/"]',
];

const SHIELD_ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">' +
  '<path d="M8 0.75L1.75 3.3v4.45c0 3.74 2.66 7.13 6.25 7.99 3.59-.86 6.25-4.25 6.25-7.99V3.3L8 0.75zm-.68 9.93L4.7 8.06l1.06-1.06 1.56 1.56 3.17-3.17 1.06 1.06-4.23 4.23z"/>' +
  "</svg>";

const t = (en, fr) =>
  String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en;

// ------------------------------------------------------------------ state

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    return {
      savedVolume: typeof parsed.savedVolume === "number" ? parsed.savedVolume : null,
      stats: {
        visual: Number(parsed.stats?.visual) || 0,
        muted: Number(parsed.stats?.muted) || 0,
        skipped: Number(parsed.stats?.skipped) || 0,
      },
    };
  } catch {
    return { savedVolume: null, stats: { visual: 0, muted: 0, skipped: 0 } };
  }
}

const persisted = loadState();

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(persisted));
  } catch (error) {
    spacetify.log.warn("Could not save state:", error);
  }
}

// ------------------------------------------------------------------ styles & toast

spacetify.addStyle(`
  #stab-toast {
    position: fixed;
    z-index: 2147481500;
    left: 50%;
    bottom: 110px;
    transform: translateX(-50%);
    max-width: 70vw;
    padding: 10px 16px;
    border-radius: 8px;
    background: var(--background-elevated-highlight, #282828);
    color: var(--text-base, #fff);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    font-size: 13px;
    font-weight: 600;
    pointer-events: none;
  }
  .stab-hidden {
    display: none !important;
  }
  .stab-popup {
    display: flex;
    flex-direction: column;
    gap: 14px;
    color: var(--text-base, #fff);
    font-size: 14px;
  }
  .stab-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }
  .stab-stat {
    padding: 10px;
    border-radius: 8px;
    background: var(--background-tinted-base, rgba(255, 255, 255, 0.07));
    text-align: center;
  }
  .stab-stat-val {
    font-size: 20px;
    font-weight: 700;
    color: var(--text-bright-accent, #1ed760);
  }
  .stab-stat-lbl {
    font-size: 11px;
    color: var(--text-subdued, #b3b3b3);
    margin-top: 2px;
  }
  .stab-toggles {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .stab-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 10px;
    border-radius: 6px;
    background: var(--background-tinted-base, rgba(255, 255, 255, 0.05));
    cursor: pointer;
  }
  .stab-toggle input {
    accent-color: var(--text-bright-accent, #1ed760);
    width: 16px;
    height: 16px;
    cursor: pointer;
  }
  .stab-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 4px;
    font-size: 12px;
    color: var(--text-subdued, #b3b3b3);
  }
  .stab-reset {
    border: 0;
    border-radius: 999px;
    padding: 6px 12px;
    background: var(--background-tinted-base, rgba(255, 255, 255, 0.1));
    color: var(--text-base, #fff);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .stab-reset:hover {
    background: var(--background-tinted-highlight, rgba(255, 255, 255, 0.18));
  }
`);

let toastTimer = null;
function toast(message) {
  if (!spacetify.settings.get("show_toast")) return;
  let box = document.getElementById("stab-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "stab-toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3000);
}

let removeVisualCss = null;
let removeUpsellCss = null;

function applyStyles() {
  if (removeVisualCss) {
    removeVisualCss();
    removeVisualCss = null;
  }
  if (spacetify.settings.get("hide_visual_ads")) {
    removeVisualCss = spacetify.addStyle(
      `${VISUAL_AD_HIDE_SELECTORS.join(", ")} { display: none !important; }`
    );
  }

  if (removeUpsellCss) {
    removeUpsellCss();
    removeUpsellCss = null;
  }
  if (spacetify.settings.get("hide_upsells")) {
    removeUpsellCss = spacetify.addStyle(
      `${UPSELL_HIDE_SELECTORS.join(", ")} { display: none !important; }`
    );
  }
}

applyStyles();

// ------------------------------------------------------------------ visual ad observer

const seenVisualAds = new WeakSet();

function handleVisualAdNode(element) {
  if (!spacetify.settings.get("hide_visual_ads") || seenVisualAds.has(element)) return;
  seenVisualAds.add(element);
  persisted.stats.visual += 1;
  saveState();

  // Collapse an empty parent section if it only wraps this ad container.
  const section = element.closest("section");
  if (section && !section.querySelector('a[href*="/track/"], a[href*="/album/"], a[href*="/playlist/"]')) {
    section.classList.add("stab-hidden");
  }
}

spacetify.observe('[data-testid="home-ads-container"], [data-testid="home-ad-card"], [data-testid="embedded-ad"]', handleVisualAdNode);

// ------------------------------------------------------------------ audio/video ad muting

let adMutedActive = false;
let mutingInFlight = false;
let button = null;

function isAdPlaying(state) {
  const track = state && state.track;
  if (track) {
    if (track.type === "ad") return true;
    if (String(track.uri || "").startsWith(AD_TRACK_PREFIX)) return true;
  }
  return AD_DOM_SELECTORS.some((selector) => document.querySelector(selector) !== null);
}

function updateButtonState() {
  if (!button) return;
  button.setActive(adMutedActive);
  button.setLabel(
    adMutedActive
      ? t("Ad Blocker (ad muted)", "Ad Blocker (pub en sourdine)")
      : t("Ad Blocker", "Ad Blocker")
  );
}

async function syncAdMute() {
  if (mutingInFlight) return;
  mutingInFlight = true;
  try {
    const state = spacetify.player.state();
    const adNow = isAdPlaying(state);

    if (adNow && spacetify.settings.get("mute_audio_ads")) {
      if (!adMutedActive) {
        const currentVolume = await spacetify.player.getVolume().catch(() => null);
        if (typeof currentVolume === "number" && currentVolume > 0 && persisted.savedVolume === null) {
          persisted.savedVolume = currentVolume;
        }
        await spacetify.player.setVolume(0).catch(() => {});
        adMutedActive = true;
        persisted.stats.muted += 1;
        saveState();
        updateButtonState();
        toast(t("Ad muted", "Publicité mise en sourdine"));
      }
      return;
    }

    if (!adNow && (adMutedActive || persisted.savedVolume !== null)) {
      const targetVolume = persisted.savedVolume;
      persisted.savedVolume = null;
      adMutedActive = false;
      saveState();
      updateButtonState();
      if (typeof targetVolume === "number") {
        await spacetify.player.setVolume(targetVolume).catch(() => {});
      }
    }
  } finally {
    mutingInFlight = false;
  }
}

for (const selector of AD_DOM_SELECTORS) {
  spacetify.observe(selector, () => {
    syncAdMute();
  });
}

spacetify.player.ready().then(
  () => {
    spacetify.player.onTrackChange(() => syncAdMute());
    spacetify.player.onChange(() => syncAdMute());
    syncAdMute();
  },
  (error) => {
    spacetify.log.warn("Player API unavailable:", error);
  }
);

// ------------------------------------------------------------------ skippable ad auto-skip

const handledSkipButtons = new WeakSet();

function tryClickSkip(btn) {
  if (!spacetify.settings.get("auto_skip_ads") || !btn.isConnected) return false;
  if (btn.disabled || btn.getAttribute("aria-disabled") === "true") return false;
  btn.click();
  persisted.stats.skipped += 1;
  saveState();
  toast(t("Ad skipped", "Publicité passée"));
  return true;
}

spacetify.observe('[data-testid="skippable-ad-skip-button"]', (btn) => {
  if (handledSkipButtons.has(btn)) return;
  handledSkipButtons.add(btn);

  if (tryClickSkip(btn)) return;

  const observer = new MutationObserver(() => {
    if (!btn.isConnected || tryClickSkip(btn)) {
      observer.disconnect();
    }
  });
  observer.observe(btn, { attributes: true, attributeFilter: ["disabled", "aria-disabled"] });
});

// ------------------------------------------------------------------ UI button & popup

function openStatsPopup() {
  const root = document.createElement("div");
  root.className = "stab-popup";

  const statsRow = document.createElement("div");
  statsRow.className = "stab-stats";
  const items = [
    { val: persisted.stats.visual, lbl: t("Visual ads hidden", "Pubs visuelles masquées") },
    { val: persisted.stats.muted, lbl: t("Audio ads muted", "Pubs audio coupées") },
    { val: persisted.stats.skipped, lbl: t("Ads skipped", "Pubs passées") },
  ];
  const valueNodes = [];
  for (const item of items) {
    const card = document.createElement("div");
    card.className = "stab-stat";
    const val = document.createElement("div");
    val.className = "stab-stat-val";
    val.textContent = String(item.val);
    const lbl = document.createElement("div");
    lbl.className = "stab-stat-lbl";
    lbl.textContent = item.lbl;
    card.append(val, lbl);
    statsRow.appendChild(card);
    valueNodes.push(val);
  }
  root.appendChild(statsRow);

  const toggles = document.createElement("div");
  toggles.className = "stab-toggles";
  const settingsList = [
    { key: "hide_visual_ads", label: t("Hide visual ads & banners", "Masquer les pubs visuelles") },
    { key: "hide_upsells", label: t("Hide Premium upsells", "Masquer les boutons Premium") },
    { key: "mute_audio_ads", label: t("Auto-mute audio/video ads", "Couper le son des pubs") },
    { key: "auto_skip_ads", label: t("Auto-skip skippable ads", "Passer les pubs ignorables") },
    { key: "show_toast", label: t("Show notifications", "Afficher les notifications") },
  ];
  for (const entry of settingsList) {
    const row = document.createElement("label");
    row.className = "stab-toggle";
    const span = document.createElement("span");
    span.textContent = entry.label;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(spacetify.settings.get(entry.key));
    input.addEventListener("change", () => {
      spacetify.settings.set(entry.key, input.checked);
    });
    row.append(span, input);
    toggles.appendChild(row);
  }
  root.appendChild(toggles);

  const footer = document.createElement("div");
  footer.className = "stab-footer";
  const note = document.createElement("span");
  note.textContent = adMutedActive
    ? t("An ad is currently muted.", "Une publicité est actuellement en sourdine.")
    : t("Protection active.", "Protection active.");
  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "stab-reset";
  resetBtn.textContent = t("Reset stats", "Réinitialiser");
  resetBtn.addEventListener("click", () => {
    persisted.stats = { visual: 0, muted: 0, skipped: 0 };
    saveState();
    for (const node of valueNodes) node.textContent = "0";
  });
  footer.append(note, resetBtn);
  root.appendChild(footer);

  spacetify.ui.popup({
    title: "Ad Blocker",
    content: root,
    width: 400,
  });
}

button = spacetify.ui.playbarButton({
  label: t("Ad Blocker", "Ad Blocker"),
  icon: SHIELD_ICON,
  onClick: openStatsPopup,
});

// ------------------------------------------------------------------ settings reactivity

spacetify.settings.onChange((name) => {
  if (name === "hide_visual_ads" || name === "hide_upsells") {
    applyStyles();
    if (!spacetify.settings.get("hide_visual_ads")) {
      for (const hidden of document.querySelectorAll(".stab-hidden")) {
        hidden.classList.remove("stab-hidden");
      }
    }
  }
  if (name === "mute_audio_ads") {
    syncAdMute();
  }
});

spacetify.log.info("Ad Blocker loaded.");
