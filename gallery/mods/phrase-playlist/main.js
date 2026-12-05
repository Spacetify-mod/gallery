// Phrase to Playlist: a message in song titles.
//
// Type a sentence: it is cut into the longest pieces that are the exact
// title of a song, five words at most, so "I will always love you" is one
// song rather than five; Spotify's best match is taken. A word no song is
// called is shown struck through and left out. The songs can be played or
// saved as a playlist named after the sentence.

const MAX_WORDS = 5;
const MAX_LENGTH = 200;

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1 3h8v1.5H1zm0 3.5h8V8H1zm0 3.5h5v1.5H1zm11-8v7.6A2.5 2.5 0 1 1 10.5 12V4.5H8.6V3z"/></svg>';

spacetify.addStyle(`
  .stpp { display: flex; flex-direction: column; gap: 14px; white-space: normal; }
  .stpp-input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 6px; border: 1px solid var(--essential-subdued, #727272);
    background: var(--background-base); color: var(--text-base); font: inherit; font-size: 15px; }
  .stpp-input:focus { outline: 2px solid var(--essential-bright-accent, #1ed760); border-color: transparent; }
  .stpp-words { display: flex; flex-wrap: wrap; gap: 6px; }
  .stpp-words span { padding: 3px 10px; border-radius: 999px; background: var(--background-tinted-base, rgba(255,255,255,.1)); font-size: 13px; }
  .stpp-words .stpp-miss { text-decoration: line-through; color: var(--text-subdued); background: transparent; }
  .stpp-list { display: grid; gap: 2px; max-height: 40vh; overflow-y: auto; }
  .stpp-row { display: flex; gap: 10px; align-items: center; padding: 4px 6px; border-radius: 4px; }
  .stpp-row img { width: 40px; height: 40px; border-radius: 3px; object-fit: cover; flex-shrink: 0; }
  .stpp-row b { display: block; font-weight: 600; }
  .stpp-row span { color: var(--text-subdued); font-size: 12px; }
  .stpp-actions { display: flex; gap: 8px; justify-content: flex-end; align-items: center; }
  .stpp-actions small { flex: 1; color: var(--text-subdued); }
  .stpp-btn { padding: 8px 16px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
  .stpp-btn.stpp-quiet { background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
  .stpp-btn:disabled { opacity: .5; cursor: default; }
`);

// Words as they are compared: lowercase, no accents, no punctuation.
const simple = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// A song's own title, without "(feat. …)", "- Remastered" and the like.
const titleOf = (name) => simple(String(name).replace(/\s+[-–]\s+.*$/, "").replace(/\s*[([].*?[)\]]/g, ""));

const found = new Map();
async function songCalled(words) {
  const key = words.join(" ");
  if (found.has(key)) return found.get(key);
  let best = null;
  try {
    for (const text of [`track:"${key}"`, key]) {
      const results = await spacetify.catalog.searchTracks(text, { limit: 50 });
      const exact = results.filter((track) => titleOf(track.name) === key);
      best = exact[0] || null;
      if (best) break;
    }
  } catch (error) {
    spacetify.log.warn(error);
  }
  found.set(key, best);
  return best;
}

// The longest pieces that are songs, from the start of the sentence.
async function cut(sentence, onStep) {
  const words = simple(sentence).split(" ").filter(Boolean);
  const pieces = [];
  let at = 0;
  while (at < words.length) {
    let piece = null;
    for (let size = Math.min(MAX_WORDS, words.length - at); size >= 1 && !piece; size--) {
      const song = await songCalled(words.slice(at, at + size));
      if (song) piece = { words: words.slice(at, at + size), song };
    }
    if (!piece) piece = { words: [words[at]], song: null };
    pieces.push(piece);
    at += piece.words.length;
    onStep(pieces, at, words.length);
  }
  return pieces;
}

function open() {
  const box = document.createElement("div");
  box.className = "stpp";
  const input = document.createElement("input");
  input.className = "stpp-input";
  input.maxLength = MAX_LENGTH;
  input.placeholder = t("Write a sentence, then press Enter", "Écris une phrase, puis appuie sur Entrée");
  const words = document.createElement("div");
  words.className = "stpp-words";
  const list = document.createElement("div");
  list.className = "stpp-list";
  const actions = document.createElement("div");
  actions.className = "stpp-actions";
  const info = document.createElement("small");
  const play = document.createElement("button");
  play.className = "stpp-btn stpp-quiet";
  play.textContent = t("Play", "Lire");
  const save = document.createElement("button");
  save.className = "stpp-btn";
  save.textContent = t("Save as a playlist", "Enregistrer en playlist");
  play.disabled = save.disabled = true;
  actions.append(info, play, save);
  box.append(input, words, list, actions);
  const popup = spacetify.ui.popup({ title: t("Phrase to playlist", "Phrase en playlist"), content: box, width: 600 });
  setTimeout(() => input.focus(), 50);

  let songs = [];
  let sentence = "";
  let run = 0;
  const draw = (pieces) => {
    words.replaceChildren();
    list.replaceChildren();
    for (const piece of pieces) {
      const chip = document.createElement("span");
      chip.textContent = piece.words.join(" ");
      if (!piece.song) chip.className = "stpp-miss";
      words.append(chip);
      if (!piece.song) continue;
      const row = document.createElement("div");
      row.className = "stpp-row";
      if (piece.song.image) {
        const image = document.createElement("img");
        image.src = piece.song.image;
        image.alt = "";
        row.append(image);
      }
      const text = document.createElement("div");
      const name = document.createElement("b");
      name.textContent = piece.song.name;
      const by = document.createElement("span");
      by.textContent = piece.song.artists.map((artist) => artist.name).join(", ");
      text.append(name, by);
      row.append(text);
      list.append(row);
    }
  };

  input.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter" || !input.value.trim()) return;
    const mine = ++run;
    sentence = input.value.trim();
    play.disabled = save.disabled = true;
    info.textContent = t("Looking for songs…", "Recherche des titres…");
    const pieces = await cut(sentence, (sofar, at, total) => {
      if (mine !== run || !popup.element.isConnected) return;
      draw(sofar);
      info.textContent = t(`Looking for songs… ${at} / ${total} words`, `Recherche des titres… ${at} / ${total} mots`);
    });
    if (mine !== run) return;
    draw(pieces);
    songs = pieces.filter((piece) => piece.song).map((piece) => piece.song);
    const missing = pieces.filter((piece) => !piece.song).length;
    info.textContent = missing
      ? t(`${songs.length} songs, ${missing} words have no song`, `${songs.length} titres, ${missing} mots sans titre`)
      : t(`${songs.length} songs`, `${songs.length} titres`);
    play.disabled = save.disabled = !songs.length;
  });
  play.addEventListener("click", () => {
    spacetify.player.playTracks(songs.map((song) => song.uri));
  });
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      const uri = await spacetify.library.createPlaylist(sentence.slice(0, 100), {
        tracks: songs.map((song) => song.uri),
        description: t("Made with Phrase to Playlist.", "Faite avec Phrase en playlist."),
      });
      popup.close();
      spacetify.navigate(`/playlist/${uri.split(":")[2]}`);
    } catch (error) {
      spacetify.log.warn(error);
      save.disabled = false;
      info.textContent = t("Spotify did not make the playlist.", "Spotify n'a pas créé la playlist.");
    }
  });
}

let button = null;
function build() {
  if (button) button.remove();
  button = spacetify.ui.topbarButton({ label: t("Phrase to playlist", "Phrase en playlist"), icon: ICON, onClick: open });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
