// Japanese Reading: names and lyrics in Japanese, readable by everyone.
//
// Right-click a song, an album, an artist or a playlist, then Japanese
// reading: its name (and the artists') in rōmaji, hiragana and katakana,
// each one ready to copy. For a song, the lyrics can be shown line by line
// with their rōmaji under them.
//
// The readings of kanji come from Google Translate's romanisation, the
// best free one there is: only the Japanese text is sent there. Names
// written in kana alone are converted here, exactly.

const ROMANISE = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=ja&dt=rm&q=";
const JAPANESE = /[぀-ヿ㐀-䶿一-鿿豈-﫿ｦ-ﾟ]/;
const KANJI = /[㐀-䶿一-鿿豈-﫿]/;
const SEPARATOR = " ¶ ";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1.5 2h6v1.4H5.2C5 6 3.9 8.2 1.9 9.6l-.8-1.2C2.7 7.3 3.6 5.6 3.8 3.4H1.5zM6 5.2l1.2-.6c.5 1 1 2.1 1.3 3.2l-1.3.5C6.9 7.2 6.5 6.2 6 5.2zM11 6h1.5l3 8h-1.6l-.7-2h-2.9l-.7 2H8zm-.2 4.6h1.9l-.95-2.75z"/></svg>';

spacetify.addStyle(`
  .stjr { display: grid; gap: 14px; white-space: normal; }
  .stjr-block { padding: 12px 14px; border-radius: 8px; background: var(--background-tinted-base, rgba(255,255,255,.07)); }
  .stjr-block h3 { margin: 0 0 4px; font-size: 12px; font-weight: 700; color: var(--text-subdued); display: flex; justify-content: space-between; align-items: center; }
  .stjr-block p { margin: 0; font-size: 18px; line-height: 26px; user-select: text; }
  .stjr-block button, .stjr-actions button { border: 0; border-radius: 999px; padding: 4px 12px; cursor: pointer; font: inherit; font-size: 12px;
    background: transparent; color: var(--text-subdued); }
  .stjr-block button:hover { color: var(--text-base); }
  .stjr-actions { display: flex; gap: 8px; }
  .stjr-actions button { padding: 8px 16px; font-size: 14px; font-weight: 700; background: var(--text-base); color: var(--background-base); }
  .stjr-none { color: var(--text-subdued); }
  .stjr-lyrics { display: grid; gap: 12px; }
  .stjr-line span { display: block; font-size: 15px; user-select: text; }
  .stjr-line em { display: block; font-style: normal; color: var(--text-subdued); font-size: 14px; user-select: text; }
`);

// ------------------------------------------------------------ kana

const toHiragana = (text) => text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const toKatakana = (text) => text.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

// Hepburn rōmaji back to hiragana, longest syllable first.
const SYLLABLES = {
  kya: "きゃ", kyu: "きゅ", kyo: "きょ", sha: "しゃ", shu: "しゅ", sho: "しょ", she: "しぇ", cha: "ちゃ", chu: "ちゅ", cho: "ちょ", che: "ちぇ",
  nya: "にゃ", nyu: "にゅ", nyo: "にょ", hya: "ひゃ", hyu: "ひゅ", hyo: "ひょ", mya: "みゃ", myu: "みゅ", myo: "みょ",
  rya: "りゃ", ryu: "りゅ", ryo: "りょ", gya: "ぎゃ", gyu: "ぎゅ", gyo: "ぎょ", bya: "びゃ", byu: "びゅ", byo: "びょ",
  pya: "ぴゃ", pyu: "ぴゅ", pyo: "ぴょ", shi: "し", chi: "ち", tsu: "つ",
  ja: "じゃ", ju: "じゅ", jo: "じょ", je: "じぇ", ji: "じ", fa: "ふぁ", fi: "ふぃ", fe: "ふぇ", fo: "ふぉ", fu: "ふ", ti: "てぃ", di: "でぃ", wi: "うぃ", we: "うぇ", va: "ゔぁ", vi: "ゔぃ", vu: "ゔ", ve: "ゔぇ", vo: "ゔぉ",
  ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ", ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご",
  sa: "さ", su: "す", se: "せ", so: "そ", za: "ざ", zu: "ず", ze: "ぜ", zo: "ぞ",
  ta: "た", te: "て", to: "と", da: "だ", de: "で", do: "ど", du: "づ",
  na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の", ha: "は", hi: "ひ", he: "へ", ho: "ほ",
  ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ", pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ",
  ma: "ま", mi: "み", mu: "む", me: "め", mo: "も", ya: "や", yu: "ゆ", yo: "よ",
  ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ", wa: "わ", wo: "を",
  a: "あ", i: "い", u: "う", e: "え", o: "お",
};

function romajiToHiragana(romaji) {
  const text = romaji
    .toLowerCase()
    .replace(/ā/g, "aa").replace(/ī/g, "ii").replace(/ū/g, "uu").replace(/ē/g, "ei").replace(/ō/g, "ou")
    .replace(/â/g, "aa").replace(/î/g, "ii").replace(/û/g, "uu").replace(/ê/g, "ei").replace(/ô/g, "ou");
  let out = "";
  for (let i = 0; i < text.length; ) {
    const c = text[i];
    if (!/[a-z]/.test(c)) {
      out += c === "'" || c === "’" ? "" : c === " " ? "" : c;
      i += 1;
      continue;
    }
    // A doubled consonant is a small tsu.
    if (c !== "n" && /[bcdfghjkmprstvwz]/.test(c) && text[i + 1] === c) {
      out += "っ";
      i += 1;
      continue;
    }
    if (c === "t" && text.startsWith("tch", i)) {
      out += "っ";
      i += 1;
      continue;
    }
    let found = false;
    for (const size of [3, 2, 1]) {
      const piece = text.slice(i, i + size);
      if (SYLLABLES[piece]) {
        out += SYLLABLES[piece];
        i += size;
        found = true;
        break;
      }
    }
    if (found) continue;
    if (c === "n") {
      out += "ん";
      i += 1;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

const simple = (romaji) =>
  romaji.replace(/ā/g, "aa").replace(/ī/g, "ii").replace(/ū/g, "uu").replace(/ē/g, "ei").replace(/ō/g, "ou")
    .replace(/Ā/g, "Aa").replace(/Ī/g, "Ii").replace(/Ū/g, "Uu").replace(/Ē/g, "Ei").replace(/Ō/g, "Ou");

// ------------------------------------------------------------ rōmaji

const kept = new Map();
async function romanise(lines) {
  const wanted = lines.filter((line) => JAPANESE.test(line) && !kept.has(line));
  // Several lines per request, separated by a sign Google keeps.
  for (let start = 0; start < wanted.length; ) {
    const batch = [];
    let size = 0;
    while (start < wanted.length && (size + wanted[start].length < 600 || !batch.length)) {
      size += wanted[start].length + SEPARATOR.length;
      batch.push(wanted[start++]);
    }
    const response = await fetch(ROMANISE + encodeURIComponent(batch.join(SEPARATOR)));
    if (!response.ok) throw new Error(`Google answered ${response.status}`);
    const data = await response.json();
    const text = ((data && data[0]) || []).map((part) => (part && part[3]) || "").join(" ");
    const parts = text.split("¶").map((part) => part.trim());
    if (parts.length === batch.length) batch.forEach((line, index) => kept.set(line, parts[index]));
    else if (batch.length === 1) kept.set(batch[0], text.trim());
    else {
      // The sign was lost: one line at a time.
      for (const line of batch) kept.set(line, (await romanise([line]))[0]);
    }
  }
  return lines.map((line) => (JAPANESE.test(line) ? kept.get(line) || line : line));
}

async function readings(text) {
  const [romaji] = await romanise([text]);
  const shown = spacetify.settings.get("romaji") === "simple" ? simple(romaji) : romaji;
  const hiragana = KANJI.test(text) ? romajiToHiragana(romaji) : toHiragana(text);
  return { romaji: shown, hiragana, katakana: toKatakana(hiragana) };
}

// ------------------------------------------------------------ names

async function namesOf(uri) {
  const kind = uri.split(":")[1];
  if (kind === "track") {
    const track = await spacetify.catalog.track(uri);
    return [track.name, ...track.artists.map((artist) => artist.name)];
  }
  if (kind === "album") {
    const album = await spacetify.catalog.album(uri);
    return [album.name, ...album.artists.map((artist) => artist.name)];
  }
  if (kind === "artist") return [(await spacetify.catalog.artist(uri)).name];
  if (kind === "playlist") return [(await spacetify.catalog.playlist(uri)).name];
  return [];
}

function block(title, text) {
  const box = document.createElement("div");
  box.className = "stjr-block";
  const head = document.createElement("h3");
  head.textContent = title;
  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = t("Copy", "Copier");
  copy.addEventListener("click", async () => {
    await navigator.clipboard.writeText(text);
    copy.textContent = t("Copied", "Copié");
    setTimeout(() => (copy.textContent = t("Copy", "Copier")), 1500);
  });
  head.append(copy);
  const body = document.createElement("p");
  body.textContent = text;
  box.append(head, body);
  return box;
}

async function lyricsView(uri, box) {
  const lyrics = await spacetify.catalog.lyrics(uri);
  const lines = lyrics ? lyrics.lines.map((line) => line.text).filter((line) => line.trim()) : [];
  if (!lines.some((line) => JAPANESE.test(line))) {
    const none = document.createElement("p");
    none.className = "stjr-none";
    none.textContent = lines.length ? t("These lyrics are not in Japanese.", "Ces paroles ne sont pas en japonais.") : t("Spotify has no lyrics for this song.", "Spotify n'a pas les paroles de ce titre.");
    box.replaceChildren(none);
    return;
  }
  let romaji = await romanise(lines);
  if (spacetify.settings.get("romaji") === "simple") romaji = romaji.map(simple);
  const list = document.createElement("div");
  list.className = "stjr-lyrics";
  lines.forEach((line, index) => {
    const row = document.createElement("div");
    row.className = "stjr-line";
    const original = document.createElement("span");
    original.textContent = line;
    row.append(original);
    if (romaji[index] !== line) {
      const reading = document.createElement("em");
      reading.textContent = romaji[index];
      row.append(reading);
    }
    list.append(row);
  });
  box.replaceChildren(list);
}

async function show(uri) {
  const box = document.createElement("div");
  box.className = "stjr";
  box.textContent = t("Reading…", "Lecture…");
  const popup = spacetify.ui.popup({ title: t("Japanese reading", "Lecture du japonais"), content: box, width: 600 });
  try {
    const names = [...new Set((await namesOf(uri)).filter((name) => JAPANESE.test(name)))];
    if (!popup.element.isConnected) return;
    const parts = [];
    for (const name of names) {
      const read = await readings(name);
      parts.push(block(name, `${read.romaji}`), block(t("Hiragana", "Hiragana"), read.hiragana), block(t("Katakana", "Katakana"), read.katakana));
    }
    if (!parts.length) {
      const none = document.createElement("p");
      none.className = "stjr-none";
      none.textContent = t("There is no Japanese in this name.", "Il n'y a pas de japonais dans ce nom.");
      parts.push(none);
    }
    if (uri.startsWith("spotify:track:")) {
      const actions = document.createElement("div");
      actions.className = "stjr-actions";
      const lyrics = document.createElement("button");
      lyrics.type = "button";
      lyrics.textContent = t("Lyrics in rōmaji", "Paroles en rōmaji");
      const holder = document.createElement("div");
      lyrics.addEventListener("click", () => {
        lyrics.remove();
        holder.textContent = t("Reading the lyrics…", "Lecture des paroles…");
        lyricsView(uri, holder).catch((error) => {
          spacetify.log.warn(error);
          holder.textContent = t("The lyrics could not be read.", "Les paroles n'ont pas pu être lues.");
        });
      });
      actions.append(lyrics);
      parts.push(actions, holder);
    }
    box.replaceChildren(...parts);
  } catch (error) {
    spacetify.log.warn(error);
    box.textContent = t("It could not be read: check the connection and try again.", "Impossible de le lire : vérifie la connexion et réessaie.");
  }
}

// ------------------------------------------------------------ entries

let pieces = [];
let button = null;
function build() {
  for (const piece of pieces) piece.remove();
  pieces = [
    spacetify.ui.contextMenuItem({
      label: t("Japanese reading", "Lecture du japonais"),
      icon: ICON,
      when: (target) => ["track", "album", "artist", "playlist"].includes(target.type) && (!target.uris || target.uris.length <= 1),
      onClick: (target) => show(target.uri),
    }),
  ];
  button = null;
  follow(spacetify.player.state());
}

// The button only shows while a song with Japanese in its name plays.
function follow(now) {
  const track = now && now.track;
  const wanted =
    spacetify.settings.get("button") &&
    track &&
    track.type === "track" &&
    [track.name, ...track.artists.map((artist) => artist.name)].some((name) => JAPANESE.test(name));
  if (wanted && !button) {
    button = spacetify.ui.playbarButton({
      label: t("Japanese reading", "Lecture du japonais"),
      icon: ICON,
      onClick: () => {
        const playing = spacetify.player.state();
        if (playing && playing.track) show(playing.track.uri);
      },
    });
    pieces.push(button);
  } else if (!wanted && button) {
    button.remove();
    pieces = pieces.filter((piece) => piece !== button);
    button = null;
  }
}

build();
spacetify.settings.onChange(build);
spacetify.player.ready().then(() => {
  follow(spacetify.player.state());
  spacetify.player.onTrackChange(() => follow(spacetify.player.state()));
}, () => {});
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
