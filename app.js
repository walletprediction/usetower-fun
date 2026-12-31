// ===================== CENTRALIZED LAUNCH CONFIG =====================
// At launch: set ca to the new mint and liveMode to true, then push to main.
const TOKEN_CONFIG = {
  name: "Tower",
  ticker: "$TOWER",
  xHandle: "@usetowerfun",    // empty shows just "X"
  xUrl: "https://x.com/usetowerfun",
  domain: "usetower.fun",
  ca: "J5viSSGQ5tXd4jhLMgX7YyrKQL5UZWKeMhgSQBiwpump",                 // contract address / mint: empty until launch
  liveMode: true,        // false = pre-launch + simulator; true = live MC drives the tower
  demoStartMc: 4000,      // pre-launch starting market cap
  demoAmbient: false,     // keep the pre-launch market cap steady until launch
  pollIntervalMs: 2000,
  supply: 1e9,            // pump.fun supply, used to turn Jupiter price into MC
};
// =====================================================================

const MIN_MC = 4000;
const MAX_MC = 1000000;
const SOL_MINT = "So11111111111111111111111111111111111111112";

const ZONES = [
  { key: "ground",  name: "Ground",       mc: 4000,    short: "Ground" },
  { key: "trees",   name: "Treetops",     mc: 10000,   short: "Treetops" },
  { key: "clouds",  name: "Clouds",       mc: 25000,   short: "Clouds" },
  { key: "strato",  name: "Stratosphere", mc: 75000,   short: "Strato" },
  { key: "orbit",   name: "Orbit",        mc: 150000,  short: "Orbit" },
  { key: "moon",    name: "Moon",         mc: 350000,  short: "Moon" },
  { key: "deep",    name: "Deep Space",   mc: 750000,  short: "Deep" },
];
const ZONE_LABEL_MC = { ground: 5000 };

// Block palettes per zone: [main, alt, accent] + trim + window
const PAL = {
  ground: { cols: ["#F6F1E6", "#EFE6D6", "#E2704F", "#F6F1E6", "#E9DCC8"], trim: "#C9553A", side: "#D9CBB4", win: "#7FB3D5", ink: "#5A4636" },
  trees:  { cols: ["#F4EFE3", "#1FB3A6", "#F4EFE3", "#F2B632", "#1AA093"], trim: "#0E7C74", side: "#CFC4AE", win: "#FFF4CF", ink: "#23403C" },
  clouds: { cols: ["#2C62DC", "#F0C25A", "#3A72EA", "#F6F1E6", "#2456C8"], trim: "#FFD978", side: "#1B44A6", win: "#DCEBFF", ink: "#0E2240" },
  strato: { cols: ["#0F8F74", "#16202E", "#12A184", "#1B2738", "#0C7A64"], trim: "#3DF0E0", side: "#0A1A22", win: "#7FFFF0", ink: "#DFFFFA" },
  orbit:  { cols: ["#141B2B", "#0E7F78", "#1A2336", "#111827", "#0B6B66"], trim: "#46F5E4", side: "#070B14", win: "#8FFFF2", ink: "#DFFFFA" },
  moon:   { cols: ["#F4C64E", "#FFF3CF", "#E9B233", "#F8D878", "#FFF6DC"], trim: "#FFF8E4", side: "#C8901E", win: "#FFFFFF", ink: "#6B4A08" },
  deep:   { cols: ["#F6D36B", "#1C2440", "#3DEEDC", "#F2C14E", "#232C4E"], trim: "#FFE59A", side: "#0E1326", win: "#FFFFFF", ink: "#FFF4D0" },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const LOG_MIN = Math.log(MIN_MC), LOG_MAX = Math.log(MAX_MC);
const mcToT = (mc) => clamp((Math.log(clamp(mc, MIN_MC, MAX_MC)) - LOG_MIN) / (LOG_MAX - LOG_MIN), 0, 1);
const tToMc = (t) => Math.exp(LOG_MIN + clamp(t, 0, 1) * (LOG_MAX - LOG_MIN));

function formatMc(v) {
  // Values that would round up to 1000K (e.g. $999.6K) are shown in millions instead.
  if (v >= 1e6 || (v >= 1e3 && Number((v / 1e3).toFixed(1)) >= 1000)) {
    const m = v / 1e6;
    if (m >= 10) return "$" + m.toFixed(0) + "M";
    const two = m.toFixed(2);
    return "$" + (two.endsWith("0") ? m.toFixed(1) : two) + "M";
  }
  if (v >= 1e3) return "$" + (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return "$" + Math.round(v);
}
function zoneIndexForMc(mc) {
  let idx = 0;
  for (let i = 0; i < ZONES.length; i++) if (mc >= ZONES[i].mc) idx = i;
  return idx;
}
function mcAtFloors(f) { return tToMc((f - MIN_FLOORS) / (MAX_FLOORS - MIN_FLOORS)); }
function zoneForFloor(f, floorsFloat) {
  // zone of a floor = zone of the MC at which that floor is the top
  // a floor belongs to the zone of the MC at which it was finished (its top edge)
  const mc = mcAtFloors(f + 1);
  // palette tiers: gold starts arriving just under the Moon so the crown is solar gold at $1M
  if (mc >= 750000) return "deep";
  if (mc >= 300000) return "moon";
  if (mc >= 150000) return "orbit";
  if (mc >= 75000) return "strato";
  if (mc >= 25000) return "clouds";
  if (mc >= 10000) return "trees";
  return "ground";
}

// floors: smooth log scale. $4K -> 2 floors, $10M -> 120 floors
const MIN_FLOORS = 2, MAX_FLOORS = 120;
const floorsForMc = (mc) => MIN_FLOORS + mcToT(mc) * (MAX_FLOORS - MIN_FLOORS);

const ALT_STOPS = [[4000, 40], [5000, 120], [10000, 900], [25000, 8000], [75000, 45000], [150000, 408000], [350000, 384400000], [750000, 2.2e9], [1000000, 6e9]];
function altitudeForMc(mc) {
  mc = clamp(mc, MIN_MC, MAX_MC);
  let m = ALT_STOPS[0][1];
  for (let i = 0; i < ALT_STOPS.length - 1; i++) {
    const [m0, a0] = ALT_STOPS[i], [m1, a1] = ALT_STOPS[i + 1];
    if (mc >= m0 && mc <= m1) {
      const k = (Math.log(mc) - Math.log(m0)) / (Math.log(m1) - Math.log(m0));
      m = Math.exp(Math.log(a0) + k * (Math.log(a1) - Math.log(a0)));
      break;
    }
  }
  return formatAlt(m);
}
function formatAlt(m) {
  if (m < 1000) return Math.round(m / 10) * 10 + " m";
  const km = m / 1000;
  if (km < 1000) return km.toFixed(km < 10 ? 1 : 0) + " km";
  if (km < 1e6) return Math.round(km / 1000) + "K km";
  return (km / 1e6).toFixed(1) + "M km";
}

// ===================== STATE =====================
const state = {
  mc: TOKEN_CONFIG.demoStartMc,
  targetMc: TOKEN_CONFIG.demoStartMc,
  floors: floorsForMc(TOKEN_CONFIG.demoStartMc),
  simOverride: false,
  simOpen: false,
  inspecting: false,
  inspectTop: 0,       // world-y of camera top anchor when inspecting
  camTop: 0,
  shake: 0,
  time: 0,
  blocks: [],          // falling crane blocks
  rubble: [],
  fire: [],
  pops: [],
  dust: [],
  dragon: null,
  crane: { swing: 0, hookY: 0, carrying: null },
  zoneIdx: 0,
  lastZoneIdx: -1,
  feed: [],
  builders: [],
};

const $ = (id) => document.getElementById(id);
const el = {
  stage: $("stage"), cv: $("cv"),
  brand: $("brand-word"), ticker: $("bar-ticker"), altZone: $("alt-zone"), altFloor: $("alt-floor"), altDot: $("alt-dot"),
  caText: $("ca-text"), caPill: $("ca-pill"), xLink: $("x-link"), xHandle: $("x-handle"),
  introMode: $("intro-mode"), introDot: $("intro-dot"),
  feedTitle: $("feed-title"), feedDot: $("feed-dot"), feedList: $("feed-list"),
  mmRail: $("mm-rail"), mmView: $("mm-view"), mmMarks: $("mm-marks"), mmCursor: $("mm-cursor"), mmTop: $("mm-top"),
  dockTag: $("dock-tag"), dockMc: $("dock-mc"), dockFloor: $("dock-floor"), dockAlt: $("dock-alt"), dockZone: $("dock-zone-name"), zoneDot: $("zone-dot"),
  btnSound: $("btn-sound"), icoMuted: $("ico-muted"), icoSound: $("ico-sound"), btnSim: $("btn-sim"),
  sheet: $("sim-sheet"), simTicker: $("sim-ticker"), simVal: $("sim-val"), simFloor: $("sim-floor"), simZone: $("sim-zone"), simAlt: $("sim-alt"), simNext: $("sim-next"),
  presets: $("sim-presets"), range: $("sim-range"), backLive: $("btn-back-live"), backLiveLabel: $("back-live-label"), closeSim: $("btn-close-sim"),
  toast: $("toast"),
};
const ctx = el.cv.getContext("2d");
let W = 0, H = 0, DPR = 1;

// ===================== SOUND (WebAudio, muted until first interaction) =====================
const sound = { ctx: null, enabled: false, unlocked: false, master: null };
function ensureAudio() {
  if (sound.ctx) return;
  try {
    sound.ctx = new (window.AudioContext || window.webkitAudioContext)();
    sound.master = sound.ctx.createGain();
    sound.master.gain.value = 0.5;
    sound.master.connect(sound.ctx.destination);
  } catch (_) {}
}
function unlockAudio() {
  if (sound.unlocked) return;
  sound.unlocked = true;
  sound.unlockedAt = performance.now();
  ensureAudio();
  if (sound.ctx && sound.ctx.state === "suspended") sound.ctx.resume().catch(() => {});
  sound.enabled = true;
  syncSoundIcon();
}
function syncSoundIcon() {
  el.icoMuted.hidden = sound.enabled;
  el.icoSound.hidden = !sound.enabled;
}
function tone(freq, dur, type = "sine", gain = 0.2, slideTo = null, delay = 0) {
  if (!sound.enabled || !sound.ctx) return;
  const c = sound.ctx, t0 = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(sound.master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, gain = 0.25, freq = 800, type = "lowpass", delay = 0) {
  if (!sound.enabled || !sound.ctx) return;
  const c = sound.ctx, t0 = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f); f.connect(g); g.connect(sound.master);
  src.start(t0);
}
const sfx = {
  crane() { tone(520, 0.25, "triangle", 0.06, 380); noise(0.3, 0.05, 2400, "highpass"); },
  thud(big) { tone(big ? 70 : 95, 0.28, "sine", big ? 0.5 : 0.32, 40); noise(0.12, big ? 0.3 : 0.18, 500); },
  chime() { [660, 880, 1320].forEach((f, i) => tone(f, 0.5, "sine", 0.16, null, i * 0.09)); },
  roar() { tone(120, 0.9, "sawtooth", 0.22, 55); noise(0.9, 0.22, 700); },
  fire() { noise(0.8, 0.3, 1400, "bandpass"); tone(200, 0.6, "sawtooth", 0.06, 90); },
  crash() { noise(0.4, 0.3, 900); tone(80, 0.3, "square", 0.12, 40); },
};

// ===================== LAYOUT =====================
const FH = 40;            // floor height in world px
const TW = 270;           // tower width
let towerX = 0;           // tower left
function floorTopY(f) { return f * FH; } // world y (up positive) of the top of floor f (f floors stacked => top at f*FH)

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  el.cv.width = Math.round(W * DPR); el.cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  towerX = Math.round(W * 0.5 - TW / 2 + (W > 1100 ? 150 : 0));
}
window.addEventListener("resize", resize);
resize();

// camera: world y shown at screen y. anchor = screen position where the tower top sits.
const topAnchorY = () => Math.round(H * 0.47);
const groundScreenBase = () => H - 118; // ground line when tower is short
function sy(worldY, camTopWorld) { return topAnchorY() + (camTopWorld - worldY); }

// ===================== SKY =====================
// sky palettes keyed by camera altitude t (0 ground .. 1 deep space)
const SKY = [
  { t: 0.00, top: "#2F80ED", mid: "#6FB3F5", bot: "#C9E8FB" }, // alpine cobalt
  { t: 0.17, top: "#2A74E0", mid: "#62A8F0", bot: "#BFE3FA" }, // treetops
  { t: 0.33, top: "#1F5FC9", mid: "#4E93E6", bot: "#A9D6F7" }, // clouds
  { t: 0.47, top: "#153E8C", mid: "#2C62B8", bot: "#6E9FDC" }, // stratosphere
  { t: 0.62, top: "#0A1B45", mid: "#12306E", bot: "#23488F" }, // orbit
  { t: 0.73, top: "#070E2C", mid: "#0E1C4A", bot: "#1B2E66" }, // moon
  { t: 0.90, top: "#04061A", mid: "#0A0B2A", bot: "#141238" }, // deep space
  { t: 1.00, top: "#02030E", mid: "#070820", bot: "#120E2C" },
];
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return "rgb(" + A.map((v, i) => Math.round(lerp(v, B[i], t))).join(",") + ")";
}
function skyAt(t) {
  t = clamp(t, 0, 1);
  for (let i = 0; i < SKY.length - 1; i++) {
    if (t <= SKY[i + 1].t) {
      const k = (t - SKY[i].t) / (SKY[i + 1].t - SKY[i].t);
      return { top: mixHex(SKY[i].top, SKY[i + 1].top, k), mid: mixHex(SKY[i].mid, SKY[i + 1].mid, k), bot: mixHex(SKY[i].bot, SKY[i + 1].bot, k) };
    }
  }
  return SKY[SKY.length - 1];
}
// deterministic stars
const STARS = Array.from({ length: 220 }, (_, i) => {
  const r = (n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
  return { x: r(1), y: r(2), s: 0.6 + r(3) * 1.8, p: r(4) * 6.28, big: r(5) > 0.9 };
});

function drawSky(camT, camTopWorld) {
  const s = skyAt(camT);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, s.top); g.addColorStop(0.55, s.mid); g.addColorStop(1, s.bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // stars fade in from stratosphere
  const starA = clamp((camT - 0.42) / 0.2, 0, 1);
  if (starA > 0) {
    for (const st of STARS) {
      const tw = 0.65 + 0.35 * Math.sin(state.time * 1.7 + st.p);
      ctx.globalAlpha = starA * tw * (st.big ? 1 : 0.75);
      ctx.fillStyle = st.big ? "#FFF3C4" : "#FFFFFF";
      const x = st.x * W, y = st.y * H;
      if (st.big) {
        ctx.beginPath();
        ctx.moveTo(x, y - st.s * 3); ctx.lineTo(x + st.s * 0.8, y - st.s * 0.8); ctx.lineTo(x + st.s * 3, y); ctx.lineTo(x + st.s * 0.8, y + st.s * 0.8);
        ctx.lineTo(x, y + st.s * 3); ctx.lineTo(x - st.s * 0.8, y + st.s * 0.8); ctx.lineTo(x - st.s * 3, y); ctx.lineTo(x - st.s * 0.8, y - st.s * 0.8);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(x, y, st.s, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // sun (day) -> fades, moon appears
  const sunA = clamp(1 - (camT - 0.36) / 0.14, 0, 1);
  if (sunA > 0) {
    const sx = W * 0.86, syy = H * 0.2;
    ctx.globalAlpha = sunA;
    const rg = ctx.createRadialGradient(sx, syy, 20, sx, syy, 150);
    rg.addColorStop(0, "rgba(255, 236, 170, 0.55)"); rg.addColorStop(1, "rgba(255, 236, 170, 0)");
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sx, syy, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFE28A"; ctx.beginPath(); ctx.arc(sx, syy, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFF3C4"; ctx.beginPath(); ctx.arc(sx - 8, syy - 8, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ground scenery: hills, trees — parallax with camera
  const groundY = sy(0, camTopWorld);
  if (groundY < H + 400) {
    drawGround(groundY, camT);
  }

  // clouds live around the cloud zone: world y for clouds zone
  drawCloudLayer(camTopWorld, camT);

  // moon landmark near $1M
  const moonWorld = floorTopY(floorsForMc(350000)) + 60;
  const moonScreen = sy(moonWorld, camTopWorld);
  if (moonScreen > -300 && moonScreen < H + 300) {
    drawMoon(W * 0.875, moonScreen + 10, 84);
  }
  // deep space planets
  const deepWorld = floorTopY(floorsForMc(6000000));
  const deepScreen = sy(deepWorld, camTopWorld);
  if (deepScreen > -400 && deepScreen < H + 400) {
    drawPlanet(W * 0.84, deepScreen + 120, 54, "#FF8A6B", "#D9553F");
    drawPlanet(W * 0.12, deepScreen - 160, 30, "#5CE1D6", "#1E9E95", true);
  }
  // orbit: earth limb far below? draw a satellite crossing orbit zone
  const orbitWorld = floorTopY(floorsForMc(600000));
  const orbScreen = sy(orbitWorld, camTopWorld);
  if (orbScreen > -200 && orbScreen < H + 200) drawSatellite(W * 0.2 + Math.sin(state.time * 0.2) * 20, orbScreen + 60);
}

function drawGround(gy, camT) {
  // distant mountains
  ctx.fillStyle = "#8FB8E8";
  ctx.beginPath(); ctx.moveTo(0, gy - 40);
  const peaks = [[0.05, 150], [0.16, 90], [0.27, 190], [0.38, 110], [0.62, 130], [0.74, 210], [0.86, 120], [0.95, 160]];
  ctx.lineTo(0, gy - 60);
  for (const [px, ph] of peaks) { ctx.lineTo(W * px - 60, gy - 50); ctx.lineTo(W * px, gy - ph); ctx.lineTo(W * px + 60, gy - 50); }
  ctx.lineTo(W, gy - 60); ctx.lineTo(W, gy + 10); ctx.lineTo(0, gy + 10); ctx.closePath(); ctx.fill();
  // snow caps
  ctx.fillStyle = "#F7FAFF";
  for (const [px, ph] of peaks) {
    if (ph < 140) continue;
    ctx.beginPath(); ctx.moveTo(W * px, gy - ph); ctx.lineTo(W * px + 22, gy - ph + 34); ctx.lineTo(W * px + 8, gy - ph + 26); ctx.lineTo(W * px - 6, gy - ph + 36); ctx.lineTo(W * px - 22, gy - ph + 34); ctx.closePath(); ctx.fill();
  }
  // hills
  ctx.fillStyle = "#3DBE8B";
  ctx.beginPath(); ctx.moveTo(0, gy - 30);
  ctx.bezierCurveTo(W * 0.2, gy - 120, W * 0.35, gy - 10, W * 0.55, gy - 60);
  ctx.bezierCurveTo(W * 0.75, gy - 110, W * 0.9, gy - 20, W, gy - 50);
  ctx.lineTo(W, H + 20); ctx.lineTo(0, H + 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2FA877";
  ctx.beginPath(); ctx.moveTo(0, gy + 10);
  ctx.bezierCurveTo(W * 0.25, gy - 50, W * 0.45, gy + 20, W * 0.7, gy - 20);
  ctx.bezierCurveTo(W * 0.85, gy - 40, W * 0.95, gy - 5, W, gy - 10);
  ctx.lineTo(W, H + 20); ctx.lineTo(0, H + 20); ctx.closePath(); ctx.fill();
  // meadow
  ctx.fillStyle = "#57C98F";
  ctx.fillRect(0, gy + 26, W, H - gy);
  // pines
  const pines = [0.04, 0.1, 0.15, 0.24, 0.31, 0.69, 0.76, 0.83, 0.9, 0.96];
  pines.forEach((px, i) => {
    const x = W * px, h = 70 + ((i * 37) % 40), base = gy + 30 + ((i * 13) % 14);
    drawPine(x, base, h);
  });
  // little alpine cabins
  drawCabin(W * 0.2, gy + 34, 1);
  drawCabin(W * 0.8, gy + 40, 0.85);
}

function drawPine(x, base, h) {
  ctx.fillStyle = "#7A4B2A"; ctx.fillRect(x - 4, base - 12, 8, 14);
  ctx.fillStyle = "#1E7F5A";
  for (let k = 0; k < 3; k++) {
    const yy = base - 8 - k * h * 0.26, ww = (h * 0.42) * (1 - k * 0.22);
    ctx.beginPath(); ctx.moveTo(x, yy - h * 0.42); ctx.lineTo(x + ww, yy); ctx.lineTo(x - ww, yy); ctx.closePath(); ctx.fill();
  }
}
function drawCabin(x, base, s) {
  ctx.save(); ctx.translate(x, base); ctx.scale(s, s);
  ctx.fillStyle = "#F6F1E6"; ctx.fillRect(-34, -34, 68, 34);
  ctx.fillStyle = "#E2704F"; ctx.beginPath(); ctx.moveTo(-42, -32); ctx.lineTo(0, -62); ctx.lineTo(42, -32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#1F6FE5"; ctx.fillRect(-8, -24, 16, 24);
  ctx.fillStyle = "#FFE28A"; ctx.fillRect(-26, -26, 12, 12); ctx.fillRect(14, -26, 12, 12);
  ctx.restore();
}

function cloudPuff(x, y, s, color, alpha) {
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 34 * s, 0, Math.PI * 2);
  ctx.arc(x + 36 * s, y + 6 * s, 26 * s, 0, Math.PI * 2);
  ctx.arc(x - 36 * s, y + 8 * s, 24 * s, 0, Math.PI * 2);
  ctx.arc(x + 14 * s, y - 18 * s, 26 * s, 0, Math.PI * 2);
  ctx.rect(x - 58 * s, y + 4 * s, 116 * s, 26 * s);
  ctx.fill();
  ctx.globalAlpha = 1;
}
const CLOUDS = [
  { fx: 0.1, mc: 30000, s: 1.1 }, { fx: 0.9, mc: 42000, s: 1.1 }, { fx: 0.2, mc: 60000, s: 1.2 },
  { fx: 0.8, mc: 75000, s: 1.4 }, { fx: 0.07, mc: 95000, s: 0.9 }, { fx: 0.93, mc: 120000, s: 1.2 },
  { fx: 0.27, mc: 20000, s: 0.8 }, { fx: 0.72, mc: 24000, s: 0.8 },
];
function drawCloudLayer(camTopWorld, camT) {
  const fade = clamp(1 - (camT - 0.5) / 0.12, 0, 1);
  if (fade <= 0) return;
  for (const c of CLOUDS) {
    const wy = floorTopY(floorsForMc(c.mc));
    const y = sy(wy, camTopWorld);
    if (y < -120 || y > H + 120) continue;
    const x = c.fx * W + Math.sin(state.time * 0.15 + c.mc) * 12;
    let a = 1;
    if (x < 520 && y > 90 && y < 470) a = 0.28;
    if (x < 340 && y > H - 330 && y < H - 90) a = Math.min(a, 0.35);
    cloudPuff(x + 4, y + 8, c.s, "rgba(120,160,215,0.35)", fade * a);
    cloudPuff(x, y, c.s, "#FFFFFF", 0.95 * fade * a);
  }
}
function drawMoon(x, y, r) {
  const rg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2);
  rg.addColorStop(0, "rgba(255, 236, 180, 0.35)"); rg.addColorStop(1, "rgba(255, 236, 180, 0)");
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FBE7B0"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#EED59A";
  [[-0.3, -0.2, 0.18], [0.25, 0.1, 0.24], [-0.1, 0.42, 0.12], [0.4, -0.38, 0.1], [-0.45, 0.25, 0.09]].forEach(([a, b, c]) => {
    ctx.beginPath(); ctx.arc(x + a * r, y + b * r, c * r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = "#FFF6DC"; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.5, 0, Math.PI * 2); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
}
function drawPlanet(x, y, r, c1, c2, ring) {
  if (ring) {
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.9, r * 0.5, -0.35, 0, Math.PI * 2); ctx.stroke();
  }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function drawSatellite(x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.2);
  ctx.fillStyle = "#1F6FE5"; ctx.fillRect(-46, -10, 28, 20); ctx.fillRect(18, -10, 28, 20);
  ctx.strokeStyle = "#8FB8E8"; ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-46 + i * 9, -10); ctx.lineTo(-46 + i * 9, 10); ctx.stroke(); ctx.beginPath(); ctx.moveTo(18 + i * 9, -10); ctx.lineTo(18 + i * 9, 10); ctx.stroke(); }
  ctx.fillStyle = "#F6F1E6"; ctx.fillRect(-14, -14, 28, 28);
  ctx.fillStyle = "#F2B632"; ctx.beginPath(); ctx.arc(0, -20, 7, Math.PI, 0); ctx.fill();
  ctx.restore();
}

// ===================== TOWER =====================
function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v) => clamp(Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt), 0, 255);
  return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
}
function hash(n) { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); }

const BLOCK_TAGS = ["7xKp", "3nPa", "Bq9L", "Hf2m", "Qw8Z", "Ld4T", "9vRc", "Mn6J", "Pk3E", "Zr7B", "Tc5Y", "Ax2W"];

// floor layout: returns blocks [{x, w, col}]
function floorBlocks(f, key) {
  const p = PAL[key];
  const pattern = f % 4;
  let splits;
  if (pattern === 0) splits = [0.34, 0.66];
  else if (pattern === 1) splits = [0.5];
  else if (pattern === 2) splits = [0.25, 0.5, 0.75];
  else splits = [0.4, 0.72];
  const edges = [0, ...splits, 1];
  const out = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const col = p.cols[Math.floor(hash(f * 7 + i * 3) * p.cols.length)];
    out.push({ x0: edges[i], x1: edges[i + 1], col });
  }
  return out;
}

function drawBlock(x, y, w, h, col, p, opts = {}) {
  const depth = 7;
  // right side face
  ctx.fillStyle = shade(col, -0.22);
  ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + depth, y - depth * 0.6); ctx.lineTo(x + w + depth, y + h - depth * 0.6); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  // front
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, shade(col, 0.08)); g.addColorStop(1, shade(col, -0.08));
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 3); ctx.fill();
  // top face
  ctx.fillStyle = shade(col, 0.22);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + depth, y - depth * 0.6); ctx.lineTo(x + w + depth, y - depth * 0.6); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  // trim line at bottom
  ctx.fillStyle = p.trim; ctx.globalAlpha = 0.85;
  ctx.fillRect(x + 2, y + h - 4, w - 4, 2.5);
  ctx.globalAlpha = 1;
  // outline
  ctx.strokeStyle = "rgba(8, 20, 40, 0.28)"; ctx.lineWidth = 1.2;
  rr(ctx, x, y, w, h, 3); ctx.stroke();
  if (opts.glow) {
    ctx.save(); ctx.shadowColor = opts.glow; ctx.shadowBlur = 22;
    ctx.strokeStyle = opts.glow; ctx.lineWidth = 2.5; rr(ctx, x, y, w, h, 3); ctx.stroke(); ctx.restore();
  }
}

function drawWindow(cx, cy, w, h, color, lit) {
  ctx.fillStyle = "rgba(8,20,40,0.18)";
  rr(ctx, cx - w / 2 - 1.5, cy - h / 2 - 1.5, w + 3, h + 3, 3); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, cx - w / 2, cy - h / 2, w, h, 2.5); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillRect(cx - w / 2 + 2, cy - h / 2 + 2, w * 0.35, h - 4);
}

function drawTower(camTopWorld, floorsShown) {
  const full = Math.floor(floorsShown);
  const frac = floorsShown - full;
  const left = towerX, right = towerX + TW;
  const depth = 7;

  // foundation plinth
  const gy = sy(0, camTopWorld);
  if (gy < H + 200 && gy > -200) {
    ctx.fillStyle = "rgba(8, 30, 60, 0.18)";
    ctx.beginPath(); ctx.ellipse(left + TW / 2 + 20, gy + 12, TW * 0.75, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#E9DFCC"; rr(ctx, left - 34, gy - 22, TW + 68, 26, 5); ctx.fill();
    ctx.fillStyle = "#D8CBB2"; ctx.fillRect(left - 34, gy - 4, TW + 68, 8);
    ctx.fillStyle = "#F6F1E6"; rr(ctx, left - 18, gy - 40, TW + 36, 20, 4); ctx.fill();
    ctx.strokeStyle = "rgba(8,20,40,0.22)"; ctx.lineWidth = 1.2;
    rr(ctx, left - 34, gy - 22, TW + 68, 26, 5); ctx.stroke();
  }

  const visibleTop = camTopWorld + topAnchorY() + 200;
  const visibleBot = camTopWorld - (H - topAnchorY()) - 100;

  for (let f = 0; f < full; f++) {
    const wy0 = f * FH, wy1 = (f + 1) * FH;
    if (wy1 < visibleBot || wy0 > visibleTop) continue;
    const key = zoneForFloor(f + 0.5, floorsShown);
    const p = PAL[key];
    const yTop = sy(wy1, camTopWorld);
    const blocks = floorBlocks(f, key);
    blocks.forEach((b, i) => {
      const x = left + b.x0 * TW + 1.5, w = (b.x1 - b.x0) * TW - 3;
      drawBlock(x, yTop + 1.5, w, FH - 3, b.col, p);
      // windows or tag
      const tagChance = hash(f * 13 + i * 5);
      if (w > 70 && tagChance > 0.62) {
        const tag = BLOCK_TAGS[Math.floor(hash(f * 3 + i * 11) * BLOCK_TAGS.length)];
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const dark = isDark(b.col);
        ctx.fillStyle = dark ? "rgba(255,255,255,0.82)" : "rgba(14,34,64,0.7)";
        ctx.fillText(tag, x + w / 2, yTop + FH / 2 - 1);
      } else if (w > 56) {
        const n = w > 120 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const cx = x + (w * (k + 1)) / (n + 1);
          drawWindow(cx, yTop + FH / 2 - 1, 14, 20, p.win);
        }
      }
    });
    // floor slab line (cornice) between floors for architectural rhythm
    if (f % 5 === 4) {
      ctx.fillStyle = p.trim;
      ctx.fillRect(left - 8, yTop - 3, TW + 16, 5);
      ctx.fillStyle = shade(p.trim, -0.25);
      ctx.beginPath(); ctx.moveTo(right + 8, yTop - 3); ctx.lineTo(right + 8 + depth, yTop - 3 - depth * 0.6); ctx.lineTo(right + 8 + depth, yTop + 2 - depth * 0.6); ctx.lineTo(right + 8, yTop + 2); ctx.closePath(); ctx.fill();
    }
    // zone gate banner at the first floor of each zone
    const mcAtFloor = tToMc(f / MAX_FLOORS);
    const mcAtPrev = tToMc(Math.max(0, f - 1) / MAX_FLOORS);
    for (let z = 1; z < ZONES.length; z++) {
      if (f > 0 && mcAtPrev < ZONES[z].mc && mcAtFloor >= ZONES[z].mc) {
        drawZoneBanner(left - 26, yTop + FH - 2, ZONES[z]);
      }
    }
  }

  // partial top floor under construction
  const topWorld = floorsShown * FH;
  const topY = sy(topWorld, camTopWorld);
  if (frac > 0.05) {
    const key = zoneForFloor(full + 0.5, floorsShown);
    const p = PAL[key];
    const blocks = floorBlocks(full, key);
    const yTop = sy((full + 1) * FH, camTopWorld);
    let placed = frac * blocks.length;
    blocks.forEach((b, i) => {
      if (placed <= i) return;
      const part = clamp(placed - i, 0, 1);
      const x = left + b.x0 * TW + 1.5, w = (b.x1 - b.x0) * TW - 3;
      ctx.save(); ctx.globalAlpha = 0.55 + 0.45 * part;
      drawBlock(x, yTop + 1.5, w * part, FH - 3, b.col, p);
      ctx.restore();
    });
  }

  // top deck / parapet
  const deckY = sy(full * FH + (frac > 0.05 ? FH * 0 : 0), camTopWorld);
  drawTopDeck(left, sy(floorsShown * FH, camTopWorld), floorsShown);

  // floor number pennant on the top
  drawFloorFlag(right + 16, sy(floorsShown * FH, camTopWorld), Math.max(1, Math.round(floorsShown)));
}

function isDark(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) < 120;
}

function drawTopDeck(left, y, floorsShown) {
  const key = zoneForFloor(floorsShown, floorsShown);
  const p = PAL[key];
  ctx.fillStyle = p.trim;
  rr(ctx, left - 10, y - 9, TW + 20, 10, 3); ctx.fill();
  ctx.fillStyle = shade(p.trim, -0.2);
  ctx.fillRect(left - 10, y - 2, TW + 20, 3);
  // little parapet posts
  ctx.fillStyle = shade(p.trim, 0.1);
  for (let i = 0; i <= 6; i++) {
    const x = left - 6 + (i * (TW + 12)) / 6;
    rr(ctx, x - 3, y - 22, 6, 14, 2); ctx.fill();
  }
  ctx.fillStyle = p.trim;
  rr(ctx, left - 10, y - 26, TW + 20, 5, 2); ctx.fill();
}

function drawFloorFlag(x, y, n) {
  ctx.strokeStyle = "#F6F1E6"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y - 70); ctx.stroke();
  const wave = Math.sin(state.time * 4) * 3;
  ctx.fillStyle = "#FF6F59";
  ctx.beginPath(); ctx.moveTo(x, y - 70); ctx.lineTo(x + 74, y - 60 + wave); ctx.lineTo(x, y - 48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "800 14px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("Floor " + n, x + 8, y - 59 + wave * 0.3);
}

function drawZoneBanner(x, y, zone) {
  ctx.fillStyle = "#0E2240";
  rr(ctx, x - 118, y - 15, 118, 30, 15); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "800 13px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(zone.name + " · " + formatMc(zone.mc), x - 59, y);
  ctx.fillStyle = "#F2B632"; ctx.fillRect(x - 2, y - 2, 22, 4);
}

// ===================== CRANE =====================
function drawCrane(camTopWorld, floorsShown) {
  const topWorld = floorsShown * FH;
  const mastX = towerX + TW + 118;
  const baseWorld = topWorld - FH * 3.2;
  const jibWorld = topWorld + FH * 5.2;
  const baseY = sy(baseWorld, camTopWorld);
  const jibY = sy(jibWorld, camTopWorld);
  if (jibY > H + 100 || baseY < -400) return;
  const coral = "#FF6F59", coralD = "#D9503B", cream = "#FFF6E8";

  // mast lattice
  ctx.strokeStyle = coral; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(mastX - 11, baseY); ctx.lineTo(mastX - 11, jibY); ctx.moveTo(mastX + 11, baseY); ctx.lineTo(mastX + 11, jibY); ctx.stroke();
  ctx.strokeStyle = coralD; ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let y = baseY; y > jibY; y -= 22) {
    ctx.moveTo(mastX - 11, y); ctx.lineTo(mastX + 11, y - 22);
    ctx.moveTo(mastX + 11, y); ctx.lineTo(mastX - 11, y - 22);
  }
  ctx.stroke();
  // mast base clamp to tower
  ctx.fillStyle = "#0E2240"; rr(ctx, mastX - 20, baseY - 8, 40, 16, 4); ctx.fill();
  ctx.fillStyle = coral; ctx.fillRect(towerX + TW + 6, baseY - 4, mastX - towerX - TW - 6, 8);

  // slewing top
  ctx.fillStyle = cream; rr(ctx, mastX - 16, jibY - 12, 32, 22, 4); ctx.fill();
  // jib to the left over the tower
  const jibLeft = towerX - 70;
  ctx.strokeStyle = coral; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(mastX, jibY); ctx.lineTo(jibLeft, jibY); ctx.stroke();
  ctx.strokeStyle = coralD; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = mastX; x > jibLeft + 20; x -= 24) { ctx.moveTo(x, jibY); ctx.lineTo(x - 12, jibY - 16); ctx.lineTo(x - 24, jibY); }
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(jibLeft, jibY - 16); ctx.lineTo(mastX, jibY - 16); ctx.stroke();
  // counter jib
  ctx.strokeStyle = coral; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(mastX, jibY); ctx.lineTo(mastX + 78, jibY); ctx.stroke();
  ctx.fillStyle = "#0E2240"; rr(ctx, mastX + 52, jibY + 2, 26, 22, 3); ctx.fill();
  // apex + ties
  ctx.strokeStyle = coralD; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(mastX, jibY - 12); ctx.lineTo(mastX, jibY - 58); ctx.stroke();
  ctx.strokeStyle = "#0E2240"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(mastX, jibY - 58); ctx.lineTo(jibLeft + 30, jibY - 16); ctx.moveTo(mastX, jibY - 58); ctx.lineTo(mastX + 74, jibY); ctx.stroke();
  // cab
  ctx.fillStyle = "#1F6FE5"; rr(ctx, mastX - 40, jibY + 2, 26, 22, 4); ctx.fill();
  ctx.fillStyle = "#CDEBFF"; rr(ctx, mastX - 36, jibY + 6, 18, 10, 2); ctx.fill();

  // trolley + hook
  const trolleyX = state.crane.trolleyX ?? (towerX + TW * 0.5);
  ctx.fillStyle = "#0E2240"; rr(ctx, trolleyX - 9, jibY - 2, 18, 9, 2); ctx.fill();
  const hookWorld = state.crane.hookWorld ?? (topWorld + FH * 3.4);
  const hookY = sy(hookWorld, camTopWorld);
  ctx.strokeStyle = "#0E2240"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(trolleyX, jibY + 7); ctx.lineTo(trolleyX, hookY); ctx.stroke();
  ctx.fillStyle = "#F2B632"; rr(ctx, trolleyX - 6, hookY, 12, 9, 2); ctx.fill();
  // carried block
  if (state.crane.block) {
    const b = state.crane.block;
    const p = PAL[b.key];
    ctx.strokeStyle = "#0E2240"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(trolleyX, hookY + 9); ctx.lineTo(trolleyX - b.w / 2 + 6, hookY + 22); ctx.moveTo(trolleyX, hookY + 9); ctx.lineTo(trolleyX + b.w / 2 - 6, hookY + 22); ctx.stroke();
    drawBlock(trolleyX - b.w / 2, hookY + 22, b.w, FH - 4, b.col, p, { glow: b.glow });
    if (b.tag) {
      ctx.font = "700 12px 'JetBrains Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = isDark(b.col) ? "#fff" : "#0E2240";
      ctx.fillText(b.tag, trolleyX, hookY + 22 + (FH - 4) / 2);
    }
  }
}

// ===================== DRAGON =====================
function drawDragon(d) {
  const flap = Math.sin(d.t * 14);
  ctx.save();
  ctx.translate(d.x, d.y + Math.sin(d.t * 6) * 6);
  ctx.scale(d.scale * (d.dir < 0 ? -1 : 1), d.scale);
  const body = d.crimson ? "#E5484D" : "#1F5FE0";
  const bodyD = d.crimson ? "#A82C31" : "#1543A8";
  const belly = d.crimson ? "#FFB199" : "#7FD3FF";
  const wing = d.crimson ? "#7A1E3A" : "#E5484D";
  const wingIn = d.crimson ? "#B8324F" : "#FF7A70";

  // tail
  ctx.strokeStyle = body; ctx.lineWidth = 14; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-40, 6);
  ctx.bezierCurveTo(-90, 10 + Math.sin(d.t * 8) * 10, -120, -20 + Math.sin(d.t * 8 + 1) * 14, -160, -6 + Math.sin(d.t * 8 + 2) * 16);
  ctx.stroke();
  ctx.fillStyle = "#F2B632";
  ctx.beginPath(); ctx.moveTo(-156, -6 + Math.sin(d.t * 8 + 2) * 16); ctx.lineTo(-182, -22 + Math.sin(d.t * 8 + 2) * 16); ctx.lineTo(-176, 8 + Math.sin(d.t * 8 + 2) * 16); ctx.closePath(); ctx.fill();

  // far wing
  drawWing(-6, -10, flap * 0.8 - 0.2, wing, wingIn, 0.85);
  // legs
  ctx.fillStyle = bodyD;
  rr(ctx, -22, 20, 12, 22, 5); ctx.fill(); rr(ctx, 12, 22, 12, 20, 5); ctx.fill();

  // body
  const bg = ctx.createLinearGradient(0, -30, 0, 34);
  bg.addColorStop(0, shade(body, 0.12)); bg.addColorStop(1, bodyD);
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(-4, 2, 58, 32, -0.05, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(-2, 14, 40, 15, 0, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 2;
  for (let i = -30; i < 30; i += 12) { ctx.beginPath(); ctx.moveTo(i, 8); ctx.lineTo(i + 4, 24); ctx.stroke(); }

  // neck + head
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(30, -14); ctx.quadraticCurveTo(62, -40, 78, -34); ctx.lineTo(70, -4); ctx.quadraticCurveTo(52, 6, 34, 10); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(92, -36, 30, 19, -0.12, 0, Math.PI * 2); ctx.fill();
  // snout
  ctx.beginPath(); ctx.moveTo(104, -48); ctx.lineTo(136, -40); ctx.quadraticCurveTo(142, -32, 132, -26); ctx.lineTo(104, -22); ctx.closePath(); ctx.fill();
  // jaw open when breathing
  if (d.breath > 0.05) {
    ctx.save(); ctx.translate(106, -26); ctx.rotate(0.35 * d.breath);
    ctx.fillStyle = bodyD; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, 2); ctx.lineTo(26, 9); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#FF8A3D"; ctx.beginPath(); ctx.ellipse(116, -30, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // horns
  ctx.fillStyle = "#F6F1E6";
  ctx.beginPath(); ctx.moveTo(80, -50); ctx.quadraticCurveTo(66, -70, 52, -72); ctx.quadraticCurveTo(68, -60, 72, -46); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(92, -52); ctx.quadraticCurveTo(84, -74, 72, -80); ctx.quadraticCurveTo(88, -66, 86, -48); ctx.closePath(); ctx.fill();
  // eye (cyan visor glow)
  ctx.fillStyle = "#0B1220"; ctx.beginPath(); ctx.ellipse(96, -40, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3DF0E0"; ctx.beginPath(); ctx.ellipse(98, -40, 4.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(99.5, -41.5, 1.4, 0, Math.PI * 2); ctx.fill();
  // nostril
  ctx.fillStyle = bodyD; ctx.beginPath(); ctx.arc(130, -36, 2, 0, Math.PI * 2); ctx.fill();
  // spikes along back
  ctx.fillStyle = "#F2B632";
  for (let i = 0; i < 5; i++) {
    const x = -36 + i * 16, y = -26 + Math.abs(i - 2) * 1.5;
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + 6, y - 12); ctx.lineTo(x + 12, y + 2); ctx.closePath(); ctx.fill();
  }
  // near wing
  drawWing(4, -14, flap, wing, wingIn, 1);

  // fire breath
  if (d.breath > 0.05) {
    const mx = 136, my = -32;
    for (let i = 0; i < 16; i++) {
      const k = i / 16;
      const fx = mx + k * 150 * d.breath + Math.sin(d.t * 30 + i) * 6;
      const fy = my + k * 70 * d.breath + Math.cos(d.t * 26 + i * 1.3) * (6 + k * 16);
      const r = (8 + k * 26) * d.breath;
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.fillStyle = k < 0.3 ? "#FFF3B0" : k < 0.65 ? "#FFB02E" : "#FF5A36";
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function drawWing(x, y, flap, col, inner, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25 + flap * 0.55); ctx.scale(s, s);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-20, -70, -10, -110);
  ctx.quadraticCurveTo(-50, -96, -80, -104);
  ctx.quadraticCurveTo(-70, -80, -104, -70);
  ctx.quadraticCurveTo(-84, -52, -112, -36);
  ctx.quadraticCurveTo(-60, -30, 0, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = inner; ctx.globalAlpha = 0.55;
  ctx.beginPath(); ctx.moveTo(-4, -6); ctx.quadraticCurveTo(-40, -50, -70, -60); ctx.quadraticCurveTo(-50, -30, -4, -6); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(8,20,40,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -108); ctx.moveTo(0, 0); ctx.lineTo(-80, -102); ctx.moveTo(0, 0); ctx.lineTo(-104, -68); ctx.stroke();
  ctx.restore();
}

// ===================== EVENTS: BUYS / SELLS =====================
const WALLETS = ["7xKp…Q2", "3nPa…1c", "Bq9L…aa", "Hf2m…9d", "Qw8Z…k4", "Ld4T…x7", "9vRc…m1", "Mn6J…e8", "Pk3E…r5", "Zr7B…t3"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function pushFeed(side, wallet, sol, note) {
  state.feed.push({ side, wallet, sol, note, at: Date.now() });
  if (state.feed.length > 5) state.feed.shift();
  renderFeed();
}
function renderFeed() {
  el.feedList.innerHTML = "";
  if (!state.feed.length) {
    const empty = document.createElement("div");
    empty.className = "feed-row";
    empty.textContent = isLive() ? "Waiting for the first trade" : "Waiting for the first buy";
    el.feedList.appendChild(empty);
  }
  state.feed.forEach((f) => {
    const row = document.createElement("div");
    row.className = "feed-row";
    const amt = f.sol != null ? (f.side === "buy" ? "+" : "−") + f.sol.toFixed(2) + " SOL" : (f.note || "");
    row.innerHTML = '<span class="feed-side ' + f.side + '">' + (f.side === "buy" ? "BUY" : "SELL") + '</span>' +
      '<span class="feed-wallet">' + f.wallet + '</span><span class="feed-amt ' + f.side + '">' + amt + "</span>";
    el.feedList.appendChild(row);
  });
}

function setTargetMc(mc, opts = {}) {
  state.targetMc = clamp(mc, MIN_MC, MAX_MC);
  if (opts.snap) { state.mc = state.targetMc; state.floors = floorsForMc(state.mc); }
  if (!opts.keepInspect) state.inspecting = false;
  updateHud();
}

// Buy: crane carries a glowing block and drops it on top
function triggerBuy({ sol = 0.5, wallet = null, whale = false, feed = true } = {}) {
  wallet = wallet || pick(WALLETS);
  const key = zoneForFloor(state.floors, state.floors);
  const p = PAL[key];
  const col = whale ? "#F2B632" : p.cols[Math.floor(Math.random() * p.cols.length)];
  state.crane.queue = state.crane.queue || [];
  if (state.crane.queue.length >= 8) state.crane.queue.shift();
  state.crane.queue.push({ key, col, tag: wallet.split("…")[0], glow: whale ? "#FFE08A" : "#7FE9FF", w: whale ? 120 : 92, sol, whale, wallet });
  if (feed) pushFeed("buy", wallet, sol);
  sfx.crane();
}

function landBlock(b) {
  const topWorld = state.floors * FH;
  state.dust.push(...Array.from({ length: b.whale ? 22 : 12 }, () => ({
    x: towerX + TW / 2 + (Math.random() - 0.5) * TW, y: topWorld + 4, vx: (Math.random() - 0.5) * 160, vy: 40 + Math.random() * 120, life: 0.7 + Math.random() * 0.4, t: 0, c: "rgba(255,255,255,0.85)", r: 3 + Math.random() * 5,
  })));
  state.pops.push({ x: towerX + TW / 2 + (Math.random() - 0.5) * 80, y: topWorld + 70, text: b.sol != null ? "+" + b.sol.toFixed(2) + " SOL" : "BUY", t: 0, life: 1.6, color: b.whale ? "#F2B632" : "#14B8A6", big: b.whale });
  state.pops.push({ x: towerX + TW * 0.5, y: topWorld + 30, text: b.wallet, t: 0, life: 2.2, color: "#0E2240", tag: true });
  sfx.thud(b.whale);
  state.shake = Math.max(state.shake, b.whale ? 5 : 2);
}

// Sell: dragon sweeps across top floors
function triggerSell({ sol = 0.4, wallet = null, dump = false, feed = true } = {}) {
  wallet = wallet || pick(WALLETS);
  const size = dump ? 1 : clamp(sol / 3, 0.25, 0.8);
  const dir = Math.random() > 0.5 ? 1 : -1;
  state.dragon = {
    t: 0, dur: dump ? 3.2 : 2.3, dir, size, dump,
    crimson: dump,
    scale: dump ? 1.15 : 0.8 + size * 0.3,
    x: 0, y: 0, breath: 0,
    knocked: false, roared: false, fired: false,
    fromMc: state.mc,
  };
  if (feed) pushFeed("sell", wallet, sol);
}

function dragonKnock(d) {
  const topWorld = state.floors * FH;
  const n = d.dump ? 9 : 3 + Math.round(d.size * 4);
  const key = zoneForFloor(state.floors, state.floors);
  const p = PAL[key];
  for (let i = 0; i < n; i++) {
    const col = p.cols[Math.floor(Math.random() * p.cols.length)];
    const side = i % 2 === 0 ? -1 : 1;
    state.rubble.push({
      x: towerX + TW / 2 + side * (TW * 0.25 + Math.random() * TW * 0.3), y: topWorld - Math.random() * FH * 1.2,
      vx: side * (140 + Math.random() * 300) * (d.dump ? 1.3 : 1), vy: 160 + Math.random() * 260,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10,
      w: 34 + Math.random() * 40, h: 22 + Math.random() * 12, col, key, t: 0, life: 2.6,
    });
  }
  state.shake = Math.max(state.shake, d.dump ? 16 : 5 + d.size * 8);
  sfx.crash();
  state.pops.push({ x: towerX + TW / 2, y: topWorld + 90, text: d.dump ? "DRAGON DUMP" : "SELL", t: 0, life: 1.5, color: "#E5484D", big: true });
}

function updateDragon(dt) {
  const d = state.dragon;
  if (!d) return;
  d.t += dt;
  const k = d.t / d.dur;
  const startX = d.dir > 0 ? -260 : W + 260;
  const endX = d.dir > 0 ? W + 300 : -300;
  d.x = lerp(startX, endX, k);
  const topScreen = sy(state.floors * FH, state.camTop);
  d.y = topScreen - 62 + Math.sin(k * Math.PI) * -18;
  // breath while passing over the tower
  const overTower = Math.abs(d.x - (towerX + TW / 2)) < 330;
  const wantBreath = overTower && k > 0.2 && k < 0.8 ? 1 : 0;
  d.breath += (wantBreath - d.breath) * Math.min(1, dt * 8);
  if (!d.roared && k > 0.08) { d.roared = true; sfx.roar(); }
  if (!d.fired && d.breath > 0.6) { d.fired = true; sfx.fire(); }
  if (d.breath > 0.3) {
    // fire particles
    const dirSign = d.dir;
    for (let i = 0; i < (d.dump ? 4 : 2); i++) {
      const mx = d.x + dirSign * 130 * d.scale, my = d.y - 30 * d.scale;
      state.fire.push({
        x: mx, y: my, vx: dirSign * (160 + Math.random() * 220), vy: 120 + Math.random() * 200,
        r: 6 + Math.random() * 12, t: 0, life: 0.5 + Math.random() * 0.5,
      });
    }
  }
  if (!d.knocked && overTower && k > 0.42) { d.knocked = true; dragonKnock(d); }
  if (k >= 1) state.dragon = null;
}

// ===================== UPDATE =====================
let lastZoneForChime = -1;
function update(dt) {
  state.time += dt;
  // smooth MC & floors
  const k = 1 - Math.exp(-dt * 3.2);
  state.mc = lerp(state.mc, state.targetMc, k);
  if (Math.abs(state.mc - state.targetMc) < 1) state.mc = state.targetMc;
  const targetFloors = floorsForMc(state.mc);
  state.floors = lerp(state.floors, targetFloors, 1 - Math.exp(-dt * 3.0));

  const zi = zoneIndexForMc(state.mc);
  if (lastZoneForChime === -1) lastZoneForChime = zi;
  if (zi !== lastZoneForChime) {
    if (zi > lastZoneForChime) {
      sfx.chime();
      state.pops.push({ x: towerX + TW / 2, y: state.floors * FH + 150, text: ZONES[zi].name.toUpperCase() + " REACHED", t: 0, life: 2.4, color: "#F2B632", big: true });
    }
    lastZoneForChime = zi;
  }

  // camera
  const followTop = state.floors * FH;
  if (!state.inspecting) state.inspectTop = followTop;
  state.camTop = lerp(state.camTop, state.inspectTop, 1 - Math.exp(-dt * 4.5));

  // crane queue
  const cr = state.crane;
  cr.queue = cr.queue || [];
  if (!cr.job && cr.queue.length) {
    const b = cr.queue.shift();
    cr.job = { b, phase: "carry", t: 0, x: towerX + TW + 60, hook: state.floors * FH + FH * 3.6 };
    cr.block = b;
    sfx.crane();
  }
  if (cr.job) {
    const j = cr.job;
    j.t += dt;
    const dropX = towerX + TW * 0.5;
    if (j.phase === "carry") {
      j.x = lerp(j.x, dropX, 1 - Math.exp(-dt * 4));
      j.hook = state.floors * FH + FH * 3.6;
      if (Math.abs(j.x - dropX) < 6 && j.t > 0.35) { j.phase = "lower"; j.t = 0; }
    } else if (j.phase === "lower") {
      const target = state.floors * FH + 6;
      j.hook = lerp(j.hook, target, 1 - Math.exp(-dt * 5));
      if (Math.abs(j.hook - target) < 4 || j.t > 1.2) {
        j.phase = "release"; j.t = 0;
        // falling block
        state.blocks.push({ x: j.x, y: j.hook + 22 + FH, vy: 0, b: j.b, landed: false, t: 0 });
        cr.block = null;
      }
    } else if (j.phase === "release") {
      j.hook = lerp(j.hook, state.floors * FH + FH * 3.6, 1 - Math.exp(-dt * 4));
      j.x = lerp(j.x, towerX + TW + 60, 1 - Math.exp(-dt * 3));
      if (j.t > 0.6) cr.job = null;
    }
    cr.trolleyX = j.x; cr.hookWorld = j.hook;
  } else {
    cr.trolleyX = lerp(cr.trolleyX ?? towerX + TW * 0.5, towerX + TW * 0.62, 1 - Math.exp(-dt * 2));
    cr.hookWorld = lerp(cr.hookWorld ?? state.floors * FH + FH * 3.4, state.floors * FH + FH * 3.4 + Math.sin(state.time * 1.3) * 6, 1 - Math.exp(-dt * 2));
    cr.block = null;
  }

  // falling blocks
  for (const fb of state.blocks) {
    fb.t += dt;
    fb.vy += 1800 * dt;
    fb.y -= fb.vy * dt;
    const landY = state.floors * FH + FH;
    if (!fb.landed && fb.y <= landY) { fb.landed = true; fb.y = landY; landBlock(fb.b); }
  }
  state.blocks = state.blocks.filter((fb) => !(fb.landed && fb.t > 0.0 && (fb.fade = (fb.fade || 0) + dt) > 0.35));

  updateDragon(dt);

  // particles
  for (const r of state.rubble) { r.t += dt; r.vy -= 900 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; }
  state.rubble = state.rubble.filter((r) => r.t < r.life && sy(r.y, state.camTop) < H + 200);
  for (const f of state.fire) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.98; f.vy *= 0.98; f.r += 30 * dt; }
  state.fire = state.fire.filter((f) => f.t < f.life);
  for (const p of state.dust) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 60 * dt; }
  state.dust = state.dust.filter((p) => p.t < p.life);
  for (const p of state.pops) { p.t += dt; p.y += 40 * dt; }
  state.pops = state.pops.filter((p) => p.t < p.life);

  state.shake = Math.max(0, state.shake - dt * 22);

  updateHudLive();
}

// ===================== RENDER =====================
function render() {
  ctx.save();
  if (state.shake > 0.2) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  // camera top: if tower is short, keep ground visible near bottom
  let camTop = state.camTop;
  const shortLimit = ((groundScreenBase() - topAnchorY()));
  if (camTop < shortLimit && !state.inspecting) camTop = shortLimit;
  state.camTopDraw = camTop;

  const camT = mcToT(tToMc(clamp(camTop / FH / MAX_FLOORS, 0, 1)));
  drawSky(camT, camTop);
  el.stage.classList.toggle("night", camT > 0.5);

  drawTower(camTop, state.floors);
  drawCrane(camTop, state.floors);

  // falling blocks
  for (const fb of state.blocks) {
    const p = PAL[fb.b.key];
    ctx.save();
    if (fb.landed) ctx.globalAlpha = clamp(1 - (fb.fade || 0) / 0.35, 0, 1);
    const y = sy(fb.y, camTop);
    drawBlock(fb.x - fb.b.w / 2, y, fb.b.w, FH - 4, fb.b.col, p, { glow: fb.b.glow });
    ctx.font = "700 12px 'JetBrains Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = isDark(fb.b.col) ? "#fff" : "#0E2240";
    ctx.fillText(fb.b.tag, fb.x, y + (FH - 4) / 2);
    ctx.restore();
  }

  // dust
  for (const p of state.dust) {
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, sy(p.y, camTop), p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // rubble
  for (const r of state.rubble) {
    ctx.save();
    ctx.translate(r.x, sy(r.y, camTop)); ctx.rotate(r.rot);
    ctx.globalAlpha = clamp(1 - (r.t - r.life + 0.6) / 0.6, 0, 1);
    drawBlock(-r.w / 2, -r.h / 2, r.w, r.h, r.col, PAL[r.key]);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // dragon behind or front: front
  if (state.dragon) drawDragon(state.dragon);

  // fire particles
  for (const f of state.fire) {
    const k = f.t / f.life;
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.fillStyle = k < 0.35 ? "#FFF1A8" : k < 0.7 ? "#FFAE2B" : "#FF5533";
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1 - k * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // popups
  for (const p of state.pops) {
    const k = p.t / p.life;
    ctx.globalAlpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
    const y = sy(p.y, camTop);
    ctx.font = (p.big ? "800 22px " : p.tag ? "700 13px " : "700 16px ") + (p.tag ? "'JetBrains Mono', monospace" : "'Plus Jakarta Sans', sans-serif");
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const w = ctx.measureText(p.text).width + 22;
    ctx.fillStyle = p.tag ? "rgba(251,248,241,0.95)" : p.color;
    rr(ctx, p.x - w / 2, y - 15, w, 30, 15); ctx.fill();
    ctx.fillStyle = p.tag ? "#0E2240" : "#fff";
    ctx.fillText(p.text, p.x, y + 1);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  renderMinimap(camTop);
}

// ===================== MINIMAP =====================
function buildMinimapMarks() {
  el.mmMarks.innerHTML = "";
  ZONES.forEach((z) => {
    const mc = ZONE_LABEL_MC[z.key] || z.mc;
    const f = floorsForMc(mc) / MAX_FLOORS;
    const m = document.createElement("div");
    m.className = "mm-mark";
    m.dataset.mc = String(mc);
    m.style.bottom = (f * 100) + "%";
    m.innerHTML = "<i></i><div><span>" + z.short + "</span><b>" + formatMc(mc) + "</b></div>";
    el.mmMarks.appendChild(m);
  });
}
function renderMinimap(camTop) {
  const railH = el.mmRail.clientHeight || 1;
  const frac = clamp(state.floors / MAX_FLOORS, 0, 1);
  el.mmCursor.style.bottom = (frac * 100) + "%";
  // viewport window
  const topWorldVisible = camTop;
  const botWorldVisible = camTop - (H - topAnchorY());
  const fTop = clamp(topWorldVisible / FH / MAX_FLOORS, 0, 1.05);
  const fBot = clamp(botWorldVisible / FH / MAX_FLOORS, 0, 1);
  const yTop = (1 - fTop) * railH, yBot = (1 - fBot) * railH;
  el.mmView.style.top = yTop + "px";
  el.mmView.style.height = Math.max(14, yBot - yTop) + "px";
  el.mmTop.hidden = !state.inspecting;
  const marks = el.mmMarks.children;
  for (const m of marks) m.classList.toggle("reached", state.mc >= Number(m.dataset.mc));
}
let mmDrag = false;
function mmInspectAt(clientY) {
  const r = el.mmRail.getBoundingClientRect();
  const frac = clamp(1 - (clientY - r.top) / r.height, 0, 1);
  const worldTop = frac * MAX_FLOORS * FH;
  if (worldTop >= state.floors * FH - FH * 0.5) { state.inspecting = false; return; }
  state.inspecting = true;
  state.inspectTop = Math.max(worldTop, (groundScreenBase() - topAnchorY()) * 0.6);
}
el.mmRail.addEventListener("pointerdown", (e) => { mmDrag = true; el.mmRail.setPointerCapture(e.pointerId); mmInspectAt(e.clientY); });
el.mmRail.addEventListener("pointermove", (e) => { if (mmDrag) mmInspectAt(e.clientY); });
el.mmRail.addEventListener("pointerup", () => { mmDrag = false; });
el.mmRail.addEventListener("pointercancel", () => { mmDrag = false; });
el.mmTop.addEventListener("click", () => { state.inspecting = false; });
// wheel over canvas inspects too
el.cv.addEventListener("wheel", (e) => {
  e.preventDefault();
  const cur = state.inspecting ? state.inspectTop : state.floors * FH;
  const next = cur + e.deltaY * 1.2;
  if (next >= state.floors * FH - 2) { state.inspecting = false; return; }
  state.inspecting = true;
  state.inspectTop = Math.max(next, 0);
}, { passive: false });

// ===================== HUD =====================
function isLive() { return Boolean(TOKEN_CONFIG.liveMode && String(TOKEN_CONFIG.ca).trim()); }
function updateHud() {
  const mc = state.targetMc;
  const zi = zoneIndexForMc(mc);
  const zone = ZONES[zi];
  const floor = Math.max(1, Math.round(floorsForMc(mc)));
  const started = isLive() && Boolean(lastLiveMc || liveFeed.chainTrades || liveFeed.tradeSeen);
  const mode = state.simOverride ? "SIM" : started ? "LIVE" : "READY";
  el.dockTag.textContent = mode;
  el.dockTag.className = "dock-tag" + (mode === "LIVE" ? " live" : mode === "SIM" ? " sim" : "");
  el.dockMc.textContent = formatMc(mc);
  el.dockFloor.textContent = String(floor);
  el.dockAlt.textContent = altitudeForMc(mc);
  el.dockZone.textContent = zone.name;
  el.altZone.textContent = zone.name;
  el.altFloor.textContent = "Floor " + floor;
  const zoneColors = { ground: "#E2704F", trees: "#1FB3A6", clouds: "#F0C25A", strato: "#3DF0E0", orbit: "#46F5E4", moon: "#F4C64E", deep: "#FFE59A" };
  el.zoneDot.style.background = zoneColors[zone.key];
  el.altDot.style.background = zoneColors[zone.key];
  el.simVal.textContent = formatMc(mc);
  el.simFloor.textContent = String(floor);
  el.simZone.textContent = zone.name;
  el.simAlt.textContent = altitudeForMc(mc);
  const next = ZONES[zi + 1];
  el.simNext.textContent = next ? formatMc(next.mc) + " " + next.short : "Deep space";
  el.range.value = String(Math.round(mcToT(mc) * 1000));
  for (const b of el.presets.children) b.classList.toggle("active", Math.abs(Number(b.dataset.mc) - mc) / mc < 0.02);
  el.backLive.hidden = !state.simOverride;
  el.backLiveLabel.textContent = isLive() ? "Back to Live" : "Back to tower";
  el.introMode.textContent = started ? "LIVE · market cap drives the tower" : "READY TO LAUNCH · watching for the first buy";
  el.introDot.classList.toggle("is-live", started);
  el.feedTitle.textContent = state.simOverride ? "Practice trades" : isLive() ? "Live trades" : "Ready for live trades";
  el.feedDot.classList.toggle("is-live", started);
}
let hudTick = 0;
function updateHudLive() {
  // show animated MC while easing
  hudTick++;
  if (hudTick % 3) return;
  if (Math.abs(state.mc - state.targetMc) > 1) el.dockMc.textContent = formatMc(state.mc);
}

// ===================== UI WIRING =====================
function applyConfig() {
  el.brand.textContent = TOKEN_CONFIG.name;
  el.ticker.textContent = TOKEN_CONFIG.ticker;
  el.simTicker.textContent = TOKEN_CONFIG.ticker;
  document.title = TOKEN_CONFIG.name + " (" + TOKEN_CONFIG.ticker + ") — Every buy stacks a floor. Every sell wakes the dragon.";
  const ca = String(TOKEN_CONFIG.ca || "").trim();
  el.caPill.title = ca || "CA drops at launch";
  el.caText.textContent = ca ? (ca.length > 10 ? ca.slice(0, 4) + "…" + ca.slice(-4) : ca) : "at launch";
  if (TOKEN_CONFIG.xHandle) el.xHandle.textContent = TOKEN_CONFIG.xHandle;
  el.xLink.href = TOKEN_CONFIG.xUrl || (TOKEN_CONFIG.xHandle ? "https://x.com/" + TOKEN_CONFIG.xHandle.replace(/^@/, "") : "https://x.com");
}
let toastTimer = null;
el.caPill.addEventListener("click", async () => {
  const ca = String(TOKEN_CONFIG.ca || "").trim();
  if (!ca) { showToast("CA drops at launch"); return; }
  try { await navigator.clipboard.writeText(ca); showToast("CA copied"); } catch (_) { showToast(ca); }
});
function showToast(t) {
  el.toast.textContent = t; el.toast.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.toast.hidden = true; }, 1600);
}

function openSim() {
  state.simOpen = true;
  el.sheet.classList.add("open"); el.sheet.setAttribute("aria-hidden", "false");
  el.stage.classList.add("sim-open");
  el.btnSim.setAttribute("aria-expanded", "true");
}
function closeSim() {
  state.simOpen = false;
  el.sheet.classList.remove("open"); el.sheet.setAttribute("aria-hidden", "true");
  el.stage.classList.remove("sim-open");
  el.btnSim.setAttribute("aria-expanded", "false");
}
el.btnSim.addEventListener("click", () => { state.simOpen ? closeSim() : openSim(); });
el.closeSim.addEventListener("click", closeSim);
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSim(); });

function markSim() { state.simOverride = true; }

el.range.addEventListener("input", () => {
  markSim();
  setTargetMc(tToMc(Number(el.range.value) / 1000));
});
el.presets.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-mc]");
  if (!b) return;
  markSim();
  const mc = Number(b.dataset.mc);
  const up = mc > state.targetMc;
  setTargetMc(mc);
  if (up) triggerBuy({ sol: 1.2, feed: false });
});

// action buttons change MC and play the matching animation
$("act-buy").addEventListener("click", () => {
  markSim();
  const sol = 0.5;
  setTargetMc(state.targetMc * 1.12 + 600);
  triggerBuy({ sol });
});
$("act-whale").addEventListener("click", () => {
  markSim();
  setTargetMc(state.targetMc * 1.45 + 4000);
  triggerBuy({ sol: 5, whale: true });
});
$("act-sell").addEventListener("click", () => {
  markSim();
  setTargetMc(state.targetMc * 0.93);
  triggerSell({ sol: 0.6 });
});
$("act-dump").addEventListener("click", () => {
  markSim();
  setTargetMc(state.targetMc * 0.68);
  triggerSell({ sol: 8.4, dump: true });
});
el.backLive.addEventListener("click", () => {
  state.simOverride = false;
  if (!isLive()) { state.feed = []; renderFeed(); }
  setTargetMc(isLive() && lastLiveMc ? lastLiveMc : TOKEN_CONFIG.demoStartMc);
});

// sound
window.addEventListener("pointerdown", unlockAudio, { once: false });
window.addEventListener("keydown", unlockAudio, { once: false });
el.btnSound.addEventListener("click", (e) => {
  e.stopPropagation();
  ensureAudio();
  if (sound.ctx && sound.ctx.state === "suspended") sound.ctx.resume().catch(() => {});
  // the pointerdown of this same click may have just unlocked + enabled sound; don't flip it straight back off
  if (sound.unlockedAt && performance.now() - sound.unlockedAt < 500) sound.enabled = true;
  else sound.enabled = !sound.enabled;
  sound.unlocked = true;
  syncSoundIcon();
});

// ===================== LIVE SOLANA FEED =====================
const liveFeed = { solUsd: 0, ws: null, retryMs: 1500, seen: new Set(), wsTradesSincePoll: 0 };
let lastLiveMc = null;
let lastPolledMC = null;

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
async function refreshSolPrice() {
  let p = NaN;
  try {
    const r = await fetch("https://lite-api.jup.ag/price/v3?ids=" + SOL_MINT);
    if (r.ok) {
      const d = await r.json();
      p = Number(d?.[SOL_MINT]?.usdPrice ?? d?.data?.[SOL_MINT]?.usdPrice);
    }
  } catch (_) {}
  if (!(Number.isFinite(p) && p > 0)) {
    // fallback: DexScreener SOL/USDC pair
    try {
      const r = await fetch("https://api.dexscreener.com/latest/dex/tokens/" + SOL_MINT);
      if (r.ok) {
        const d = await r.json();
        const pairs = Array.isArray(d?.pairs) ? d.pairs.filter((x) => x?.chainId === "solana" && x?.baseToken?.address === SOL_MINT) : [];
        const usdc = pairs.filter((x) => x?.quoteToken?.address === USDC_MINT);
        const best = (usdc.length ? usdc : pairs).sort((a, b) => (b?.liquidity?.usd || 0) - (a?.liquidity?.usd || 0))[0];
        p = Number(best?.priceUsd);
      }
    } catch (_) {}
  }
  if (Number.isFinite(p) && p > 0) liveFeed.solUsd = p;
}
function shortWallet(w) { const s = String(w || ""); return s.length > 8 ? s.slice(0, 4) + "…" + s.slice(-2) : s; }

function applyLiveMc(mcUsd, source) {
  if (!Number.isFinite(mcUsd) || mcUsd <= 0) return;
  const initial = lastLiveMc === null;
  if (source === "ws") liveFeed.lastStreamMcAt = Date.now();
  lastLiveMc = mcUsd;
  if (state.simOverride) return;
  const prev = state.targetMc;
  setTargetMc(mcUsd);
  if (initial) return;
  if (source === "poll") {
    const delta = mcUsd - prev;
    if (liveFeed.wsTradesSincePoll > 0) { liveFeed.wsTradesSincePoll = 0; return; }
    if (delta > Math.max(40, prev * 0.004)) triggerBuy({ sol: null, wallet: "live", feed: false });
    else if (delta < -Math.max(60, prev * 0.01)) triggerSell({ sol: null, wallet: "live", feed: false });
  }
}

function onLiveTrade(msg) {
  if (!msg || typeof msg !== "object") return;
  const mint = String(TOKEN_CONFIG.ca || "").trim();
  if (msg.mint && String(msg.mint) !== mint) return;
  const sig = msg.signature ? String(msg.signature) : null;
  if (sig) {
    if (liveFeed.seen.has(sig)) return;
    liveFeed.seen.add(sig);
    if (liveFeed.seen.size > 400) liveFeed.seen.delete(liveFeed.seen.values().next().value);
  }
  const mcUsdDirect = Number(msg.marketCapUsd ?? msg.usdMarketCap);
  const mcSol = Number(msg.marketCapSol);
  if (Number.isFinite(mcUsdDirect) && mcUsdDirect > 0) applyLiveMc(mcUsdDirect, "ws");
  else if (Number.isFinite(mcSol) && mcSol > 0 && liveFeed.solUsd > 0) applyLiveMc(mcSol * liveFeed.solUsd, "ws");
  else if (Number.isFinite(mcSol) && mcSol > 0) refreshSolPrice().then(() => { if (liveFeed.solUsd > 0) applyLiveMc(mcSol * liveFeed.solUsd, "ws"); });
  const tx = String(msg.txType || "").toLowerCase();
  const sol = Number(msg.solAmount);
  const wallet = msg.traderPublicKey ? shortWallet(msg.traderPublicKey) : "anon";
  if (tx === "buy" || tx === "sell" || tx === "create") {
    liveFeed.wsTradesSincePoll += 1;
    const side = tx === "sell" ? "sell" : "buy";
    if (state.simOverride) { pushFeed(side, wallet, Number.isFinite(sol) ? sol : null); return; }
    if (side === "buy") triggerBuy({ sol: Number.isFinite(sol) ? sol : 0.5, wallet, whale: sol >= 3 });
    else triggerSell({ sol: Number.isFinite(sol) ? sol : 0.4, wallet, dump: sol >= 3 });
  }
}

// Fallback trades from GeckoTerminal, including after the token graduates from pump.fun.
async function findLivePool() {
  if (liveFeed.pool) return liveFeed.pool;
  // back off after a miss so a not-yet-indexed mint doesn't hammer (and 429) the indexers every poll
  if (liveFeed.poolMissAt && Date.now() - liveFeed.poolMissAt < 15000) return null;
  const ca = encodeURIComponent(String(TOKEN_CONFIG.ca).trim());
  let dexAnswered = false;
  try {
    const r = await fetch("https://api.dexscreener.com/latest/dex/tokens/" + ca);
    if (r.ok) {
      const d = await r.json();
      dexAnswered = true;
      const pairs = Array.isArray(d?.pairs) ? d.pairs.filter((x) => x?.chainId === "solana" && x?.pairAddress).sort((a, b) => (b?.liquidity?.usd || 0) - (a?.liquidity?.usd || 0)) : [];
      if (pairs[0]) { liveFeed.pool = pairs[0].pairAddress; return liveFeed.pool; }
    }
  } catch (_) {}
  // DexScreener answered and knows no pool yet (pre-launch / just launched on the curve): nothing to find.
  if (dexAnswered) { liveFeed.poolMissAt = Date.now(); return null; }
  try {
    const r = await fetch("https://api.geckoterminal.com/api/v2/search/pools?query=" + ca + "&network=solana");
    if (r.ok) {
      const d = await r.json();
      const pools = Array.isArray(d?.data) ? d.data : [];
      const addr = pools[0]?.attributes?.address;
      if (addr) { liveFeed.pool = addr; return addr; }
    }
  } catch (_) {}
  liveFeed.poolMissAt = Date.now();
  return null;
}

async function pollLiveTrades() {
  if (!isLive() || liveFeed.tradePollBusy) return;
  liveFeed.tradePollBusy = true;
  try { await fetchFallbackTrades(); } finally { liveFeed.tradePollBusy = false; }
}

async function fetchFallbackTrades() {
  if (!isLive()) return;
  const pool = await findLivePool();
  if (!pool) return;
  let trades = [];
  try {
    const r = await fetch("https://api.geckoterminal.com/api/v2/networks/solana/pools/" + encodeURIComponent(pool) + "/trades");
    if (!r.ok) return;
    const d = await r.json();
    trades = Array.isArray(d?.data) ? d.data : [];
  } catch (_) { return; }
  const rows = trades.map((t) => t?.attributes || {}).filter((a) => a.tx_hash).sort((a, b) => Date.parse(a.block_timestamp || 0) - Date.parse(b.block_timestamp || 0));
  const first = !liveFeed.tradesPrimed;
  liveFeed.tradesPrimed = true;
  const cutoff = Date.now() - 20000;
  for (const a of rows) {
    const id = String(a.tx_hash);
    if (liveFeed.seen.has(id)) continue;
    liveFeed.seen.add(id);
    if (liveFeed.seen.size > 600) liveFeed.seen.delete(liveFeed.seen.values().next().value);
    if (first && !(Date.parse(a.block_timestamp || 0) > cutoff)) continue;
    const side = String(a.kind || "").toLowerCase() === "sell" ? "sell" : "buy";
    const usd = Number(a.volume_in_usd);
    const sol = Number.isFinite(usd) && liveFeed.solUsd > 0 ? usd / liveFeed.solUsd : null;
    const wallet = a.tx_from_address ? shortWallet(a.tx_from_address) : "anon";
    liveFeed.wsTradesSincePoll += 1;
    if (state.simOverride) { pushFeed(side, wallet, sol); continue; }
    if (side === "buy") triggerBuy({ sol: sol ?? 0.5, wallet, whale: (sol ?? 0) >= 3 });
    else triggerSell({ sol: sol ?? 0.4, wallet, dump: (sol ?? 0) >= 3 });
  }
}

async function pollLiveMc() {
  if (!isLive()) return;
  const ca = encodeURIComponent(String(TOKEN_CONFIG.ca).trim());
  let fetched = null;
  try {
    const r = await fetch("https://lite-api.jup.ag/price/v3?ids=" + ca);
    if (r.ok) {
      const d = await r.json();
      const price = Number(d?.[TOKEN_CONFIG.ca]?.usdPrice ?? d?.data?.[TOKEN_CONFIG.ca]?.usdPrice);
      if (Number.isFinite(price) && price > 0) fetched = price * (TOKEN_CONFIG.supply || 1e9);
    }
  } catch (_) {}
  if (!fetched) {
    try {
      const r = await fetch("https://api.dexscreener.com/latest/dex/tokens/" + ca);
      if (r.ok) {
        const d = await r.json();
        const pairs = Array.isArray(d?.pairs) ? d.pairs.slice().sort((a, b) => (b?.liquidity?.usd || 0) - (a?.liquidity?.usd || 0)) : [];
        const val = Number(pairs[0]?.marketCap || pairs[0]?.fdv);
        if (Number.isFinite(val) && val > 0) fetched = val;
      }
    } catch (_) {}
  }
  if (!fetched) {
    try {
      const pool = await findLivePool();
      if (pool) {
        const r = await fetch("https://api.geckoterminal.com/api/v2/networks/solana/pools/" + encodeURIComponent(pool));
        if (r.ok) {
          const d = await r.json();
          const at = d?.data?.attributes || {};
          const val = Number(at.market_cap_usd || at.fdv_usd);
          if (Number.isFinite(val) && val > 0) fetched = val;
        }
      }
    } catch (_) {}
  }
  if (fetched) {
    lastPolledMC = fetched;
    if (liveFeed.lastStreamMcAt && Date.now() - liveFeed.lastStreamMcAt < 10000) return;
    applyLiveMc(fetched, "poll");
  }
}

// ---- Free real-time feed: Solana logsSubscribe on the mint ----
// Public Solana RPC websockets push every confirmed
// transaction that mentions the mint within ~1s, and pump.fun embeds its TradeEvent (mint, SOL amount,
// buy/sell, trader, bonding-curve reserves) as a "Program data:" log, so we decode the trade right
// out of the notification and feed it to onLiveTrade() as buy and sell trades.
const CHAIN_WS_URLS = ["wss://solana-rpc.publicnode.com", "wss://api.mainnet-beta.solana.com"];
const PUMP_TRADE_EVENT_DISC = [189, 219, 127, 211, 78, 230, 97, 238]; // bddb7fd34ee661ee
const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function b58encode(bytes) {
  let n = 0n;
  for (const b of bytes) n = n * 256n + BigInt(b);
  let out = "";
  while (n > 0n) { out = B58_ALPHABET[Number(n % 58n)] + out; n /= 58n; }
  for (const b of bytes) { if (b === 0) out = "1" + out; else break; }
  return out;
}

function decodePumpTradeEvent(b64, signature) {
  let bin;
  try { bin = atob(b64); } catch (_) { return null; }
  if (bin.length < 129) return null;
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  for (let i = 0; i < 8; i++) if (buf[i] !== PUMP_TRADE_EVENT_DISC[i]) return null;
  const dv = new DataView(buf.buffer);
  const mint = b58encode(buf.subarray(8, 40));
  const solAmount = Number(dv.getBigUint64(40, true)) / 1e9;
  const tokenAmount = Number(dv.getBigUint64(48, true)) / 1e6;
  const isBuy = buf[56] === 1;
  const user = b58encode(buf.subarray(57, 89));
  const vSol = Number(dv.getBigUint64(97, true));
  const vTok = Number(dv.getBigUint64(105, true));
  const marketCapSol = vTok > 0 ? (vSol / vTok) * 1e6 : null;
  return {
    signature, mint, traderPublicKey: user, txType: isBuy ? "buy" : "sell",
    solAmount, tokenAmount, marketCapSol, source: "chain",
  };
}

function onChainLogs(value) {
  if (!value || value.err) return;
  const logs = Array.isArray(value.logs) ? value.logs : [];
  const mint = String(TOKEN_CONFIG.ca || "").trim();
  for (const line of logs) {
    if (typeof line !== "string" || !line.startsWith("Program data: ")) continue;
    const ev = decodePumpTradeEvent(line.slice(14).trim(), value.signature ? String(value.signature) : null);
    if (!ev || ev.mint !== mint) continue;
    liveFeed.chainTrades = (liveFeed.chainTrades || 0) + 1;
    onLiveTrade(ev);
  }
}

function scheduleChainReconnect() {
  if (liveFeed.chainReconnectTimer) return;
  const wait = liveFeed.chainRetryMs || 1500;
  liveFeed.chainRetryMs = Math.min(15000, Math.round(wait * 2));
  liveFeed.chainReconnectTimer = setTimeout(() => { liveFeed.chainReconnectTimer = null; connectChainLogsWs(); }, wait);
}

function connectChainLogsWs() {
  if (!isLive() || typeof WebSocket === "undefined") return;
  if (liveFeed.chainWs && (liveFeed.chainWs.readyState === WebSocket.OPEN || liveFeed.chainWs.readyState === WebSocket.CONNECTING)) return;
  const idx = liveFeed.chainUrlIdx || 0;
  const url = CHAIN_WS_URLS[idx % CHAIN_WS_URLS.length];
  let ws;
  try { ws = new WebSocket(url); } catch (_) { liveFeed.chainUrlIdx = idx + 1; scheduleChainReconnect(); return; }
  liveFeed.chainWs = ws;
  let opened = false;
  const connectTimeout = setTimeout(() => {
    if (liveFeed.chainWs === ws && (liveFeed.chainSubId === undefined || liveFeed.chainSubId === null)) {
      liveFeed.chainUrlIdx = idx + 1;
      ws.close();
    }
  }, 8000);
  ws.addEventListener("open", () => {
    if (liveFeed.chainWs !== ws) return;
    opened = true;
    liveFeed.chainRetryMs = 1500;
    try {
      ws.send(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "logsSubscribe", params: [{ mentions: [String(TOKEN_CONFIG.ca).trim()] }, { commitment: "confirmed" }] }));
    } catch (_) {}
  });
  ws.addEventListener("message", (ev) => {
    let msg;
    try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : ""); } catch (_) { return; }
    if (msg && msg.id === 1) {
      if (msg.error) { liveFeed.chainUrlIdx = idx + 1; try { ws.close(); } catch (_) {} }
      else { liveFeed.chainSubId = msg.result; clearTimeout(connectTimeout); }
      return;
    }
    if (msg && msg.method === "logsNotification") {
      try { onChainLogs(msg.params && msg.params.result && msg.params.result.value); } catch (_) {}
    }
  });
  ws.addEventListener("error", () => { try { ws.close(); } catch (_) {} });
  ws.addEventListener("close", () => {
    clearTimeout(connectTimeout);
    if (liveFeed.chainWs !== ws) return;
    liveFeed.chainWs = null;
    liveFeed.chainSubId = null;
    if (!opened) liveFeed.chainUrlIdx = idx + 1; // try the other public RPC next time
    scheduleChainReconnect();
  });
}

function startLiveFeed() {
  if (!isLive()) return;
  refreshSolPrice();
  setInterval(refreshSolPrice, 20000);
  connectChainLogsWs();
  // fallbacks for post-graduation / websocket outages
  pollLiveMc();
  setInterval(pollLiveMc, TOKEN_CONFIG.pollIntervalMs || 2000);
  pollLiveTrades();
  setInterval(pollLiveTrades, 2500);
  // if the tab was asleep / offline, reconnect promptly when it comes back
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { connectChainLogsWs(); } });
  window.addEventListener("online", () => { connectChainLogsWs(); });
}

// ===================== DEMO AMBIENT =====================

// ===================== DEMO AMBIENT =====================
let demoTimer = 0;
function demoAmbient(dt) {
  if (isLive() || !TOKEN_CONFIG.demoAmbient || state.simOverride || state.simOpen) return;
  demoTimer += dt;
  if (demoTimer < 5.5) return;
  demoTimer = 0;
  const r = Math.random();
  if (r < 0.7) {
    const sol = 0.1 + Math.random() * 1.4;
    setTargetMc(clamp(state.targetMc * (1 + 0.015 + Math.random() * 0.03), MIN_MC, 20000));
    triggerBuy({ sol });
  } else {
    setTargetMc(clamp(state.targetMc * 0.975, 9000, MAX_MC));
    triggerSell({ sol: 0.2 + Math.random() * 0.6 });
  }
}

// ===================== LOOP =====================
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  demoAmbient(dt);
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ===================== BOOT =====================
applyConfig();
buildMinimapMarks();
const params = new URLSearchParams(location.search);
if (params.get("mc")) { state.simOverride = true; setTargetMc(Number(params.get("mc")), { snap: true }); }
if (params.get("still") === "1") TOKEN_CONFIG.demoAmbient = false;
state.floors = floorsForMc(state.mc);
state.camTop = state.floors * FH;
state.inspectTop = state.camTop;
renderFeed();
updateHud();
syncSoundIcon();
startLiveFeed();
requestAnimationFrame(frame);

// debug/testing hook
window.__tower = {
  liveFeed, onLiveTrade, onChainLogs, decodePumpTradeEvent,
  state, TOKEN_CONFIG,
  setMc: (mc) => { markSim(); setTargetMc(mc); },
  buy: (o) => triggerBuy(o || {}),
  sell: (o) => triggerSell(o || {}),
  dump: () => triggerSell({ sol: 8.4, dump: true }),
  floorsForMc, zoneIndexForMc,
};
