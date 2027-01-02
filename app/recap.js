// 經典回顧: the whole trip as one vertical film (1080 × 1920), drawn on a canvas.
// Every picture depends only on the time asked for, so watching it here and writing it to a video
// file give exactly the same result. Times inside a scene are counted in beats of the music.
import { BEAT } from './mp4.js';
import { LEGS, FOUR } from './finale.js';
import { SPAIN_BORDER } from './world/spain-map.js';
import { PARTY } from './world/team.js';

export const W = 1080, H = 1920;
const INK = '#2b2433', CREAM = '#fff8e7', YEL = '#ffd23f', RED = '#ff5a5f';
export const CITY = {
  madrid: { zh: '馬德里', en: 'MADRID', c: '#ffd23f', d: '#c98a00', days: '12/24 – 12/26', at: [40.4168, -3.7038], lx: -30, ly: -80 },
  sevilla: { zh: '塞維亞', en: 'SEVILLA', c: '#ff9a3c', d: '#c85e0a', days: '12/26 – 12/28', at: [37.3891, -5.988], lx: -110, ly: 84 },
  granada: { zh: '格拉納達', en: 'GRANADA', c: '#f0685b', d: '#b3382c', days: '12/28 – 12/29', at: [37.1773, -3.5986], lx: 90, ly: 88 },
  barcelona: { zh: '巴塞隆納', en: 'BARCELONA', c: '#3fa7ff', d: '#1f6fbd', days: '12/29 – 1/3', at: [41.388, 2.17], lx: -60, ly: -84 },
};
const ZH = '"PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif', EN = '"Arial Rounded MT Bold","Hiragino Maru Gothic ProN","PingFang TC","Noto Sans TC",sans-serif';
const clamp = x => Math.max(0, Math.min(1, x)), prog = (b, from, len = 1) => clamp((b - from) / len);
const out = x => 1 - (1 - x) ** 3, back = x => x <= 0 ? 0 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2, mix = (a, b, k) => a + (b - a) * k;
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const dayText = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`, num = n => Math.round(n).toLocaleString('en-US');
// A hop on every beat, for everybody who is standing around.
const hop = (b, k = 0) => Math.abs(Math.sin((b + k) * Math.PI)) ** .8;

function shape(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else { const q = Math.min(r, w / 2, h / 2); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath(); } }
function card(g, x, y, w, h, { fill = CREAM, r = 40, line = 9, drop = 14 } = {}) {
  if (drop) { shape(g, x, y + drop, w, h, r); g.fillStyle = INK; g.fill(); g.lineWidth = line; g.strokeStyle = INK; g.stroke(); }
  shape(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); }
}
function label(g, s, x, y, size, { color = INK, line = 0, edge = INK, align = 'center', font = ZH, max = 0, weight = 900 } = {}) {
  s = String(s); g.font = `${weight} ${size}px ${font}`;
  if (max) { const w = g.measureText(s).width; if (w > max) { size = Math.max(18, size * max / w); g.font = `${weight} ${size}px ${font}`; } }
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (line) { g.lineWidth = line * 2; g.strokeStyle = edge; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y); return size;
}
function lines(g, s, max, size, most, font = ZH) {
  g.font = `900 ${size}px ${font}`; const out = ['']; const NO = '，。、！？；：」』）…,.!?)';
  for (const w of String(s).replace(/\s+/g, ' ').trim().match(/[A-Za-zÀ-ÿ0-9'’.,-]+ ?|./gu) || []) {
    if (g.measureText(out.at(-1) + w).width > max && out.at(-1) && !NO.includes(w)) out.push('');
    out[out.length - 1] += w;
  }
  if (out.length > most) { out.length = most; out[most - 1] = out[most - 1].replace(/.{1,2}$/u, '…'); }
  return out.map(l => l.trim());
}
function within(g, x, y, k, a, fn) { if (k <= 0) return; g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); fn(); g.restore(); }
function pill(g, s, x, y, size, fill, color = INK, max = 900) {
  g.font = `900 ${size}px ${ZH}`; const w = Math.min(max, g.measureText(s).width) + size * 1.4, h = size * 1.75;
  card(g, x - w / 2, y - h / 2, w, h, { fill, r: h / 2, line: 7, drop: 8 }); label(g, s, x, y + 2, size, { color, max });
}

export class Recap {
  // data: { stats, score, title, awards, content, line: timeline(content) }, art: { name → url }, file(id) → Promise<Blob>, thumb(id) → url
  constructor({ data, art, file, thumb }) {
    Object.assign(this, { data, art, file, thumb }); this.scenes = data.line.scenes; this.seconds = data.line.beats * BEAT;
    this.pics = new Map(); this.media = new Map(); this.cache = new Map(); this.dead = false;
    this.clips = Object.assign(document.createElement('div'), { className: 'rc-clips' }); this.clips.setAttribute('aria-hidden', 'true'); document.body.append(this.clips);
  }
  at(t) { const b = Math.max(0, Math.min(this.data.line.beats - 1e-6, t / BEAT)); let i = this.scenes.length - 1; while (i > 0 && this.scenes[i].at > b) i--; return { i, scene: this.scenes[i], b: b - this.scenes[i].at, beat: b }; }
  start(i) { return this.scenes[i].at * BEAT; }

  // ---------- pictures and clips, fetched shortly before they are needed and let go afterwards
  async picture(name) {
    if (!this.pics.has(name)) this.pics.set(name, (async () => { const img = new Image(); img.src = this.art(name); await (img.decode ? img.decode() : new Promise((ok, no) => { img.onload = ok; img.onerror = no; })); return img; })().catch(() => null).then(img => { this.pics.set(name, img); return img; }));
    return this.pics.get(name);
  }
  pic(name) { const p = this.pics.get(name); return p instanceof Image ? p : null; }
  async base() { await Promise.all(['night', 'trophy', ...PARTY.flatMap((_, i) => [`p${i}`, `p${i}-crown`])].map(n => this.picture(n))); }
  async ready(t) {
    const { i } = this.at(t), keep = new Set();
    for (const n of [i, i + 1]) {
      const s = this.scenes[n]; if (!s) continue;
      if (s.id === 'city') { const own = [this.picture(s.city)]; for (const x of s.slots) if (x.kind !== 'moment') { keep.add(x.item.id); own.push(this.fetch(x.item)); } if (n === i) await Promise.all(own); }
    }
    for (const [id, m] of this.media) if (!keep.has(id)) { this.drop(m); this.media.delete(id); }
  }
  fetch(item) {
    if (!this.media.has(item.id)) { const m = { item, src: null, w: 0, h: 0 }; m.done = this.open(m).catch(() => this.still(m, this.thumb(item.id))).catch(() => {}); this.media.set(item.id, m); }
    return this.media.get(item.id).done;
  }
  async still(m, url) {
    if (!url) return; const img = new Image(); img.src = url; await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
    const k = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); img.src = '';
    if (m.gone) { c.width = 0; return; } m.src = c; m.w = c.width; m.h = c.height;
  }
  async open(m) {
    const blob = await this.file(m.item.id); if (!blob) throw new Error('missing'); if (m.gone) return;
    m.url = URL.createObjectURL(blob);
    if (m.item.kind === 'photo') { await this.still(m, m.url); URL.revokeObjectURL(m.url); m.url = ''; return; }
    const v = m.video = document.createElement('video'); v.muted = v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; this.clips.append(v);
    const on = (name, ms) => new Promise((ok, no) => { const end = setTimeout(() => no(new Error('slow')), ms); v.addEventListener(name, () => { clearTimeout(end); ok(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(end); no(new Error('no')); }, { once: true }); });
    try {
      const data = on('loadeddata', 9000); v.src = m.url; v.load(); v.play().then(() => { if (!this.playing) v.pause(); }).catch(() => {}); await data; // iPhones only decode once playback was asked for
      const len = Number.isFinite(v.duration) ? v.duration : m.item.dur || 0; m.from = Math.max(0, Math.min(len / 4, len - 2.6)); m.len = len;
      v.pause(); const at = on('seeked', 4000); v.currentTime = m.from; await at.catch(() => {});
      if (!v.videoWidth) throw new Error('no picture'); m.src = v; m.w = v.videoWidth; m.h = v.videoHeight;
    } catch (error) { v.remove(); m.video = null; throw error; }
  }
  drop(m) { m.gone = true; if (m.video) { m.video.pause(); m.video.removeAttribute('src'); m.video.load(); m.video.remove(); m.video = null; } if (m.url) URL.revokeObjectURL(m.url); if (m.src instanceof HTMLCanvasElement) m.src.width = m.src.height = 0; m.src = null; }
  slotTimes(s) { let at = 4; return s.slots.map((x, i) => { const from = at; at += s.lens[i]; return { x, from, len: s.lens[i] }; }); }
  // Which clip is on top at time t, and where in it we should be.
  clipAt(t) {
    const { scene, b } = this.at(t); if (scene.id !== 'city') return null;
    const cur = this.slotTimes(scene).find(k => b >= k.from && b < k.from + k.len), m = cur?.x.kind === 'video' && this.media.get(cur.x.item.id);
    return m?.video && m.src ? { m, want: m.from + Math.min((b - cur.from) * BEAT, Math.max(0, m.len - m.from - .05)) } : null;
  }
  live(t, playing) {
    this.playing = playing; const now = this.clipAt(t);
    for (const m of this.media.values()) if (m.video && m !== now?.m && !m.video.paused) m.video.pause();
    if (!now) return; const v = now.m.video;
    if (Math.abs(v.currentTime - now.want) > .6) v.currentTime = now.want;
    if (playing && v.paused) v.play().catch(() => {}); else if (!playing && !v.paused) v.pause();
  }
  // For the video file: wait until the clip really shows the moment we are drawing.
  async exact(t) {
    const now = this.clipAt(t); if (!now || now.m.stuck > 1) return; const v = now.m.video, want = Math.floor(now.want * 15) / 15; if (!v.paused) v.pause();
    if (Math.abs(v.currentTime - want) < .02) return;
    // A clip that will not seek on this phone stays a still picture instead of holding everything up.
    await new Promise(ok => { const end = setTimeout(() => { now.m.stuck = (now.m.stuck || 0) + 1; ok(); }, 1500); v.addEventListener('seeked', () => { clearTimeout(end); ok(); }, { once: true }); v.currentTime = want; });
  }
  dispose() { this.dead = true; for (const m of this.media.values()) this.drop(m); this.media.clear(); this.clips.remove(); for (const c of this.cache.values()) if (c instanceof HTMLCanvasElement) c.width = c.height = 0; this.cache.clear(); }

  // ---------- drawing
  draw(g, t) {
    const { i, scene, b, beat } = this.at(t);
    g.save(); g.scale(g.canvas.width / W, g.canvas.height / H); g.imageSmoothingQuality = 'high';
    this[`_${scene.id}`](g, b, scene, t);
    const cuts = [this.scenes[i].at, this.scenes[i + 1]?.at].filter(x => x > 0), cut = cuts.find(x => Math.abs(beat - x) < .5); // swish between scenes
    if (cut !== undefined) this.wipe(g, (beat - cut) * 2, this.scenes.findIndex(s => s.at === cut));
    g.restore();
  }
  // The picture to share: the last frame, standing still.
  poster(g) { g.save(); g.scale(g.canvas.width / W, g.canvas.height / H); g.imageSmoothingQuality = 'high'; this._final(g, 19.5, this.scenes.at(-1), this.seconds - .2, true); g.restore(); }
  wipe(g, k, n) {
    const x = (k < 0 ? -1 + out(1 + k) : 1 - out(1 - k)) * (W + 620), colors = [[RED, YEL], [YEL, '#3fa7ff'], ['#3fa7ff', '#ff8fc8'], ['#5fc15a', YEL]][n % 4];
    const band = (from, to, c) => { g.beginPath(); g.moveTo(from + 200, -20); g.lineTo(to + 200, -20); g.lineTo(to - 200, H + 20); g.lineTo(from - 200, H + 20); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); };
    band(x - 420, x + W + 420, colors[1]); band(x - 300, x + W + 300, colors[0]); band(x - 200, x + W + 200, INK);
  }
  burst(g, a, c, t) {
    g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = c; g.beginPath();
    for (let i = 0; i < 12; i++) { const q = i / 12 * Math.PI * 2 + t * .12; g.moveTo(W / 2, H * .46); g.lineTo(W / 2 + Math.cos(q) * 1900, H * .46 + Math.sin(q) * 1900); g.lineTo(W / 2 + Math.cos(q + .26) * 1900, H * .46 + Math.sin(q + .26) * 1900); g.closePath(); }
    g.fill(); g.drawImage(this.dots(), 0, 0, W, H);
  }
  dots() {
    let c = this.cache.get('dots'); if (c) return c; c = document.createElement('canvas'); c.width = W / 2; c.height = H / 2; const g = c.getContext('2d'); g.fillStyle = '#ffffff';
    for (let y = 0; y < 42; y++) for (let x = 0; x < 24; x++) { const k = Math.abs(y / 41 - .5) * 2, r = Math.max(0, k - .35) * 7; if (r > .3) { g.globalAlpha = .28; g.beginPath(); g.arc(x * 23.5 + (y % 2) * 11.7, y * 23.5, r, 0, 7); g.fill(); } }
    this.cache.set('dots', c); return c;
  }
  who(g, i, x, foot, k, { crown = false, a = 0, sq = 1 } = {}) { const p = this.pic(`p${i}${crown ? '-crown' : ''}`); if (!p) return; g.save(); g.translate(x, foot); g.rotate(a); g.scale(k * (2 - sq), k * sq); g.fillStyle = 'rgba(43,36,51,.22)'; g.drawImage(p, -p.width / 2, -p.height + 44); g.restore(); }
  shadow(g, x, y, w, k = 1) { g.fillStyle = 'rgba(43,36,51,.25)'; g.beginPath(); g.ellipse(x, y, w * (1.15 - .3 * k), 22 * (1.15 - .3 * k), 0, 0, 7); g.fill(); }
  team(g, b, foot, from, { crown = false, k = .92, high = 60 } = {}) {
    [[0, 205], [1, 440], [2, 672], [3, 880]].forEach(([i, x], n) => {
      const p = prog(b, from + n * .5, .8); if (p <= 0) return; const up = p < 1 ? (1 - out(p)) * 700 : 0, j = p < 1 ? 0 : hop(b, n * .25) * high;
      if (p >= 1) this.shadow(g, x, foot + 6, 105, j / high); this.who(g, i, x, foot + up - j, k, { crown, a: Math.sin((b + n) * Math.PI) * .035, sq: p < 1 ? 1 : .97 + .05 * (j / high) });
    });
  }
  confetti(g, t, n = 60) {
    const C = [RED, YEL, '#3fc5ff', '#6be675', '#ff9de2', '#9d70e0'];
    for (let i = 0; i < n; i++) { const v = 260 + rnd(i) * 320, y = ((rnd(i + 50) * (H + 200) + t * v) % (H + 200)) - 100, x = rnd(i + 99) * W + Math.sin(t * 2 + i) * 40; g.save(); g.translate(x, y); g.rotate(t * (2 + rnd(i) * 4) + i); g.scale(1, Math.cos(t * 5 + i)); g.fillStyle = C[i % 6]; g.fillRect(-13, -9, 26, 18); g.restore(); }
  }
  fireworks(g, t, n = 7, top = 900) {
    const C = [YEL, '#ff8fc8', '#7fe0ff', '#9cff8a', '#ffb36b'];
    for (let i = 0; i < n; i++) {
      const gap = 2.3, q = (t + i * gap / n) / gap, turn = Math.floor(q), k = q - turn, s = turn * 17 + i * 5, x = 120 + rnd(s) * (W - 240), y = 120 + rnd(s + 3) * (top - 240), R = (170 + rnd(s + 7) * 150) * out(Math.min(1, k * 1.6)), a = k < .55 ? 1 : 1 - (k - .55) / .45;
      g.globalAlpha = Math.max(0, a); g.fillStyle = C[s % 5];
      for (let j = 0; j < 22; j++) { const q = j / 22 * 6.283 + s, r = R * (j % 2 ? 1 : .62); g.beginPath(); g.arc(x + Math.cos(q) * r, y + Math.sin(q) * r + k * k * 90, 9 * (1 - k * .6), 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  cover(g, img, zoom = 1, dx = 0, dy = 0) { if (!img) return; const k = Math.max(W / img.width, H / img.height) * zoom, w = img.width * k, h = img.height * k; g.drawImage(img, (W - w) / 2 + dx * (w - W) / 2, (H - h) / 2 + dy * (h - H) / 2, w, h); }
  heading(g, s, b, y = 250, color = '#fff') { within(g, W / 2, y, back(prog(b, .2, .9)), -.03, () => label(g, s, 0, 0, 104, { color, line: 13, max: 960 })); }

  _title(g, b, s, t) {
    this.burst(g, '#ffcf33', '#ffbe14', t);
    within(g, W / 2, 360, back(prog(b, .1, 1)), -.07 + Math.sin(t * 1.6) * .012, () => label(g, '¡VAMOS!', 0, 0, 212, { font: EN, color: RED, line: 19, edge: INK }));
    within(g, W / 2, 640, back(prog(b, 1, 1)), 0, () => label(g, '西班牙大冒險', 0, 0, 158, { color: '#fff', line: 17 }));
    within(g, W / 2, 835, back(prog(b, 2, .9)), -.02, () => pill(g, '經典回顧', 0, 0, 82, RED, '#fff'));
    within(g, W / 2, 985, back(prog(b, 3, .9)), 0, () => label(g, '2026.12.23 – 2027.01.04', 0, 0, 56, { font: EN }));
    this.team(g, b, 1660, 3, { high: 80 }); this.confetti(g, t, b > 3 ? 46 : 0);
  }
  _route(g, b, s, t) {
    const k = b - s.beats + 12, L = this.data.stats.legs, km = n => L.slice(0, n).reduce((a, l) => a + l.km, 0), far = out(prog(b, .3, 4.2)), sp = L.slice(2, 5), each = (s.beats - 7.4) / 3, land = sp.map((_, i) => out(prog(b, 6.4 + i * each, each * .9)));
    let total = km(2) * far; sp.forEach((l, i) => { total += l.km * land[i]; }); if (b > s.beats - 1.4) total = mix(total, this.data.stats.km, out(prog(b, s.beats - 1.4, 1)));
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#57bdf7'); sky.addColorStop(1, '#bfeaff'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { const x = ((rnd(i) * 1500 + t * (24 + i * 7)) % 1500) - 200, y = 380 + i * 190; g.fillStyle = 'rgba(255,255,255,.55)'; for (const [dx, dy, r] of [[0, 0, 52], [56, 12, 42], [-54, 14, 38]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); } }
    if (b < 5.6) {
      const z = 1 + prog(b, 4.8, .8) ** 2 * 2.4; g.save(); g.translate(190, 800); g.scale(z, z); g.translate(-190, -800); g.globalAlpha = 1 - prog(b, 5.1, .5);
      const P = [[880, 1330], [800, 1010], [190, 800]], isle = (x, y, r, c, name) => { g.beginPath(); g.ellipse(x, y + 20, r * 1.12, r * .62, 0, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.ellipse(x, y, r * 1.06, r * .56, 0, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); pill(g, name, x, y + r * .95, 46, '#fff'); };
      isle(...P[0], 118, '#7ed26a', '台灣'); isle(...P[1], 90, '#8fd6a0', '上海'); isle(...P[2], 150, YEL, '西班牙');
      const way = q => q < .22 ? [mix(P[0][0], P[1][0], q / .22) + Math.sin(q / .22 * 3.14) * 90, mix(P[0][1], P[1][1], q / .22)] : (u => [mix(P[1][0], P[2][0], u), mix(P[1][1], P[2][1], u) - Math.sin(u * 3.14) * 330])((q - .22) / .78);
      for (let q = 0; q < far; q += .022) { const [x, y] = way(q); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(x, y - 40, 11, 0, 7); g.fill(); g.stroke(); }
      const [x, y] = way(far), [u, v] = way(Math.min(1, far + .01)); within(g, x, y - 40, 1, Math.atan2(v - y, u - x) + (far < 1 ? 0 : -.4), () => this.plane(g)); g.restore();
    } else {
      const p = back(prog(b, 5.4, .9)), ox = 62, oy = 590, q = 92, XY = ([la, lo]) => [ox + (lo + 9.4) * .766 * q, oy + (43.9 - la) * q];
      let map = this.cache.get('spain'); if (!map) { map = new Path2D(); for (const ring of SPAIN_BORDER) ring.forEach(([lo, la], i) => { const [x, y] = XY([la, lo]); i ? map.lineTo(x, y) : map.moveTo(x, y); }); this.cache.set('spain', map); }
      g.save(); g.translate(W / 2, 950); g.scale(p, p); g.translate(-W / 2, -950);
      g.save(); g.translate(0, 20); g.fillStyle = INK; g.fill(map); g.lineWidth = 16; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(map); g.restore(); g.lineWidth = 15; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(map); g.fillStyle = '#ffe6a3'; g.fill(map);
      sp.forEach((l, i) => { if (!land[i]) return; const A = XY(CITY[l.from].at), B = XY(CITY[l.to].at), bend = [-70, 60, -170][i], way = u => [mix(A[0], B[0], u) + Math.sin(u * 3.14) * (i === 0 ? bend : 0), mix(A[1], B[1], u) + Math.sin(u * 3.14) * (i === 0 ? 0 : bend)];
        g.setLineDash([26, 20]); g.lineCap = 'round'; for (const [w, c] of [[22, INK], [11, '#fff']]) { g.beginPath(); for (let u = 0; u <= land[i] + .001; u += .04) { const [x, y] = way(Math.min(u, land[i])); u ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineWidth = w; g.strokeStyle = c; g.stroke(); } g.setLineDash([]);
        if (land[i] < 1) { const [x, y] = way(land[i]); card(g, x - 62, y - 128, 124, 104, { r: 34, line: 7, drop: 8, fill: '#fff' }); label(g, l.by, x, y - 72, 66); } });
      FOUR.forEach((c, i) => { const on = i === 0 ? prog(b, 5.9, .6) : prog(b, 6.4 + (i - 1) * each + each * .78, .6); if (!on || (i && !sp[i - 1])) return; const [x, y] = XY(CITY[c].at), C = CITY[c]; within(g, x, y, back(on), 0, () => { g.beginPath(); g.arc(0, 0, 25, 0, 7); g.fillStyle = C.c; g.fill(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); pill(g, C.zh, C.lx, C.ly, 48, C.c); }); });
      g.restore();
    }
    this.heading(g, b < 5.6 ? '飛越半個地球' : '走過四座城市', b < 5.6 ? b : b - 5.3, 250);
    card(g, 190, 1500, 700, 230, { fill: '#fff', r: 56 }); label(g, `${num(total)}`, W / 2 - 62, 1606, 138, { font: EN, color: RED, max: 480 }); label(g, '公里', 776, 1630, 62); label(g, '一路上移動了大約', W / 2, 1450, 44, { color: INK });
  }
  plane(g) {
    g.lineWidth = 9; g.strokeStyle = INK; g.lineJoin = 'round';
    const poly = (pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); };
    poly([[-8, -8], [-52, -92], [-22, -92], [36, -8]], '#ffb02e'); poly([[-72, -4], [-104, -52], [-78, -52], [-44, -4]], RED);
    g.beginPath(); g.ellipse(0, 0, 92, 29, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); poly([[-8, 8], [-52, 92], [-22, 92], [36, 8]], YEL);
    g.fillStyle = '#57bdf7'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-34 + i * 26, -5, 7, 0, 7); g.fill(); } g.beginPath(); g.arc(66, -6, 10, 0, 7); g.fill();
  }
  tiles() {
    const s = this.data.stats;
    return [['🗓️', s.days, '天', '#ffd23f'], ['🏙️', s.cities.length, '座城市', '#ff9a3c'], ['📍', s.sights.length, '個景點', '#7fd4ff'], ['🍽️', s.meals.length, '餐美食', '#ff9db5'],
      s.photos + s.videos ? ['📸', s.photos + s.videos, '張照片影片', '#b79bf0'] : ['🚄', s.legs.length, '段長途移動', '#b79bf0'], s.wishes ? ['🏵️', s.wishes, '個願望達成', '#8ddb86'] : ['🌍', s.km, '公里', '#8ddb86']];
  }
  _numbers(g, b, s, t) {
    this.burst(g, '#4fc3a1', '#45b594', t); this.heading(g, '這趟旅程的數字', b, 270);
    this.tiles().forEach(([icon, n, unit, c], i) => { const p = back(prog(b, .7 + i * .7, .8)), x = i % 2 ? 790 : 290, y = 610 + Math.floor(i / 2) * 400; within(g, x, y, p, (i % 2 ? .02 : -.02) + Math.sin(t * 2 + i) * .008, () => { card(g, -225, -170, 450, 340, { fill: '#fff', r: 48 }); shape(g, -225, -170, 450, 122, 48); g.save(); g.clip(); g.fillStyle = c; g.fillRect(-225, -170, 450, 122); g.restore(); card(g, -225, -170, 450, 340, { fill: 'rgba(0,0,0,0)', r: 48, drop: 0 }); label(g, icon, 0, -108, 84); label(g, num(n * out(prog(b, .9 + i * .7, 1.3))), 0, 32, 132, { font: EN, max: 400 }); label(g, unit, 0, 122, 44, { color: '#6b6475', max: 400 }); }); });
  }
  _city(g, b, s, t) {
    const C = CITY[s.city], k = b / s.beats, into = prog(b, 3.5, .9); this.cover(g, this.pic(s.city), 1.06 + k * .16, Math.sin(k * 3) * .4, .3 - k * .5);
    if (into > 0) { g.globalAlpha = .55 * into; g.fillStyle = C.d; g.fillRect(0, 0, W, H); g.globalAlpha = into; g.drawImage(this.dots(), 0, 0, W, H); g.globalAlpha = 1; }
    const q = out(into), y = mix(430, 205, q), z = mix(1, .5, q);
    within(g, W / 2, y, back(prog(b, .25, .9)) * z, -.04 * (1 - q), () => { label(g, C.zh, 0, 0, C.zh.length > 3 ? 224 : 270, { color: '#fff', line: 24 }); });
    within(g, W / 2, mix(628, 318, q), back(prog(b, .9, .8)) * mix(1, .62, q), .015 * (1 - q), () => pill(g, `${C.en}　${C.days}`, 0, 0, 58, C.c));
    if (into < 1) { g.globalAlpha = 1 - into; this.team(g, b, 1800 + into * 300, .8, { k: .7 }); g.globalAlpha = 1; }
    const slots = this.slotTimes(s), cur = slots.findLastIndex ? slots.findLastIndex(x => b >= x.from - .25) : slots.reduce((n, x, i) => b >= x.from - .25 ? i : n, -1);
    for (let i = Math.max(0, cur - 2); i <= cur; i++) this.postcard(g, slots[i].x, i, b - slots[i].from + .25, cur - i, C, slots[i].len);
  }
  postcard(g, x, i, b, age, C, len) {
    const p = prog(b, 0, .55), m = x.kind === 'moment' ? null : this.media.get(x.item.id), a0 = (i % 2 ? 1 : -1) * (.03 + rnd(i + 3) * .03), moved = age ? 1 : 0;
    const ratio = m?.src ? Math.max(.72, Math.min(1.5, m.w / m.h)) : .9, pw = ratio >= 1 ? 860 : Math.min(800, 1060 * ratio), ph = Math.min(1060, pw / ratio), cw = pw + 64, ch = ph + 228;
    const px = W / 2 + (i % 2 ? 46 : -46) * moved, py = 1090 - 40 * age + (1 - out(p)) * 900;
    within(g, px, py, mix(1.18, 1, out(p)) * (age ? .97 : 1), a0 + (1 - out(p)) * (i % 2 ? .3 : -.3), () => {
      card(g, -cw / 2, -ch / 2, cw, ch, { fill: '#fffdf7', r: 30, line: 9, drop: 18 });
      g.save(); shape(g, -pw / 2, -ch / 2 + 32, pw, ph, 16); g.clip();
      if (m?.src) { const z = 1.02 + .07 * clamp(b / (len + 1)), sw = pw / ph > m.w / m.h ? m.w : m.h * pw / ph, sh = sw * ph / pw; try { g.drawImage(m.src, (m.w - sw / z) / 2, (m.h - sh / z) / 2, sw / z, sh / z, -pw / 2, -ch / 2 + 32, pw, ph); } catch {} }
      else { const gr = g.createLinearGradient(0, -ph / 2, 0, ph / 2); gr.addColorStop(0, '#fff3cf'); gr.addColorStop(1, C.c); g.fillStyle = gr; g.fillRect(-pw / 2, -ch / 2 + 32, pw, ph); g.globalAlpha = .7; g.drawImage(this.dots(), -pw / 2, -ch / 2 + 32, pw, ph); g.globalAlpha = 1; within(g, 0, -ch / 2 + 32 + ph / 2, back(prog(b, .15, .8)), Math.sin(b * 3) * .05, () => label(g, x.item.emoji || (x.kind === 'video' ? '🎬' : '📷'), 0, 0, 380)); }
      g.restore(); shape(g, -pw / 2, -ch / 2 + 32, pw, ph, 16); g.lineWidth = 7; g.strokeStyle = INK; g.stroke();
      const name = x.kind === 'moment' ? x.item.text : String(x.item.place || '').replace(/^🏨\s*/, ''), sub = x.kind !== 'moment' && x.item.text ? x.item.text.replace(/\s+/g, ' ') : '', day = dayText(x.item.date), ty = ch / 2 - 98;
      pill(g, day, -cw / 2 + 128, ty - 4, 44, C.c); label(g, name, -cw / 2 + 232, sub ? ty - 30 : ty, 62, { align: 'left', max: cw - 275 }); if (sub) { g.font = `700 38px ${ZH}`; const cut = lines(g, sub, cw - 275, 38, 1)[0]; label(g, cut, -cw / 2 + 232, ty + 34, 38, { align: 'left', color: '#6b6475', max: cw - 275 }); }
    });
  }
  _food(g, b, s, t) {
    this.burst(g, '#ff7a59', '#ff6b47', t); this.heading(g, '吃進肚子的西班牙', b, 250);
    const S = this.data.stats, own = S.done.filter(i => i.tags?.some(x => ['美食', '飲品'].includes(x))), seen = new Set(), pick = [];
    for (const i of own) if (!seen.has(i.emoji)) { seen.add(i.emoji); pick.push(i.emoji); }
    for (const e of ['🍫', '🐷', '🥘', '🦑', '🧀', '🍕', '🥐', '🍷', '🍇']) if (pick.length < 9 && !seen.has(e)) { seen.add(e); pick.push(e); }
    pick.slice(0, 9).forEach((e, i) => { const x = 230 + (i % 3) * 310, y = 540 + Math.floor(i / 3) * 290, p = back(prog(b, .6 + i * .3, .7)); within(g, x, y - hop(b, i * .15) * 16, p, Math.sin(t * 2.4 + i) * .07, () => { card(g, -126, -120, 252, 240, { fill: ['#fff', '#fff3cf', '#ffe3ea'][i % 3], r: 62 }); label(g, e, 0, 6, 142); }); });
    const names = S.meals.map(m => m.en), rows = [names.filter((_, i) => i % 2 === 0), names.filter((_, i) => i % 2)];
    rows.forEach((r, n) => { if (!r.length) return; const str = r.join('  ★  ') + '  ★  '; g.save(); g.translate(W / 2, 1390 + n * 118); g.rotate(n ? .018 : -.018); g.fillStyle = n ? YEL : INK; g.fillRect(-700, -50, 1400, 100); g.font = `900 54px ${EN}`; const w = g.measureText(str).width, off = (t * (n ? -120 : 120)) % w; for (let x = -700 - w + off; x < 760; x += w) label(g, str, x, 3, 54, { align: 'left', font: EN, color: n ? INK : YEL }); g.restore(); });
    within(g, W / 2, 1690, back(prog(b, 3.4, .9)), 0, () => { label(g, S.food ? `${S.meals.length} 餐・完成 ${S.food} 個美食成就` : `一共吃了 ${S.meals.length} 餐`, 0, 0, 78, { color: '#fff', line: 12, max: 980 }); });
  }
  _quote(g, b, s) {
    const n = s.note; g.fillStyle = '#fff3d6'; g.fillRect(0, 0, W, H); g.strokeStyle = '#f0dba8'; g.lineWidth = 4; for (let y = 120; y < H; y += 92) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.strokeStyle = '#ffb3b0'; g.beginPath(); g.moveTo(110, 0); g.lineTo(110, H); g.stroke();
    within(g, W / 2, 330, back(prog(b, .1, .8)), -.05, () => label(g, n.mood || '✍️', 0, 0, 230));
    let size = 92, L = lines(g, n.text, 860, size, 8); while (L.length > 6 && size > 62) { size -= 8; L = lines(g, n.text, 860, size, 9); }
    const all = L.join('').length, shown = Math.ceil(all * prog(b, .7, s.beats - 3.6)); let used = 0;
    L.forEach((l, i) => { const part = [...l].slice(0, Math.max(0, shown - used)).join(''); used += l.length; if (part) label(g, part, 140, 560 + i * size * 1.5, size, { align: 'left' }); });
    const who = PARTY.find(p => p.id === n.who); within(g, W / 2, 1660, back(prog(b, s.beats - 3, .8)), 0, () => pill(g, `${who ? `${who.name}・` : ''}${dayText(n.date)} ${n.place}`, 0, 0, 52, YEL, INK, 800));
  }
  _badges(g, b, s, t) {
    const S = this.data.stats, L = S.level; this.burst(g, '#8b6be0', '#7d5cd6', t); this.heading(g, '解鎖的成就', b, 240);
    within(g, W / 2, 500, back(prog(b, .7, .8)), 0, () => { card(g, -450, -130, 900, 260, { fill: '#fff', r: 60 }); label(g, `Lv.${L.level}`, -400, -38, 104, { align: 'left', font: EN, color: RED }); label(g, L.title, 400, -36, 66, { align: 'right', max: 470 }); shape(g, -400, 40, 800, 50, 25); g.fillStyle = '#eee4ff'; g.fill(); g.save(); g.clip(); g.fillStyle = YEL; g.fillRect(-400, 40, 800 * (S.xp ? Math.max(.06, L.progress) : 0) * out(prog(b, 1.2, 1.6)), 50); g.restore(); g.lineWidth = 7; g.strokeStyle = INK; shape(g, -400, 40, 800, 50, 25); g.stroke(); });
    const list = S.badges.slice(0, 12), cols = list.length > 9 ? 4 : 3, gap = cols === 4 ? 246 : 316;
    list.forEach((x, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, list.length - r * cols), px = W / 2 + ((i % cols) - (inRow - 1) / 2) * gap, py = 790 + r * 258; within(g, px, py, back(prog(b, 1.5 + i * .28, .7)), 0, () => { g.beginPath(); g.arc(0, 10, 88, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(0, 0, 84, 0, 7); g.fillStyle = YEL; g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); label(g, x.icon, 0, 4, 92); label(g, x.name, 0, 128, 42, { color: '#fff', line: 7, max: gap - 18 }); }); });
    if (!list.length) { const q = S.done.slice(-6); q.forEach((x, i) => within(g, W / 2, 800 + i * 125, back(prog(b, 1.5 + i * .5, .7)), 0, () => { card(g, -450, -52, 900, 104, { fill: '#fff', r: 40, line: 7, drop: 9 }); label(g, x.emoji, -388, 2, 62); label(g, x.title, -330, 2, 46, { align: 'left', max: 750 }); })); }
    const foot = [[S.wishes, '🏵️', '願望'], [S.stamps, '🛂', '入境章'], [S.coins, '🪙', '金幣']].filter(x => x[0]); foot.forEach(([n, icon, name], i) => within(g, W / 2 + (i - (foot.length - 1) / 2) * 320, 1700, back(prog(b, 4 + i * .4, .7)), 0, () => { card(g, -145, -70, 290, 140, { fill: CREAM, r: 44, line: 8, drop: 10 }); label(g, `${icon} ${num(n * out(prog(b, 4.2 + i * .4, 1)))}`, 0, -14, 62, { font: EN, max: 260 }); label(g, name, 0, 42, 32, { color: '#6b6475' }); }));
  }
  _awards(g, b, s, t) {
    const each = s.beats / 4, i = Math.min(3, Math.floor(b / each)), q = b - i * each, m = PARTY[i]; this.burst(g, [m.shirt, '#58b7ff', '#6fcc68', '#ff9fd0'][i], ['#ef4a50', '#46a8f5', '#5fbd58', '#ff8cc5'][i], t);
    this.heading(g, '最佳團員獎', b, 230); g.save(); g.globalAlpha = .25; label(g, '★', W / 2, 980, 1000 + Math.sin(t * 3) * 30, { color: '#fff' }); g.restore();
    const p = prog(q, 0, .7), j = p < 1 ? 0 : hop(q) * 90; this.shadow(g, W / 2, 1352, 210, j / 90); this.who(g, i, W / 2, 1345 + (1 - out(p)) * 900 - j, i === 3 ? 1.75 : 1.5, { a: Math.sin(q * Math.PI) * .05, sq: .97 + .05 * (j / 90) });
    within(g, W / 2, 470, back(prog(q, .35, .6)), -.03, () => pill(g, m.name, 0, 0, 84, '#fff'));
    within(g, W / 2, 1560, back(prog(q, .8, .6)), .015, () => { card(g, -470, -110, 940, 220, { fill: YEL, r: 60 }); label(g, '🏆', -375, 4, 110); label(g, this.data.awards[m.id], 60, 2, 110, { max: 660 }); });
    this.confetti(g, t, 40);
  }
  _final(g, b, s, t, still = false) {
    const S = this.data.stats, R = this.data.score, shake = still ? 0 : Math.max(0, 1 - Math.abs(b - 4.15) * 2.2) * 22; g.save(); g.translate(Math.sin(b * 90) * shake, Math.cos(b * 77) * shake);
    g.fillStyle = '#262a63'; g.fillRect(-40, -40, W + 80, H + 80); this.cover(g, this.pic('night'), 1.08 + Math.min(b, 20) * .004, 0, -.4); g.fillStyle = 'rgba(27,24,72,.5)'; g.fillRect(-40, -40, W + 80, H + 80); this.fireworks(g, still ? 1.05 : t, still ? 9 : 7, still ? 760 : 860);
    const ribbon = back(prog(b, .1, .8)); within(g, W / 2, 128, ribbon, 0, () => { pill(g, this.data.preview ? '西班牙大冒險・目前戰績' : '西班牙大冒險・旅程結算', 0, 0, 60, RED, '#fff'); });
    const tr = this.pic('trophy'), fall = prog(b, .6, 1.1), by = fall < 1 ? -900 * (1 - out(fall)) : Math.sin(b * 3) * 6; if (tr && fall > 0) { const k = .98; g.drawImage(tr, 292 - tr.width * k / 2, 232 + by, tr.width * k, tr.height * k); }
    const hit = prog(b, 3.7, .45); if (hit > 0) within(g, 745, 500, mix(3.2, 1, out(hit)), .1, () => { g.globalAlpha = Math.min(1, hit * 2); g.beginPath(); g.arc(0, 14, 218, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(0, 0, 214, 0, 7); g.fillStyle = R.color; g.fill(); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(0, 0, 184, 0, 7); g.lineWidth = 7; g.setLineDash([20, 15]); g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]); label(g, R.grade, 0, -14, R.grade.length > 1 ? 200 : 260, { font: EN, color: '#fff', line: 17 }); label(g, '★'.repeat(R.stars), 0, 128, 46, { color: YEL, line: 6 }); g.globalAlpha = 1; });
    within(g, W / 2, 860, back(prog(b, 5, .8)), 0, () => label(g, this.data.title, 0, 0, 100, { color: YEL, line: 14, max: 1000 }));
    within(g, W / 2, 978, back(prog(b, 5.6, .8)), 0, () => label(g, `${R.word}　${num(R.total * out(prog(b, 5.6, 2)))} 分`, 0, 0, 62, { color: '#fff', line: 9, max: 960 }));
    const mini = this.tiles(); mini.forEach(([icon, n, unit], i) => within(g, 205 + (i % 3) * 335, 1108 + Math.floor(i / 3) * 160, back(prog(b, 8 + i * .35, .7)), 0, () => { card(g, -155, -68, 310, 136, { fill: CREAM, r: 38, line: 8, drop: 9 }); label(g, `${icon} ${num(n)}`, 0, -16, 60, { font: EN, max: 280 }); label(g, unit, 0, 40, 32, { color: '#6b6475', max: 280 }); }));
    const B = S.badges.slice(0, 11); if (B.length) within(g, W / 2, 1414, back(prog(b, 10.3, .8)), 0, () => { const w = B.length * 82 + 50; card(g, -w / 2, -48, w, 96, { fill: 'rgba(255,255,255,.94)', r: 48, line: 7, drop: 8 }); B.forEach((x, i) => label(g, x.icon, (i - (B.length - 1) / 2) * 82, 3, 58)); });
    this.team(g, still ? 30.5 : b, 1822, 6.4, { crown: true, k: B.length ? .63 : .76, high: still ? 1 : 34 });
    within(g, W / 2, 1874, back(prog(b, 11.5, .9)), 0, () => label(g, '¡Hasta la próxima!　2026.12.23 – 2027.01.04', 0, 0, 40, { font: EN, color: '#fff', line: 7, max: 1000 }));
    if (!still) this.confetti(g, t, b > 4 ? 50 : 0); const flash = still ? 0 : Math.max(0, 1 - Math.abs(b - 4.1) * 3); if (flash) { g.fillStyle = `rgba(255,255,255,${flash * .8})`; g.fillRect(-40, -40, W + 80, H + 80); }
    g.restore();
  }
}
