// Library Backup: your library in a file.
//
// "Save a backup" writes one file with every playlist of your library (the
// songs of the ones you made, the address of the others) and your Liked
// Songs. "Put back" reads such a file and shows what is missing today: the
// playlists you made that are gone are made again, with their songs, and
// the liked songs that are no longer liked are liked again. Nothing is
// changed before you say so, and nothing leaves your computer.
//
// The backup also keeps your settings: those of your spacetify extensions
// and Spotify's own display choices (columns, sidebar width, sort order…).
// They come back on another computer, or on another account.

const FORMAT = "spacetify-library-backup";

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

const ICON =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h9A1.5 1.5 0 0 1 14 2.5v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13.5zm1.5 0v3h9v-3zm0 4.5v6.5h9V7zm3 1.5h3V10h-3z"/></svg>';

spacetify.addStyle(`
  .stlb { display: flex; flex-direction: column; gap: 14px; white-space: normal; }
  .stlb p { margin: 0; line-height: 21px; }
  .stlb-quiet { color: var(--text-subdued); font-size: 13px; }
  .stlb-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .stlb-btn { padding: 8px 16px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer;
    background: var(--text-base); color: var(--background-base); }
  .stlb-btn.stlb-alt { background: transparent; color: var(--text-base); border: 1px solid var(--essential-subdued, #727272); }
  .stlb-btn:disabled { opacity: .5; cursor: default; }
  .stlb ul { margin: 0; padding-left: 20px; max-height: 30vh; overflow-y: auto; }
  .stlb li { margin: 2px 0; }
  .stlb label { display: flex; gap: 8px; align-items: center; }
`);

const day = () => new Date().toISOString().slice(0, 10);

// ------------------------------------------------------------ settings

// Spotify keeps its display choices under "<account>:", spacetify keeps
// extension settings and data under "spacetify:". Spotify's statistics
// and caches are left out: they are not settings.
const ACCOUNT_KEY = /^([a-z0-9]{20,}):(.+)$/;
// What extensions only keep to go faster, read again by them anyway.
const CACHES = ["spacetify:dj-info"];

async function myAccount() {
  try {
    const own = (await spacetify.library.playlists()).find((playlist) => playlist.isOwnedBySelf && playlist.owner && playlist.owner.uri);
    if (own) return own.owner.uri.split(":")[2];
  } catch {}
  // No playlist of your own: the account with the most choices kept.
  const counts = {};
  for (const key of Object.keys(localStorage)) {
    const found = key.match(ACCOUNT_KEY);
    if (found) counts[found[1]] = (counts[found[1]] || 0) + 1;
  }
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || null;
}

async function readSettings() {
  const account = await myAccount();
  const spacetifyKeys = {};
  const spotifyKeys = {};
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("spacetify:") && !CACHES.includes(key)) spacetifyKeys[key] = localStorage.getItem(key);
    const found = account && key.match(ACCOUNT_KEY);
    if (found && found[1] === account) spotifyKeys[found[2]] = localStorage.getItem(key);
  }
  // The AI artists list is read again from GitHub: only your own choices are kept.
  const ai = spacetifyKeys["spacetify:ai-artist-blocker"];
  if (ai) {
    try {
      const { ai: marked = [], human = [] } = JSON.parse(ai);
      spacetifyKeys["spacetify:ai-artist-blocker"] = JSON.stringify({ ai: marked, human });
    } catch {
      delete spacetifyKeys["spacetify:ai-artist-blocker"];
    }
  }
  return { spacetify: spacetifyKeys, spotify: spotifyKeys };
}

async function writeSettings(settings) {
  const account = await myAccount();
  for (const [key, value] of Object.entries(settings.spacetify || {})) {
    if (key.startsWith("spacetify:") && typeof value === "string") localStorage.setItem(key, value);
  }
  if (account) {
    for (const [key, value] of Object.entries(settings.spotify || {})) {
      if (typeof value === "string") localStorage.setItem(`${account}:${key}`, value);
    }
  }
}

async function makeBackup(say) {
  const playlists = await spacetify.library.playlists();
  const saved = [];
  for (const [index, playlist] of playlists.entries()) {
    say(t(`Reading playlist ${index + 1} / ${playlists.length}…`, `Lecture de la playlist ${index + 1} / ${playlists.length}…`));
    const entry = { uri: playlist.uri, name: playlist.name, mine: playlist.isOwnedBySelf };
    if (playlist.isOwnedBySelf) {
      entry.description = playlist.description;
      entry.tracks = (await spacetify.library.tracks(playlist.uri).catch(() => [])).map((track) => track.uri);
    } else if (playlist.owner) {
      entry.owner = playlist.owner.name;
    }
    saved.push(entry);
  }
  say(t("Reading Liked Songs…", "Lecture des titres likés…"));
  const liked = (await spacetify.library.tracks("spotify:collection")).map((track) => track.uri);
  say(t("Reading settings…", "Lecture des réglages…"));
  const settings = await readSettings();
  return { format: FORMAT, version: 2, made: new Date().toISOString(), playlists: saved, liked, settings };
}

function download(name, data) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
  link.download = name;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(link.href);
    link.remove();
  }, 1000);
}

const readFile = () =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("change", () => resolve(input.files && input.files[0] ? input.files[0] : null));
    input.click();
  });

function list(items) {
  const ul = document.createElement("ul");
  for (const text of items.slice(0, 200)) {
    const li = document.createElement("li");
    li.textContent = text;
    ul.append(li);
  }
  if (items.length > 200) {
    const li = document.createElement("li");
    li.textContent = t(`and ${items.length - 200} more`, `et ${items.length - 200} de plus`);
    ul.append(li);
  }
  return ul;
}

function check(text, on) {
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = on;
  label.append(box, document.createTextNode(text));
  return { label, box };
}

// What a backup has that the library lost, and the button to put it back.
async function restore(backup, area) {
  area.replaceChildren(document.createTextNode(t("Comparing with your library…", "Comparaison avec ta bibliothèque…")));
  const today = await spacetify.library.playlists();
  const names = new Set(today.map((playlist) => playlist.name));
  const uris = new Set(today.map((playlist) => playlist.uri));
  const lost = (backup.playlists || []).filter(
    (playlist) => playlist.mine && Array.isArray(playlist.tracks) && !uris.has(playlist.uri) && !names.has(playlist.name),
  );
  const others = (backup.playlists || []).filter((playlist) => !playlist.mine && !uris.has(playlist.uri));
  // Compared with Liked Songs as the backup read it, so a song Spotify now
  // plays in another version is not liked a second time.
  const wanted = (backup.liked || []).filter((uri) => /^spotify:track:[A-Za-z0-9]+$/.test(uri));
  const likedNow = new Set((await spacetify.library.tracks("spotify:collection")).map((track) => track.uri));
  const unliked = wanted.filter((uri) => !likedNow.has(uri));

  area.replaceChildren();
  const when = document.createElement("p");
  when.className = "stlb-quiet";
  when.textContent = t(`Backup of ${String(backup.made).slice(0, 10)}.`, `Sauvegarde du ${String(backup.made).slice(0, 10)}.`);
  area.append(when);
  const settings = backup.settings || null;
  const settingCount = settings ? Object.keys(settings.spacetify || {}).length + Object.keys(settings.spotify || {}).length : 0;
  if (!lost.length && !unliked.length && !others.length && !settingCount) {
    area.append(document.createTextNode(t("Nothing is missing: your library has everything of this backup.", "Rien ne manque : ta bibliothèque a tout ce que contient cette sauvegarde.")));
    return;
  }
  const choices = [];
  if (lost.length) {
    const choice = check(t(lost.length === 1 ? "Make again the playlist you made that is gone:" : `Make again the ${lost.length} playlists you made that are gone:`, lost.length === 1 ? "Refaire la playlist que tu avais faite et qui a disparu :" : `Refaire les ${lost.length} playlists que tu avais faites et qui ont disparu :`), true);
    area.append(choice.label, list(lost.map((playlist) => `${playlist.name} (${playlist.tracks.length})`)));
    choices.push({ choice, run: async (say) => {
      for (const [index, playlist] of lost.entries()) {
        say(t(`Making playlist ${index + 1} / ${lost.length}…`, `Création de la playlist ${index + 1} / ${lost.length}…`));
        await spacetify.library.createPlaylist(playlist.name, { tracks: playlist.tracks, description: playlist.description || "" });
      }
    } });
  }
  if (unliked.length) {
    const choice = check(t(unliked.length === 1 ? "Like again 1 song that is no longer liked" : `Like again ${unliked.length} songs that are no longer liked`, unliked.length === 1 ? "Liker à nouveau 1 titre qui ne l'est plus" : `Liker à nouveau ${unliked.length} titres qui ne le sont plus`), true);
    area.append(choice.label);
    choices.push({ choice, run: async (say) => {
      for (let start = 0; start < unliked.length; start += 50) {
        say(t(`Liking songs… ${start} / ${unliked.length}`, `Ajout aux titres likés… ${start} / ${unliked.length}`));
        await spacetify.library.save(unliked.slice(start, start + 50));
      }
    } });
  }
  let reload = false;
  if (settingCount) {
    const choice = check(
      t("Put back the settings of this backup (your extensions' and Spotify's display choices); Spotify reloads after", "Remettre les réglages de cette sauvegarde (ceux de tes extensions et l'affichage de Spotify) ; Spotify se recharge après"),
      false,
    );
    area.append(choice.label);
    choices.push({ choice, run: async (say) => {
      say(t("Putting settings back…", "Remise des réglages…"));
      await writeSettings(settings);
      reload = true;
    } });
  }
  if (others.length) {
    const note = document.createElement("p");
    note.className = "stlb-quiet";
    note.textContent = t(
      others.length === 1 ? "1 playlist by someone else is no longer in your library; open it to follow it again:" : `${others.length} playlists by other people are no longer in your library; open them to follow them again:`,
      others.length === 1 ? "1 playlist de quelqu'un d'autre n'est plus dans ta bibliothèque ; ouvre-la pour la suivre à nouveau :" : `${others.length} playlists d'autres personnes ne sont plus dans ta bibliothèque ; ouvre-les pour les suivre à nouveau :`,
    );
    const links = document.createElement("div");
    links.className = "stlb-row";
    for (const playlist of others.slice(0, 30)) {
      const open = document.createElement("button");
      open.className = "stlb-btn stlb-alt";
      open.textContent = playlist.name;
      open.addEventListener("click", () => spacetify.navigate(`/playlist/${playlist.uri.split(":")[2]}`));
      links.append(open);
    }
    area.append(note, links);
  }
  if (!choices.length) return;
  const status = document.createElement("p");
  status.className = "stlb-quiet";
  const go = document.createElement("button");
  go.className = "stlb-btn";
  go.textContent = t("Put back", "Remettre");
  go.addEventListener("click", async () => {
    go.disabled = true;
    try {
      for (const { choice, run } of choices) if (choice.box.checked) await run((text) => (status.textContent = text));
      status.textContent = t("Done: everything chosen is back.", "Fait : tout ce qui était coché est revenu.");
      if (reload) setTimeout(() => location.reload(), 1500);
    } catch (error) {
      spacetify.log.warn(error);
      status.textContent = t(
        "Spotify stopped halfway: open the backup again to put back the rest.",
        "Spotify s'est arrêté en route : rouvre la sauvegarde pour remettre le reste.",
      );
    }
  });
  area.append(go, status);
}

function open() {
  const box = document.createElement("div");
  box.className = "stlb";
  const intro = document.createElement("p");
  intro.textContent = t(
    "A backup is one file with your playlists, their songs, your Liked Songs and your settings. Keep it somewhere safe: if a playlist disappears, it can come back from it.",
    "Une sauvegarde est un fichier avec tes playlists, leurs titres, tes titres likés et tes réglages. Garde-le en lieu sûr : si une playlist disparaît, elle pourra revenir grâce à lui.",
  );
  const row = document.createElement("div");
  row.className = "stlb-row";
  const make = document.createElement("button");
  make.className = "stlb-btn";
  make.textContent = t("Save a backup", "Faire une sauvegarde");
  const back = document.createElement("button");
  back.className = "stlb-btn stlb-alt";
  back.textContent = t("Put back from a backup…", "Remettre depuis une sauvegarde…");
  row.append(make, back);
  const status = document.createElement("p");
  status.className = "stlb-quiet";
  const area = document.createElement("div");
  area.className = "stlb";
  box.append(intro, row, status, area);
  spacetify.ui.popup({ title: t("Library backup", "Sauvegarde de la bibliothèque"), content: box, width: 600 });

  make.addEventListener("click", async () => {
    make.disabled = true;
    try {
      const backup = await makeBackup((text) => (status.textContent = text));
      download(`spotify-backup-${day()}.json`, backup);
      const lists = backup.playlists.length;
      const songs = backup.liked.length;
      status.textContent = t(
        `Saved: ${lists} playlist${lists === 1 ? "" : "s"}, ${songs} liked song${songs === 1 ? "" : "s"} and your settings, in your Downloads folder.`,
        `Sauvegardé : ${lists} playlist${lists > 1 ? "s" : ""}, ${songs} titre${songs > 1 ? "s" : ""} liké${songs > 1 ? "s" : ""} et tes réglages, dans ton dossier Téléchargements.`,
      );
    } catch (error) {
      spacetify.log.warn(error);
      status.textContent = t("Your library could not be read.", "Impossible de lire ta bibliothèque.");
    } finally {
      make.disabled = false;
    }
  });
  back.addEventListener("click", async () => {
    const file = await readFile();
    if (!file) return;
    let backup = null;
    try {
      backup = JSON.parse(await file.text());
    } catch {}
    if (!backup || backup.format !== FORMAT) {
      status.textContent = t("This file is not a backup made by Library Backup.", "Ce fichier n'est pas une sauvegarde faite par Library Backup.");
      return;
    }
    status.textContent = "";
    restore(backup, area).catch((error) => {
      spacetify.log.warn(error);
      area.textContent = t("Your library could not be read.", "Impossible de lire ta bibliothèque.");
    });
  });
}

let button = null;
function build() {
  if (button) button.remove();
  button = spacetify.ui.topbarButton({ label: t("Library backup", "Sauvegarde de la bibliothèque"), icon: ICON, onClick: open });
}
build();
new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
