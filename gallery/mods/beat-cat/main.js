// Beat Cat: a cat that nods on the beat.
//
// The tempo of each song comes from Spotify's own analysis of it; the cat
// counts the beats from the song's position, so it stays on time after a
// pause or a jump. It stops when the music stops, and sits still on songs
// with no clear beat. It is drawn in code, next to the song's name.

const ID = "stbc-cat";
const WIDGET = '[data-testid="now-playing-widget-v2"]';
const COATS = {
  ginger: { fur: "#e8964a", line: "#8a4a17", mark: "#c46a28", eye: "#3f7d2c" },
  black: { fur: "#2c2c31", line: "#0d0d10", mark: "#3b3b42", eye: "#d9b92b" },
  white: { fur: "#f4f1ec", line: "#8f8a84", mark: "#e3ded6", eye: "#3b8fd1" },
  grey: { fur: "#9095a0", line: "#4a4e57", mark: "#767b86", eye: "#d9b92b" },
  tabby: { fur: "#a98763", line: "#4f3a25", mark: "#6e5137", eye: "#5d8a2c" },
};

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

spacetify.addStyle(`
  #${ID} { width: 44px; height: 44px; flex-shrink: 0; margin-left: 14px; }
`);

const coat = () => COATS[spacetify.settings.get("color")] || COATS.ginger;

// ------------------------------------------------------------ the beat

let tempo = 0;
let songUri = null;
let now = { position: 0, isPlaying: false, at: 0 };

async function readTempo(track) {
  songUri = track && track.type === "track" ? track.uri : null;
  tempo = 0;
  if (!songUri) return;
  const asked = songUri;
  const features = await spacetify.catalog.audioFeatures(asked).catch(() => null);
  if (asked !== songUri) return;
  tempo = features && features.tempo > 30 && features.tempo < 260 ? features.tempo : 0;
}

// Where we are between two beats: 0 on the beat, going to 1.
function phase() {
  if (!tempo || !now.isPlaying) return null;
  const position = now.position + (Date.now() - now.at);
  const beats = (position / 60000) * tempo * (spacetify.settings.get("half") ? 0.5 : 1);
  return beats - Math.floor(beats);
}

// ------------------------------------------------------------ drawing

function draw(ctx, look, nod) {
  ctx.lineCap = "round";
  const stroke = (color, width) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const fill = () => {
    ctx.fillStyle = look.fur;
    ctx.fill();
    stroke(look.line, 2);
  };
  // Tail, swaying with the beat.
  ctx.beginPath();
  ctx.moveTo(18, 54);
  ctx.bezierCurveTo(4, 56, 4 + nod * 4, 44, 8 + nod * 6, 34);
  stroke(look.line, 7);
  stroke(look.fur, 4);
  // Body.
  ctx.beginPath();
  ctx.ellipse(30, 47, 14, 13, 0, 0, Math.PI * 2);
  fill();
  ctx.beginPath();
  ctx.ellipse(30, 50, 7, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = look.mark;
  ctx.globalAlpha = 0.45;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Head, going down on the beat.
  const hx = 32 + nod * 1.5;
  const hy = 24 + nod * 5;
  const tilt = nod * 0.12;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(-12, -4);
  ctx.lineTo(-10, -17);
  ctx.lineTo(-3, -10);
  ctx.lineTo(3, -10);
  ctx.lineTo(10, -17);
  ctx.lineTo(12, -4);
  ctx.arc(0, 0, 12.5, -0.2, Math.PI + 0.2);
  ctx.closePath();
  fill();
  for (const x of [-6, 6]) {
    ctx.beginPath();
    if (nod > 0.5) {
      ctx.moveTo(x - 3, 0);
      ctx.quadraticCurveTo(x, 2.5, x + 3, 0);
      stroke(look.line, 1.6);
    } else {
      ctx.ellipse(x, -0.5, 2.3, 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = look.eye;
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.fillRect(x - 0.7, -2.2, 1.4, 3.4);
    }
  }
  ctx.beginPath();
  ctx.moveTo(-1.5, 4);
  ctx.lineTo(1.5, 4);
  ctx.lineTo(0, 5.8);
  ctx.fillStyle = "#e07888";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 5.8);
  ctx.quadraticCurveTo(-2, 8.5, -4, 7);
  ctx.moveTo(0, 5.8);
  ctx.quadraticCurveTo(2, 8.5, 4, 7);
  stroke(look.line, 1.1);
  ctx.restore();
  // Paws.
  for (const x of [24, 36]) {
    ctx.beginPath();
    ctx.ellipse(x, 59, 4, 2.6, 0, 0, Math.PI * 2);
    fill();
  }
}

// ------------------------------------------------------------ in the bar

const canvas = document.createElement("canvas");
canvas.id = ID;
canvas.setAttribute("role", "img");

// Next to the song's name, after the like button.
function place() {
  const widget = document.querySelector(WIDGET);
  if (widget && canvas.parentElement !== widget) widget.append(canvas);
}

let lastNod = -1;
function frame() {
  requestAnimationFrame(frame);
  if (!canvas.isConnected || document.hidden) return;
  const where = phase();
  // A quick drop on the beat, then a slower rise.
  const nod = where === null ? 0 : where < 0.18 ? where / 0.18 : Math.max(0, 1 - (where - 0.18) / 0.5);
  const rounded = Math.round(nod * 40) / 40;
  if (rounded === lastNod) return;
  lastNod = rounded;
  const ratio = window.devicePixelRatio || 1;
  const pixels = 44;
  if (canvas.width !== pixels * ratio) {
    canvas.width = canvas.height = pixels * ratio;
    canvas.style.width = canvas.style.height = `${pixels}px`;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const scale = (pixels * ratio) / 64;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw(ctx, coat(), rounded);
}

function label() {
  canvas.setAttribute("aria-label", tempo ? t(`A cat nodding at ${Math.round(tempo)} beats a minute`, `Un chat qui bat la mesure à ${Math.round(tempo)} pulsations par minute`) : t("A cat", "Un chat"));
}

spacetify.observe(WIDGET, place);
spacetify.settings.onChange(() => (lastNod = -1));
spacetify.player.ready().then(
  () => {
    const update = (state) => {
      now = state ? { position: state.position, isPlaying: state.isPlaying, at: Date.now() } : { position: 0, isPlaying: false, at: 0 };
    };
    update(spacetify.player.state());
    spacetify.player.onChange(update);
    const song = spacetify.player.state();
    readTempo(song && song.track).then(label);
    spacetify.player.onTrackChange((track) => readTempo(track).then(label));
    place();
    requestAnimationFrame(frame);
  },
  () => {},
);
