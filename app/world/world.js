// "冒險" home screen: a toy-diorama Spain. Each city is an island cut to its real outline,
// sitting at its true position on a map of Spain; the four-person team runs between stops.
import { THREE, Batch, toonGradient, rng } from './kit.js';
import { worldLayout, BLOCKS, CITY_ORDER, doorPoint, souvenirKey, blockAt, portPoint, insideBlock } from './layout.js';
import { CITIES, DECOR, HOME_ISLANDS, ROUTES, MAP_RIVERS, MAP_MOUNTAINS, mapXY, project, projectPath, scaleAt, pointInPolygon, distToPolygonEdge } from './geo.js';
import { SPAIN_BORDER, PROVINCES } from './spain-map.js';
import { C, planeModel, trainModel, busModel, tree } from './models.js';
import { Party, PARTY, HATS, setPartyGradient } from './party.js';
import { buildTrophy } from './trophy.js';
import { DioramaCamera } from './controls.js';
import { sfx, music } from './sfx.js';
import { buildCity, moundAt } from './city-builder.js';
import { Traffic, Boats, Birds, Precipitation, Fireworks, Coins, fetchWeather, weatherLabel, precipKind } from './life.js';
import { QUIZ } from './quiz.js';
import { MemoryStands } from './memories3d.js';
import { detail, DETAIL } from './detail.js';
import { dailyMapPlaces, venueKey } from '../map-data.js';
import { places } from '../map-places.js';
import { keepPhrases } from '../presentation.js';
import { LODGING, lodgingKey } from '../lodging-data.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const LABELS = {
  'granada|Alhambra / Generalife': '夏宮花園', 'granada|Alhambra / Palacios Nazaríes': '納斯里德宮', 'granada|Alhambra / Partal': '帕塔爾花園',
  'granada|Alhambra / Alcazaba': '阿爾卡薩瓦堡壘', 'barcelona|Margherita': 'Margherita 披薩', 'barcelona|El Furacu Restaurant': 'El Furacu',
  'barcelona|Sartoria Panatieri - Pizzeria Barcelona': 'Sartoria 披薩', 'barcelona|Restaurant Galisteo': 'Galisteo 早餐',
  'barcelona|Mercat de la Boqueria': '博蓋利亞市場', 'barcelona|Re-Cuir': 'Re-Cuir 皮件', 'madrid|Consejo Superior de Investigaciones Científicas (CSIC)': '紙房子外景（CSIC）',
  'barcelona|Arenas de Barcelona': '鬥牛場購物中心', 'madrid|Chocolatería San Ginés': '聖吉內斯油條店',
};
const RIDE = { train: '🚄', bus: '🚌', plane: '✈️' };
const PALETTES = {
  day: { sky: ['#62c6ff', '#d6f3ff'], sea: '#45bdf0', hemi: ['#ffffff', '#a9c48a', 1.6], sun: ['#fffaf0', 2.3], light: .38, fog: '#cdeeff' },
  sunset: { sky: ['#ff8f70', '#ffe0a8'], sea: '#4aa3d8', hemi: ['#ffd7c2', '#8a7a6b', 1.4], sun: ['#ffb27a', 2.1], light: .7, fog: '#ffd9b8' },
  night: { sky: ['#141d46', '#3c4f8f'], sea: '#24508e', hemi: ['#8ea2ff', '#2a3044', .95], sun: ['#a9bcff', .9], light: 1, fog: '#34477f' },
};
const ARRIVE_LINES = {
  dining: ['開飯囉！大家點菜！', '聞起來好香～', '先拍食物再開動！'],
  sight: ['到了！大家集合拍照！', '哇～比照片還壯觀！', '旗子舉高，來張團體照！'],
  transport: ['車站到了，票拿好！', '準備出發去下一座城市！'],
  airport: ['機場到了，護照和登機證拿好！', '準備登機，出發囉！'],
  shop: ['來看看伴手禮！', '買買買！清單拿出來！'],
  home: ['回到住宿了，大家辛苦了！', '先洗個澡休息一下～', '明天的行程確認一下再睡！'],
};
const COIN_KEY = 'spain-passport';

export class TravelWorld {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = document.createElement('section');
    this.root.className = 'world';
    this.root.setAttribute('aria-label', '西班牙冒險地圖');
    this.root.innerHTML = `
      <canvas class="world-canvas" aria-hidden="true"></canvas>
      <div class="world-labels" aria-hidden="true"></div>
      <div class="world-bubble" hidden></div>
      <header class="world-top">
        <div class="world-day">
          <button class="wbtn round" data-w="prev" aria-label="前一天">◀</button>
          <button class="world-day-label" data-w="today"><small></small><strong></strong></button>
          <button class="wbtn round" data-w="next" aria-label="後一天">▶</button>
        </div>
        <div class="world-tools">
          <button class="wbtn round" data-action="find" aria-label="搜尋行程、想買的東西與成就">🔍</button>
          <button class="wbtn round" data-mem="album" aria-label="回憶相簿">📖</button>
          <button class="wbtn round" data-w="overview" aria-label="看全地圖">🗺️</button>
          <button class="wbtn round" data-w="menu" aria-label="更多功能" aria-expanded="false">⋯</button>
          <button class="wbtn round find" data-w="party" aria-label="回到隊伍" hidden>⌖</button>
          <div class="world-menu" hidden>
            <button data-fin="open"><i>🏆</i>旅程戰績</button>
            <button data-w="photo"><i>📷</i>拍紀念照</button>
            <button data-w="wardrobe"><i>👒</i>團隊衣櫃</button>
            <button data-w="sound"><i></i><span></span></button>
            <button data-w="music"><i></i><span></span></button>
            <button data-w="night"><i></i><span></span></button>
            <button data-w="reset"><i>🔄</i>重新出發</button>
          </div>
        </div>
      </header>
      <div class="world-status"><span class="ws-coins" data-w="wardrobe" role="button" title="收集的金幣">🪙 0</span><span class="ws-weather" hidden></span></div>
      <section class="world-quest" aria-live="polite"></section>
      <div class="world-ride" hidden></div>
      <section class="world-tour" hidden></section>
      <div class="world-banner" hidden></div>
      <div class="world-stamp" hidden></div>
      <aside class="world-card" hidden aria-live="polite"></aside>
      <div class="world-photo" hidden></div>
      <div class="world-wardrobe" hidden></div>
      <div class="world-reset" hidden></div>
      <div class="world-clear" hidden></div>
      <div class="world-title" hidden></div>
      <div class="world-loading"><div class="world-spinner"></div><p>正在搭建西班牙小鎮…</p></div>`;
    this.$ = s => this.root.querySelector(s);
    this.root.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b && this.root.contains(b)) this.command(b); });
    this.visited = new Set();
    this.questIndex = 0;
    this.token = 0;
    this.nightMode = 'auto';
    try { this.questCollapsed = localStorage.getItem('spain-quest-fold') === '1'; } catch {}
    this.cardKey = null;
    try { this.passport = new Set(JSON.parse(localStorage.getItem(COIN_KEY) || '[]')); } catch { this.passport = new Set(); }
  }

  mount(slot) {
    slot.replaceChildren(this.root);
    if (!this.started) {
      this.started = true;
      requestAnimationFrame(() => setTimeout(() => this.init(), 30));
    } else if (this.ready) { this.resize(); this.start(); this.refresh(); }
  }
  detach() { this.running = false; this.root.remove(); }

  init() {
    const tb = performance.now();
    try { this.build(); console.info(`[world] built in ${Math.round(performance.now() - tb)}ms`); } catch (error) {
      console.error(error);
      this.$('.world-loading').innerHTML = `<p>這台裝置暫時無法顯示 3D 地圖。</p><button class="wbtn" data-action="tab" data-tab="now">改看行程首頁</button>`;
      return;
    }
    this.ready = true;
    this.$('.world-loading').remove();
    this.resize(); this.start(); this.refresh(true);
    this.renderer.render(this.scene, this.camera);
    console.info(`[world] ${this.renderer.info.render.triangles} triangles, ${this.renderer.info.render.calls} draw calls`);
    let shown = false;
    try { shown = sessionStorage.getItem('spain-title') === '1'; } catch {}
    if (!shown) this.showTitle(); else this.controls.flyTo(this.party.position.x, this.party.position.z, 70);
    this.loadWeather();
    if (music.on) music.set(true);
    this.party.setHat(this.wardrobe().hat);
    if (this.pendingTour) { this.pendingTour = false; this.skipTitle(); setTimeout(() => this.startTour(), 600); }
    this.syncFinale();
    if (this.pendingTrophy) { this.pendingTrophy = false; setTimeout(() => this.showTrophy(), 400); }
    if (this.pendingFocus) { const k = this.pendingFocus; this.pendingFocus = null; this.skipTitle(); setTimeout(() => this.goToPlace(k), 400); }
  }

  // ---------------------------------------------------------------- scene
  build() {
    const canvas = this.$('.world-canvas');
    const coarse = matchMedia('(pointer: coarse)').matches;
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
    renderer.setPixelRatio(this.pixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#cdeeff', 200, 900);
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 2400);
    const gradient = this.gradient = toonGradient([120, 200, 255]);
    setPartyGradient(gradient);
    this.mats = {
      toon: detail(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradient }), 'toon'),
      water: detail(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradient }), 'water'),
      light: new THREE.MeshBasicMaterial({ vertexColors: true }),
      glass: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradient, transparent: true, opacity: .6, depthWrite: false }),
    };
    this.hemi = new THREE.HemisphereLight('#ffffff', '#88aa66', 1.6);
    scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff1d6', 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 260 });
    sun.shadow.bias = -.0008; sun.shadow.normalBias = .04;
    scene.add(sun, sun.target);

    const sea = this.sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), detail(new THREE.MeshToonMaterial({ color: '#45bdf0', gradientMap: gradient }), 'sea'));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -2.6; sea.receiveShadow = true;
    scene.add(sea);

    this.layout = worldLayout();
    this.names = this.placeNames();
    this.mounds = this.makeMounds();
    this.heightAt = (x, z) => { let h = 0; for (const m of this.mounds) { const d = Math.hypot(x - m.x, z - m.z); if (d < m.rb) h = Math.max(h, moundAt(m, x, z, d)); } return h; };

    this.nav = {}; this.roads = {}; this.rivers = []; this.bridgeAt = []; this.occluders = []; this.lamps = [];
    this.proxies = [];
    this.foams = [];
    this.buildMainland();
    for (const block of Object.values(BLOCKS)) buildCity(this, block);
    for (const it of this.layout.items) {
      const proxy = new THREE.Mesh(new THREE.CylinderGeometry(it.r * .95, it.r * .95, it.h, 10), new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.set(it.x, it.y + it.h / 2, it.z); proxy.userData.key = it.key;
      scene.add(proxy); this.proxies.push(proxy);
    }
    this.buildLinks();
    this.buildClouds();
    this.buildMarkers();

    this.party = new Party();
    this.party.heightAt = this.heightAt;
    scene.add(this.party.group);
    this.vehicles = {};
    // Each vehicle is a list of cars that follow the route one behind the other.
    for (const [mode, makes] of Object.entries({ train: [trainModel(true), trainModel(false), trainModel(false)], bus: [busModel()], plane: [planeModel('#ffcc33')] })) {
      this.vehicles[mode] = makes.map(make => { const b = new Batch(); make(b); const g = b.build(this.mats); g.visible = false; g.rotation.order = 'YZX'; if (mode === 'plane') g.scale.setScalar(.8); scene.add(g); return g; });
    }
    // ambient life
    this.traffic = new Traffic(scene, this.mats, Object.values(this.roads).flat(), this.heightAt);
    const bcn = BLOCKS.barcelona, coast = bcn.poly.filter(p => p.x > bcn.cx + 8 && p.z > bcn.cz - 6);
    const off = (p, k) => ({ x: p.x + (p.x - bcn.cx) / Math.hypot(p.x - bcn.cx, p.z - bcn.cz) * k, z: p.z + (p.z - bcn.cz) / Math.hypot(p.x - bcn.cx, p.z - bcn.cz) * k });
    const boatRoutes = [];
    if (coast.length > 3) { boatRoutes.push({ kind: 'sail', pts: [...coast.map(p => off(p, 9)), ...coast.slice().reverse().map(p => off(p, 15))], speed: 2.4 }); boatRoutes.push({ kind: 'sail', color: '#ffd23f', pts: [...coast.map(p => off(p, 20)), ...coast.slice().reverse().map(p => off(p, 26))], speed: 3 }); boatRoutes.push({ kind: 'ferry', color: '#ff5a5f', pts: [off(coast[0], 30), { x: bcn.cx + 120, z: bcn.cz + 60 }, off(coast[coast.length - 1], 30)], speed: 5 }); }
    for (const r of this.rivers.filter(r => r.city === 'sevilla' && r.pts.length > 6)) boatRoutes.push({ kind: 'ferry', color: '#2d6fa8', pts: [...r.pts, ...r.pts.slice().reverse()], speed: 1.6, y: .08 });
    this.boats = new Boats(scene, this.mats, boatRoutes);
    this.birds = new Birds(scene, [{ x: bcn.cx + bcn.R * .7, z: bcn.cz + bcn.R * .4, y: 12, r: 14 }, { x: bcn.cx + bcn.R, z: bcn.cz - 10, y: 14, r: 10 }, { x: BLOCKS.sevilla.cx - 10, z: BLOCKS.sevilla.cz, y: 11, r: 9 }]);
    this.precip = new Precipitation(scene);
    this.fireworks = new Fireworks(scene);
    const fw = this.layout.byKey.get('barcelona|MNAC') || this.layout.byKey.get('barcelona|Plaça d’Espanya');
    this.fireworks.home = fw ? { x: fw.x, z: fw.z } : this.fireworks.at;
    this.coins = new Coins(scene, this.coinSpots());
    this.buildEffects();
    this.stands = new MemoryStands(scene, gradient);
    this.trophy = this.placeTrophy(gradient);

    const xs = [-200, 340], zs = [-160, 200];
    this.controls = new DioramaCamera(this.camera, canvas, {
      onTap: (x, y) => this.tap(x, y),
      bounds: { minX: xs[0], maxX: xs[1], minZ: zs[0], maxZ: zs[1] },
    });
    this.controls.maxDist = 640;
    this.controls.flyTo(BLOCKS.madrid.cx, BLOCKS.madrid.cz, 260); this.controls.update(1);
    this.buildLabels();
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock(); this.time = 0;
    new ResizeObserver(() => this.resize()).observe(this.root);
    this.applyPalette();
    this.updateTools();
    this.updateCoins();
    this.updateMemories();
  }

  // The Iberian Peninsula as a flat painted map under the city islands.
  buildMainland() {
    const b = new Batch();
    const R = rng('mainland');
    const covered = (x, z, pad = 2) => Object.values(BLOCKS).some(bl => insideBlock(bl, x, z, -pad));
    for (const ring of SPAIN_BORDER) {
      const s = new THREE.Shape();
      ring.forEach(([lo, la], i) => { const p = mapXY(la, lo); i ? s.lineTo(p.x, -p.z) : s.moveTo(p.x, -p.z); });
      b.extrude(s, .5, '#eadfb4', { rx: -Math.PI / 2, y: -2.55 });
      // shallow turquoise water, then a line of surf, all along the coast
      for (const [w, color, opacity, y] of [[4.2, '#9fe9f2', .38, -2.585], [1, '#ffffff', .55, -2.57]]) {
        const shore = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .001, bevelEnabled: true, bevelSize: w, bevelThickness: .001, bevelSegments: 1 }).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color, gradientMap: this.gradient, transparent: true, opacity, depthWrite: false }));
        shore.position.y = y; shore.renderOrder = w > 2 ? 1 : 2; this.scene.add(shore);
      }
    }
    for (const ring of PROVINCES) for (let i = 0; i + 1 < ring.length; i++) {
      const a = mapXY(ring[i][1], ring[i][0]), c = mapXY(ring[i + 1][1], ring[i + 1][0]);
      const len = Math.hypot(c.x - a.x, c.z - a.z); if (len < .05) continue;
      b.box(.22, .05, len, '#d3c493', { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2, y: -2.05, ry: Math.atan2(c.x - a.x, c.z - a.z) });
    }
    for (const r of MAP_RIVERS) for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = mapXY(...r.pts[i]), c = mapXY(...r.pts[i + 1]), len = Math.hypot(c.x - a.x, c.z - a.z);
      const m = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }; if (covered(m.x, m.z)) continue;
      b.box(1.2, .06, len + .6, '#5ec2f2', { x: m.x, z: m.z, y: -2.04, ry: Math.atan2(c.x - a.x, c.z - a.z) });
    }
    for (const mtn of MAP_MOUNTAINS) for (let i = 0; i < mtn.n; i++) {
      const [sla, slo] = mtn.spread || [.5, .9];
      const p = mapXY(mtn.at[0] + (R() - .5) * sla, mtn.at[1] + (i / Math.max(1, mtn.n - 1) - .5) * slo * 2 + (R() - .5) * .3);
      if (covered(p.x, p.z, 4)) continue;
      const h = mtn.h * (.7 + R() * .5), r = h * .75;
      b.cone(r, h, '#a99a7f', { x: p.x, z: p.z, y: -2.05 }, 7);
      if (mtn.snow) b.cone(r * .46, h * .44, '#ffffff', { x: p.x, z: p.z, y: -2.05 + h * .58 }, 7);
    }
    // olive groves of Andalucía and La Mancha's windmills
    for (let i = 0; i < 260; i++) {
      const la = 37.35 + R() * .9, lo = -5.1 + R() * 2.1, p = mapXY(la, lo);
      if (covered(p.x, p.z, 3)) continue;
      b.sphere(.55, R() > .5 ? '#6f9a4a' : '#7fa858', { x: p.x, z: p.z, y: -1.8, sy: .8 }, 6);
    }
    for (let i = 0; i < 5; i++) {
      const p = mapXY(39.45 + (R() - .5) * .25, -3.61 + i * .12);
      b.group({ x: p.x, z: p.z, y: -2.05, s: 1.4 }, g => { g.cyl(.55, .7, 2.2, '#ffffff', {}, 10); g.cone(.75, .9, '#5a4a6a', { y: 2.2 }, 10); for (let k = 0; k < 4; k++) g.box(.2, 1.9, .05, '#8a6a4a', { y: 2.3, z: .7, rz: k * Math.PI / 2 + .3 }); });
    }
    // land routes: rails and road between islands
    this.landRoutes = {};
    for (const c of this.layout.connectors.filter(c => c.mode !== 'plane')) {
      const pts = ROUTES[c.id].map(([la, lo]) => mapXY(la, lo)).filter(p => !covered(p.x, p.z, 1));
      const from = portPoint(c.a, c.b), to = portPoint(c.b, c.a);
      const out = (p, bl) => { const blk = BLOCKS[bl], dx = p.x - blk.cx, dz = p.z - blk.cz, L = Math.hypot(dx, dz) || 1; return { x: p.x + dx / L * 5, z: p.z + dz / L * 5 }; };
      const path = [out(from, c.a), ...pts, out(to, c.b)];
      this.landRoutes[c.id] = { from, to, path };
      for (let i = 0; i + 1 < path.length; i++) {
        const a = path[i], e = path[i + 1], len = Math.hypot(e.x - a.x, e.z - a.z), ang = Math.atan2(e.x - a.x, e.z - a.z), m = { x: (a.x + e.x) / 2, z: (a.z + e.z) / 2 };
        b.group({ x: m.x, z: m.z, y: -2.05, ry: ang }, g => {
          g.box(2.4, .12, len + .4, c.mode === 'train' ? '#c9b79a' : '#7d7f8c');
          if (c.mode === 'train') { for (let k = -len / 2; k < len / 2; k += 1) g.box(1.8, .06, .25, C.wood, { z: k, y: .12 }); g.box(.1, .1, len + .4, '#5b5f6f', { x: -.5, y: .16 }); g.box(.1, .1, len + .4, '#5b5f6f', { x: .5, y: .16 }); }
          else for (let k = -len / 2; k < len / 2; k += 2.2) g.box(.14, .04, 1, C.yellow, { z: k, y: .14 });
        });
      }
      for (const [p, q] of [[from, path[0]], [to, path[path.length - 1]]]) {
        const len = Math.hypot(q.x - p.x, q.z - p.z), ang = Math.atan2(q.x - p.x, q.z - p.z);
        b.group({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: -1.05, ry: ang, rx: Math.atan2(2, len) }, g => g.box(2.4, .3, len + 1, c.mode === 'train' ? '#c9b79a' : '#7d7f8c'));
      }
    }
    const g = b.build({ ...this.mats, toon: detail(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.gradient }), 'land') });
    g.traverse(o => { o.castShadow = false; });
    this.scene.add(g);
  }

  placeNames() {
    const names = new Map();
    const offer = (key, zh, en, category) => {
      if (!key) return;
      const short = String(zh || '').split(/[・／]/)[0].trim();
      const prior = names.get(key);
      if (!prior || (short && short.length < prior.zh.length)) names.set(key, { zh: short || en, en, category: category || prior?.category || '' });
    };
    for (const day of this.ctx.getTrip()?.days || []) {
      for (const e of day.events) for (const o of e.mealOptions?.length ? e.mealOptions.map(m => ({ ...e, ...m })) : [e]) if (o.venue) offer(venueKey(o.venue), o.venue.nameZh, o.venue.nameEn, o.category);
      for (const s of day.optionalStops || []) if (s.venue) offer(venueKey(s.venue), s.venue.nameZh, s.venue.nameEn, '備選');
    }
    for (const [key, p] of Object.entries(places)) if (p.title && !names.has(key)) names.set(key, { zh: p.title.replace(/（.*?）/, ''), en: '', category: '交通' });
    for (const [key, d] of Object.entries(DECOR)) names.set(key, { zh: d.zh, en: d.en, category: '城市地標', decor: true });
    for (const city of CITY_ORDER) if (LODGING[city]) names.set(lodgingKey(city), { zh: `🏨 ${LODGING[city].name}`, en: `我們的住宿 · ${LODGING[city].nights}`, category: '住宿' });
    for (const city of CITY_ORDER) names.set(souvenirKey(city), { zh: `${BLOCKS[city].name}伴手禮小舖`, en: 'SOUVENIR', category: '願望清單' });
    for (const [key, zh] of Object.entries(LABELS)) if (names.has(key)) names.get(key).zh = zh;
    for (const it of this.layout.items) if (!names.has(it.key)) names.set(it.key, { zh: it.key.split('|')[1], en: '', category: '' });
    return names;
  }

  makeMounds() {
    const list = [];
    const cluster = (city, keys, h, pad = 2) => {
      const its = keys.map(k => this.layout.byKey.get(k)).filter(Boolean);
      if (!its.length) return;
      const x = its.reduce((s, i) => s + i.x, 0) / its.length, z = its.reduce((s, i) => s + i.z, 0) / its.length;
      const rt = Math.max(...its.map(i => Math.hypot(i.x - x, i.z - z) + i.r * .9)) + pad;
      list.push({ city, x, z, h, rt, rb: rt + 4.5, cluster: true, color: city === 'granada' ? '#c7a173' : undefined });
    };
    cluster('granada', ['granada|Alhambra / Alcazaba', 'granada|Alhambra / Palacios Nazaríes', 'granada|Alhambra / Partal', 'granada|Alhambra / Generalife'], 2.4, .5);
    cluster('granada', ['granada|Mirador de San Nicolás'], 1.7, .8);
    cluster('barcelona', ['barcelona|Park Güell'], 1.6, .4);
    for (const city of Object.values(CITIES)) for (const hill of city.hills) {
      const p = project(city.id, ...hill.at), r = hill.r * scaleAt(city.id, ...hill.at, hill.r);
      if (list.some(m => Math.hypot(m.x - p.x, m.z - p.z) < Math.max(m.rt, r * .5))) continue;
      list.push({ city: city.id, x: p.x, z: p.z, h: hill.h, rt: r * .35, rb: Math.max(4, r) });
    }
    // Plots and avenues cut level ground out of a hill, so it never swallows half a building or a road.
    const cuts = city => (city ? city.roads : []).flatMap(road => {
      const pts = projectPath(city.id, road.pts); if (road.loop) pts.push(pts[0]);
      return pts.slice(1).flatMap((q, i) => { const p = pts[i], n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z)); return Array.from({ length: n }, (_, k) => ({ x: p.x + (q.x - p.x) * k / n, z: p.z + (q.z - p.z) * k / n, r: road.w / 2 + .9, blend: 2.4, level: 0 })); });
    });
    for (const m of list) {
      const near = p => Math.hypot(p.x - m.x, p.z - m.z) < m.rb + p.r + p.blend;
      const plots = this.layout.items.filter(i => i.city === m.city && !i.satellite).map(i => ({ x: i.x, z: i.z, r: i.r * 1.05, blend: 1.6, level: Math.hypot(i.x - m.x, i.z - m.z) <= m.rt + .5 ? m.h : 0 }));
      m.pads = [...(m.cluster ? [] : cuts(CITIES[m.city])), ...plots].filter(near);
    }
    // hills whose foot would hang over the coast end in a bank at the shore instead
    for (const m of list) m.poly = distToPolygonEdge(m.x, m.z, BLOCKS[m.city].poly) < m.rb + 1.5 ? BLOCKS[m.city].poly : null;
    return list;
  }

  coinSpots() {
    const spots = [];
    for (const block of Object.values(BLOCKS)) {
      const R = rng('coins-' + block.id), nav = this.nav[block.id], want = HOME_ISLANDS[block.id] ? 3 : block.id === 'barcelona' || block.id === 'madrid' ? 10 : 8;
      let tries = 0;
      while (spots.filter(s => s.city === block.id).length < want && tries++ < 600) {
        const x = block.minX + R() * (block.maxX - block.minX), z = block.minZ + R() * (block.maxZ - block.minZ);
        if (!nav.isFree(x, z) || !insideBlock(block, x, z, 2.5)) continue;
        if (spots.some(s => Math.hypot(s.x - x, s.z - z) < 7)) continue;
        spots.push({ id: `${block.id}-${spots.length}`, city: block.id, x, z, y: this.heightAt(x, z) });
      }
    }
    return spots;
  }

  // The cup for finishing the trip: in the open, near the middle of the island we come home to.
  placeTrophy(gradient) {
    const b = BLOCKS.tpe, nav = this.nav.tpe, near = [...this.layout.byKey.values()].filter(i => i.city === 'tpe'); let best = null;
    for (let x = b.minX; x < b.maxX; x += 1) for (let z = b.minZ; z < b.maxZ; z += 1) {
      if (!nav.isFree(x, z) || !insideBlock(b, x, z, 4)) continue;
      const room = Math.min(7, ...near.map(i => Math.hypot(i.x - x, i.z - z) - (i.rb || 2))), score = room * 2 - Math.hypot(x - b.cx, z - b.cz) * .25;
      if (!best || score > best.score) best = { x, z, score };
    }
    const g = buildTrophy(gradient), at = best || { x: b.cx, z: b.cz }; g.position.set(at.x, this.heightAt(at.x, at.z), at.z); g.visible = false;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(4, 5.4, 4), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 2.7; hit.userData.trophy = true; g.add(hit); g.userData.hit = hit;
    this.scene.add(g); return g;
  }
  // After the chest has been opened (or everything reset): cup, coins, hat and nightly fireworks.
  syncFinale() {
    if (!this.ready) return; const won = !!this.ctx.finale?.claimed, was = this.trophy.visible; this.trophy.visible = won;
    try { for (const id of JSON.parse(localStorage.getItem('spain-coins') || '[]')) this.coins.got.add(id); } catch {}
    this.party.setHat(this.wardrobe().hat); this.updateCoins(); this.applyPalette(); if (won && !was && this.root.isConnected) this.party.celebrate();
  }
  showTrophy() {
    if (!this.ready) { this.pendingTrophy = true; try { sessionStorage.setItem('spain-title', '1'); } catch {} return; }
    this.skipTitle(); this.closeCard(); const t = this.trophy.position, b = BLOCKS.tpe; this.syncFinale(); if (this.date < '2026-12-31' || this.date > '2027-01-01') this.fireworks.at = { x: t.x, z: t.z - 14 }; sfx.play('whoosh'); this.controls.flyTo(t.x, t.z - (this.controls.portrait ? 4 : 1), this.controls.portrait ? 44 : 34, 0);
    setTimeout(() => this.sparkle(t.x, t.y + 3, t.z), 900); this.ctx.toast?.(`🏆 獎盃立在${b.name}了，點它可以再看戰績`);
  }

  buildLinks() {
    const b = new Batch(), dots = [];
    for (const c of this.layout.connectors.filter(c => c.mode === 'plane')) {
      const a = this.layout.byKey.get(c.stations[0]), z = this.layout.byKey.get(c.stations[1]);
      if (!a || !z) continue;
      const pts = this.flightCurve(a, z).getSpacedPoints(Math.round(Math.hypot(a.x - z.x, a.z - z.z) / 3.4));
      dots.push(...pts.slice(2, -2));
    }
    this.flightDots = new THREE.InstancedMesh(new THREE.SphereGeometry(.28, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8 }), Math.max(1, dots.length));
    dots.forEach((p, i) => this.flightDots.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
    this.flightDots.frustumCulled = false; this.scene.add(this.flightDots);
    for (const block of Object.values(BLOCKS)) for (const islet of block.islets) if (islet.bridge) {
      const { a, b: e, w } = islet.bridge, len = Math.hypot(e.x - a.x, e.z - a.z), ang = Math.atan2(e.x - a.x, e.z - a.z);
      b.group({ x: (a.x + e.x) / 2, z: (a.z + e.z) / 2, ry: ang }, g => {
        g.box(w, .4, len, '#c9b79a', { y: -.31 }); g.box(.15, .5, len, C.white, { x: w / 2, y: -.05 }); g.box(.15, .5, len, C.white, { x: -w / 2, y: -.05 });
        for (let k = -len / 2; k <= len / 2; k += 5) g.box(1, 2.4, 1, '#d8c6a6', { z: k, y: -2.6 });
      });
    }
    this.scene.add(b.build(this.mats));
  }

  // Along the runway, up over the rooftops, across the sea and down onto the other runway.
  flightCurve(a, z) {
    const V = (x, y, zz) => new THREE.Vector3(x, y, zz);
    const end = (it, other) => { // runway direction that points towards the other airport
      const c = Math.cos(it.ry || 0), s = Math.sin(it.ry || 0), cx = it.x + s * 3.6, cz = it.z + c * 3.6;
      const k = (other.x - cx) * c - (other.z - cz) * s >= 0 ? 1 : -1, dx = c * k, dz = -s * k;
      return { at: (d, y) => V(cx + dx * d, y, cz + dz * d) };
    };
    const A = end(a, z), Z = end(z, a), d = Math.hypot(z.x - a.x, z.z - a.z), peak = 16 + d * .1;
    const up = A.at(20, 12), down = Z.at(20, 12), mix = k => V(up.x + (down.x - up.x) * k, peak * (.75 + Math.sin(k * Math.PI) * .25), up.z + (down.z - up.z) * k);
    return new THREE.CatmullRomCurve3([A.at(-4.5, .12), A.at(0, .12), A.at(4.5, .5), A.at(11, 5.5), up, mix(.3), mix(.7), down, Z.at(11, 5.5), Z.at(4.5, .5), Z.at(0, .12), Z.at(-4.5, .12)], false, 'centripetal');
  }

  buildClouds() {
    const b = new Batch(), R = rng(42);
    for (let i = 0, made = 0; i < 200 && made < 22; i++) {
      const x = -220 + R() * 580, z = -180 + R() * 400, y = 34 + R() * 10;
      if (Object.values(BLOCKS).some(bl => Math.abs(x - bl.cx) < bl.R + 18 && Math.abs(z - bl.cz) < bl.R + 18)) continue;
      made++;
      for (let k = 0; k < 5; k++) b.sphere(2.6 + R() * 2.4, '#ffffff', { x: x + (k - 2) * 2.8, y: y + (k % 2) * 1.2, z: z + (R() - .5) * 2.6, sy: .62 }, 10);
    }
    this.clouds = b.build({ ...this.mats, toon: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.gradient, transparent: true, opacity: .92 }) });
    this.clouds.traverse(o => { o.castShadow = false; if (o.material) this.cloudMat = o.material; });
    this.scene.add(this.clouds);
  }

  buildMarkers() {
    const gold = new THREE.MeshToonMaterial({ color: '#ffcc1f', gradientMap: this.gradient, emissive: '#6b4d00' });
    const m = this.marker = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.7, 4), gold); cone.rotation.x = Math.PI; cone.position.y = .85;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.75, 14, 10), gold); cap.position.y = 2.6;
    const outline = new THREE.MeshBasicMaterial({ color: '#4a3200', side: THREE.BackSide });
    for (const part of [cone, cap]) { const o = new THREE.Mesh(part.geometry, outline); o.scale.setScalar(1.12); part.add(o); m.add(part); }
    const ring = this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, .14, 6, 28), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .9 }));
    ring.rotation.x = Math.PI / 2;
    this.scene.add(m, ring);
    this.routeDots = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff7c2' }), 900);
    this.routeDots.count = 0; this.routeDots.frustumCulled = false;
    this.scene.add(this.routeDots);
    this.flags = new THREE.Group(); this.scene.add(this.flags);
  }

  buildLabels() {
    const host = this.$('.world-labels');
    this.labels = [];
    for (const it of this.layout.items) {
      const n = this.names.get(it.key);
      const el = document.createElement('div');
      const kind = it.hotel ? 'hotel' : it.decor ? 'decor' : it.souvenir ? 'souvenir' : it.transport ? 'shop' : (it.r >= 3.6 ? 'landmark' : 'shop');
      el.className = `wl ${kind}`;
      const book = this.ctx.bookingFor?.(it.key);
      const tag = book ? { booked: '✓已訂', todo: '未訂', unconfirmed: '待確認', walkin: '排隊' }[book.kind] : '';
      el.innerHTML = `<span class="wl-num"></span><b>${esc(it.hotel ? '🏨 我們的住宿' : n?.zh || it.key)}</b>${tag ? `<i class="wl-book ${book.kind}">${tag}</i>` : ''}<i class="wl-star">★</i>`;
      el.dataset.key = it.key;
      el.addEventListener('click', e => { e.stopPropagation(); sfx.play('select'); this.goToPlace(it.key); });
      host.append(el);
      this.labels.push({ el, it, kind, pos: new THREE.Vector3(it.x, (it.y || 0) + (it.h || 6) + .8, it.z), num: el.firstChild });
    }
    for (const id of [...CITY_ORDER, 'tpe', 'sha']) {
      const blk = BLOCKS[id], el = document.createElement('div');
      el.className = 'wl city'; el.style.setProperty('--c', blk.accent);
      el.innerHTML = `<b>${blk.name}</b><small>${blk.en}</small><em></em>`;
      el.addEventListener('click', e => { e.stopPropagation(); this.flyCity(id); });
      host.append(el);
      this.labels.push({ el, city: id, pos: new THREE.Vector3(blk.cx, 18, blk.cz) });
    }
    this.tags = PARTY.map((m, i) => { const el = document.createElement('div'); el.className = 'wtag'; el.textContent = m.name; el.style.setProperty('--c', m.shirt); host.append(el); return { el, member: this.party.members[i] }; });
  }

  // ---------------------------------------------------------------- loop
  start() {
    if (this.running) return;
    this.running = true; this.clock.getDelta(); this.applyPalette();
    this.perf = { frames: 0, time: 0, checked: false };
    const frame = () => {
      if (!this.running) return;
      requestAnimationFrame(frame);
      if (document.hidden || this.paused) { this.clock.getDelta(); return; }
      const raw = this.clock.getDelta(), dt = Math.min(.05, raw);
      this.time += dt;
      this.tick(dt, this.time);
      this.adapt(raw);
    };
    requestAnimationFrame(frame);
  }
  // Drop resolution on slow phones so the world stays smooth.
  adapt(raw) {
    const p = this.perf; if (p.checked) return;
    p.frames++; p.time += raw;
    if (p.time > 3) {
      const fps = p.frames / p.time;
      p.frames = 0; p.time = 0; p.round = (p.round || 0) + 1;
      if (p.round === 1) return; // the first seconds are still busy building and uploading the town
      // iPhones in Low Power Mode cap every page at 30 fps: that is not a slow phone, keep it sharp.
      if (fps < 24 && this.pixelRatio > 1.25) { this.pixelRatio = Math.max(1.25, this.pixelRatio - .25); this.renderer.setPixelRatio(this.pixelRatio); this.resize(); console.info(`[world] ${fps.toFixed(0)} fps, pixel ratio ${this.pixelRatio}`); }
      else p.checked = true;
    }
  }
  resize() {
    if (!this.renderer) return;
    const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight;
    const same = this.size && this.size[0] === w && this.size[1] === h && this.size[2] === this.pixelRatio; if (same) return;
    this.size = [w, h, this.pixelRatio];
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.controls.portrait = w < h; this.controls.baseFov = w < h ? 38 : 30;
    this.camera.fov = this.controls.baseFov;
    this.camera.updateProjectionMatrix();
    this.hud = null;
    // Resizing wipes the canvas: draw again at once, or the whole world blinks for a frame.
    if (this.ready) { this.aim(1); this.renderer.render(this.scene, this.camera); }
  }
  // Keeps the team in the middle of what you can see: between the top bar and whichever panel is open.
  aim(k) {
    const w = this.root.clientWidth, h = this.root.clientHeight; if (!w || !h) return;
    let x = 0, y = 0;
    if (!this.root.classList.contains('photo-mode')) {
      const card = this.cardKey && this.$('.world-card'), flat = w > h && h <= 520; // a phone on its side: panels stand left and right
      if (w >= 900 || flat) { x = card ? card.offsetWidth / 2 + 5 : flat ? -(this.hudBoxes(w), this.hud.side) / 2 : 0; if (flat) y = 28; }
      else { const low = card ? card.offsetTop : (this.hudBoxes(w), this.hud.panel) || h; y = Math.max(0, h / 2 - (76 + low) / 2); }
    }
    const s = this.shift ||= { x: 0, y: 0 }; s.x += (x - s.x) * k; s.y += (y - s.y) * k;
    if (Math.abs(s.x) < .5 && Math.abs(s.y) < .5) { if (this.camera.view?.enabled) this.camera.clearViewOffset(); return; }
    this.camera.setViewOffset(w, h, s.x, s.y, w, h);
  }
  tick(dt, t) {
    this.party.update(dt, t);
    if (this.riding) this.riding(dt);
    this.controls.update(dt);
    this.aim(1 - Math.exp(-dt * 6));
    const tg = this.controls.target, dist = this.controls.dist;
    this.sun.position.set(tg.x + 30, 60, tg.z + 22); this.sun.target.position.set(tg.x, 0, tg.z);
    const s = Math.min(95, Math.max(40, dist * .75));
    const sc = this.sun.shadow.camera; if (sc.right !== s) { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.updateProjectionMatrix(); }
    this.scene.fog.near = dist * 1.5; this.scene.fog.far = dist * 4.2;
    this.clouds.position.x = Math.sin(t * .02) * 40;
    // Clouds and flight paths belong to the high view; up close they would hang in front of the lens.
    const high = Math.min(1, Math.max(0, (dist - 95) / 60));
    this.clouds.visible = high > 0; if (this.cloudMat) this.cloudMat.opacity = .92 * high;
    this.flightDots.visible = dist > 130 || !!this.riding;
    if (!(t - this.xrayT < .25)) { this.xrayT = t; const p = this.party.position; this.party.setXray(dist < 140 && this.viewBlocked(p.x, p.z, this.controls.yaw) > 0); }
    this.foams.forEach((f, i) => { f.material.opacity = .3 + Math.sin(t * 1.4 + i) * .1; });
    if (this.markerItem) {
      const it = this.markerItem;
      this.marker.visible = true;
      this.marker.position.set(it.x, it.y + it.h + 1.4 + Math.abs(Math.sin(t * 3)) * .9, it.z);
      this.marker.rotation.y = t * 2;
      const d = doorPoint(it);
      this.ring.visible = true; this.ring.position.set(d.x, this.heightAt(d.x, d.z) + .1, d.z);
      const k = 1 + (t * 1.5 % 1) * .6; this.ring.scale.set(k, k, k); this.ring.material.opacity = 1 - (t * 1.5 % 1);
    } else { this.marker.visible = false; this.ring.visible = false; }
    if (this.routeDots.count) {
      const m = new THREE.Matrix4();
      for (let i = 0; i < this.routeDots.count; i++) {
        const p = this.dotPos[i], k = .55 + Math.max(0, Math.sin(t * 5 - i * .45)) * .6;
        m.makeScale(k, k * .6, k).setPosition(p.x, p.y, p.z); this.routeDots.setMatrixAt(i, m);
      }
      this.routeDots.instanceMatrix.needsUpdate = true;
    }
    const near = dist < 260;
    this.traffic.cars.visible = this.traffic.peds.visible = near;
    if (near) this.traffic.update(dt, t);
    this.boats.update(dt, t);
    this.birds.update(dt, t);
    this.precip.update(dt, t, tg);
    this.fireworks.update(dt);
    this.coins.update(dt, t, this.party.group.visible ? this.party.position : null, c => this.collectCoin(c));
    this.updateEffects(dt, t);
    this.stands.update(dt, t, this.controls.yaw, this.party.group.visible ? this.party.position : null);
    this.watchRegion();
    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }
  // Where the panels are: a label that would only peek out from behind one stays hidden.
  hudBoxes(w) {
    const now = performance.now(); if (this.hud && this.hud.w === w && now < this.hud.until) return this.hud.list;
    const base = this.root.getBoundingClientRect();
    const list = ['.world-day', '.ws-coins', '.world-tools', '.world-quest', '.world-tour', '.world-card'].map(s => this.$(s).getBoundingClientRect()).filter(r => r.width).map(r => ({ l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top }));
    const low = ['.world-quest', '.world-tour'].map(s => this.$(s).getBoundingClientRect()).find(r => r.width);
    const bar = this.$('.world-day').getBoundingClientRect(), tools = this.$('.world-tools').getBoundingClientRect();
    this.hud = { w, list, panel: low ? low.top - base.top : 0, side: low && this.$('.world-title').hidden ? low.right - base.left : 0, top: (bar.width ? bar.top : tools.top) - base.top, bars: ['.world-day', '.ws-coins'].map(s => this.$(s).getBoundingClientRect()).map(r => ({ r: r.right - base.left, b: r.bottom - base.top })), tools: { l: tools.left - base.left, t: tools.top - base.top, b: tools.bottom - base.top }, until: now + 600 }; return list;
  }
  updateLabels() {
    const w = this.root.clientWidth, h = this.root.clientHeight, dist = this.controls.dist, v = new THREE.Vector3();
    const showLandmarks = dist < 110, showShops = dist < 48, showDecor = dist < 80, showCities = dist > 170;
    if (this.far !== showCities) { this.far = showCities; this.root.classList.toggle('far', showCities); this.hud = null; } // the country view needs the room: fold today's panel
    const placed = [], fresh = [], hud = this.hudBoxes(w);
    const cities = showCities ? this.labels.filter(L => L.city) : [];
    for (const L of cities) { v.copy(L.pos).project(this.camera); L.px = (v.x + 1) / 2 * w; L.py = (1 - v.y) / 2 * h; }
    const away = L => HOME_ISLANDS[L.city] && !L.today; // Taiwan and Shanghai give way unless we are there that day
    cities.sort((a, b) => away(a) - away(b) || a.py - b.py);
    for (const L of showCities ? [...cities, ...this.labels.filter(L => !L.city)] : this.labelOrder || this.labels) {
      let show, px = 0, py = 0;
      if (L.city) show = showCities;
      else if (showCities) show = false;
      else show = L.route || (L.kind === 'hotel' ? dist < 140 : L.kind === 'souvenir' ? dist < 75 : L.kind === 'decor' ? showDecor : L.kind === 'landmark' ? showLandmarks : showShops) || (L.star && dist < 75) || (L.mem && dist < 120);
      if (show) {
        v.copy(L.pos).project(this.camera);
        if (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.15) show = false;
        else { px = (v.x + 1) / 2 * w; py = (1 - v.y) / 2 * h; }
      }
      // Labels never pile up: today's stops may move up a line or two, the others wait until there is room.
      if (show && L.city) {
        // A city sign stands right above its own island, or right below it when the space above is taken.
        const half = (L.width || 110) / 2 + 2, tall = (L.tall || 56) + 6, island = BLOCKS[L.city].R * h / dist * 1.1;
        px = Math.min(w - half - 4, Math.max(half + 4, px)); // a sign near the edge moves in rather than being cut
        const tools = this.hud.tools; if (px + half > tools.l - 4 && py - tall < tools.b && py > tools.t) px = tools.l - half - 4;
        const box = dy => ({ dy, l: px - half, r: px + half, t: py + dy - tall, b: py + dy }), hits = (a, o) => a.l < o.r && a.r > o.l && a.t < o.b && a.b > o.t;
        const clash = (s, m = 0) => placed.some(o => hits({ l: s.l - m, r: s.r + m, t: s.t - m, b: s.b + m }, o)) || hud.some(o => hits(s, o)) || cities.some(o => o !== L && !away(o) && s.l - m < o.px + 8 && s.r + m > o.px - 8 && s.t - m < o.py + 14 && s.b + m > o.py - 2);
        const above = box(0), below = box(tall + island);
        if (away(L)) show = !clash(above) && !hud.some(o => hits(above, o));
        else L.below = clash(above, L.below ? 8 : 0) && !clash(below); // a little slack, so a sign does not flip back and forth
        const spot = L.below ? below : above;
        if (show) { py += spot.dy; placed.push(spot); }
      }
      if (show && !L.city) {
        const half = (L.width || 60 + (L.el.textContent.length * 10)) / 2, slack = L.shown ? 5 : -3, x0 = px;
        // Near the edge the sign slides in to stay readable while its pointer keeps showing the place.
        px = Math.min(w - half - 6, Math.max(half + 6, px));
        const T = this.hud.tools; if (L.route && px + half > T.l - 4 && py - 30 < T.b && py > T.t) px = T.l - half - 4;
        const tip = Math.round(Math.max(18 - half, Math.min(half - 18, x0 - px))); if (L.tip !== tip) { L.tip = tip; L.el.style.setProperty('--tip', tip + 'px'); }
        const under = py - 27 < this.hud.top || L.rank !== 0 && (x0 < -6 || x0 > w + 6 || hud.some(o => px + half > o.l && px - half < o.r && py > o.t && py - 27 < o.b));
        const free = lift => !under && !placed.some(o => Math.abs(o.x - px) < o.half + half - slack && Math.abs(o.y - (py - lift)) < 27 - slack);
        const lifts = L.route ? [L.lift || 0, 0, 27, 54, 81] : [0], lift = lifts.find(free);
        if (lift === undefined) show = !under && L.rank === 0; // no room: the numbered buttons below still lead there
        else { L.lift = lift; py -= lift; }
        if (show) placed.push({ x: px, y: py, half });
      }
      if (show) {
        L.y = L.shown ? L.y + (py - L.y) * .35 : py; if (Math.abs(L.y - py) > 90) L.y = py;
        L.el.style.transform = `translate3d(${px.toFixed(1)}px,${L.y.toFixed(1)}px,0) translate(-50%,-100%)`;
      }
      if (L.shown !== show) { L.el.classList.toggle('on', !!show); L.shown = show; }
      if (show && !L.width) fresh.push(L);
    }
    for (const L of fresh) { L.width = L.el.offsetWidth; L.tall = L.el.offsetHeight; }
    const finder = this.$('.find'); v.copy(this.party.position).project(this.camera);
    const lost = !this.riding && !this.tour && (dist > 170 || v.z > 1 || Math.abs(v.x) > .95 || Math.abs(v.y) > .95);
    if (finder.hidden === lost) finder.hidden = !lost;
    const tagsOn = dist < 46 && this.party.group.visible;
    for (const T of this.tags) {
      let show = tagsOn;
      if (show) { const p = T.member.root.position; v.set(p.x, p.y + 2.5 * T.member.def.scale, p.z).project(this.camera); if (v.z > 1) show = false; else T.el.style.transform = `translate3d(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px,0) translate(-50%,-100%)`; }
      if (T.shown !== show) { T.el.classList.toggle('on', show); T.shown = show; }
    }
    if (this.bubble) {
      const p = this.bubble.member.root.position;
      v.set(p.x, p.y + 3.2, p.z).project(this.camera);
      const el = this.$('.world-bubble');
      // what somebody says always stays in the open part of the screen, clear of the bars and the card
      const half = el.offsetWidth / 2, tall = el.offsetHeight + 12, card = this.$('.world-card'), H = this.hud, flat = w > h && h <= 520, x0 = (v.x + 1) / 2 * w;
      const left = flat ? H.side : 0, right = flat && !card.hidden ? card.offsetLeft : H.tools.l;
      const px = Math.max(left + half + 6, Math.min(right - half - 6, x0)), py = Math.max(Math.max(H.top, ...H.bars.filter(r => px - half < r.r).map(r => r.b)) + tall + 4, (1 - v.y) / 2 * h);
      el.style.setProperty('--tip', `${Math.round(Math.max(20 - half, Math.min(half - 20, x0 - px)))}px`);
      el.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) translate(-50%,-100%)`;
      if (performance.now() > this.bubble.until) { el.hidden = true; this.bubble = null; }
    }
  }

  // Zelda-style region name card when the camera arrives over another city.
  watchRegion() {
    if (this.riding) return; // no welcome signs for cities we only fly over
    if (this.controls.dist > 140) { this.region = null; return; }
    const tg = this.controls.target, blk = blockAt(tg.x, tg.z, -6);
    if (!blk || blk.id === this.region) return;
    this.region = blk.id;
    this.updateWeatherChip();
    if (!this.introDone) { this.introDone = true; return; }
    const el = this.$('.world-banner');
    const day = this.ctx.getTrip().days.filter(d => d.city.includes(blk.name.slice(0, 2)));
    el.innerHTML = `<small>¡Bienvenidos a!</small><b>${esc(blk.name)}</b><span>${esc(blk.en)}${day.length ? ` · ${day.length} 天` : ''}</span>`;
    el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this.bannerTimer); this.bannerTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }
  passportStamp(cityId) {
    if (!BLOCKS[cityId]) return;
    this.passport.add(cityId);
    try { localStorage.setItem(COIN_KEY, JSON.stringify([...this.passport])); } catch {}
    const blk = BLOCKS[cityId], el = this.$('.world-stamp');
    el.innerHTML = `<div style="--c:${blk.accent}"><small>PASSPORT · 入境章</small><b>${esc(blk.en)}</b><span>${esc(blk.name)}</span><em>${new Date().toLocaleDateString('zh-TW')}</em></div>`;
    el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    sfx.play('stamp'); navigator.vibrate?.(30);
    clearTimeout(this.stampTimer); this.stampUntil = performance.now() + 2400;
    this.stampTimer = setTimeout(() => { el.hidden = true; }, 2400);
  }
  collectCoin() {
    sfx.play('coin'); navigator.vibrate?.(12);
    this.updateCoins();
    if (this.coins.mapCount === this.coins.total) this.ctx.toast?.('🏆 全部金幣收集完成！你們是真正的探險家！');
  }
  updateCoins() { this.$('.ws-coins').textContent = `🪙 ${this.balance()}`; this.$('.ws-coins').title = `地圖金幣 ${this.coins.mapCount}/${this.coins.total}，問答也能賺金幣`; }
  async loadWeather() {
    this.weather = await fetchWeather({ madrid: CITIES.madrid.center, sevilla: CITIES.sevilla.center, granada: CITIES.granada.center, barcelona: CITIES.barcelona.center });
    this.updateWeatherChip();
  }
  updateWeatherChip() {
    const el = this.$('.ws-weather'), w = this.weather?.[this.region];
    if (!w) { el.hidden = true; this.precip.set(null); return; }
    const [icon, text] = weatherLabel(w.code);
    el.textContent = `${icon} ${w.temp}° ${BLOCKS[this.region].name}現在${text}`; el.hidden = false;
    this.precip.set(precipKind(w.code));
  }

  refresh(first = false) {
    if (!this.ready) return;
    const trip = this.ctx.getTrip(), date = this.ctx.getDate();
    if (!trip) return;
    const changed = date !== this.date;
    this.date = date;
    const day = trip.days.find(d => d.date === date) || trip.days[0];
    this.day = day;
    this.stops = dailyMapPlaces(day).filter(s => this.layout.byKey.has(s.key));
    if (changed) {
      this.visited = new Set();
      this.questIndex = this.initialQuestIndex();
      this.placeForDay(first);
    }
    this.markRoute();
    this.updateHud();
    const version = trip.version;
    if (this.cardKey && version !== this.tripVersion) this.refreshCard();
    this.tripVersion = version;
  }
  // Re-draw the open card (e.g. a wish was stamped) without losing the reading position.
  refreshCard() {
    if (!this.ready) return;
    this.markRoute();
    if (!this.cardKey) return;
    const card = this.$('.world-card'), top = card.scrollTop;
    this.openCard(this.cardKey, false);
    card.scrollTop = top;
  }
  initialQuestIndex() {
    if (this.fromStart) { this.fromStart = false; return 0; }
    const now = this.ctx.now(), today = this.ctx.today();
    if (today !== this.date) return 0;
    const ev = id => this.day.events.find(e => e.id === id);
    const i = this.stops.findIndex(s => !s.optional && ev(s.sourceEventId) && Date.parse(ev(s.sourceEventId).end) > now.getTime());
    return i < 0 ? Math.max(0, this.stops.length - 1) : i;
  }
  placeForDay(first) {
    const stop = this.stops[Math.max(0, this.questIndex - 1)] || this.stops[0];
    this.startAt(stop && this.layout.byKey.get(stop.key), first);
  }
  // Puts the team at a place straight away and ends whatever walk, ride, stamp or card was still going on.
  startAt(item, first = false) {
    if (!item) {
      const city = /巴塞/.test(this.day.city) ? 'barcelona' : /格拉/.test(this.day.city) ? 'granada' : /塞維/.test(this.day.city) ? 'sevilla' : /馬德/.test(this.day.city) ? 'madrid' : /^上海/.test(this.day.city) ? 'sha' : 'tpe';
      item = { x: BLOCKS[city].cx, z: BLOCKS[city].cz + 4, r: 0, city };
    }
    this.token++; this.party.onArrive = null; this.stampUntil = 0; this.clearPending = false; this.$('.world-stamp').hidden = this.$('.world-clear').hidden = true; this.closeCard();
    this.riding = null; this.skipRide = null; Object.values(this.vehicles).flat().forEach(v => { v.visible = false; }); this.party.group.visible = true;
    this.$('.world-ride').hidden = true;
    const d = item.r ? doorPoint(item) : item;
    this.party.place(d.x, d.z, Math.PI);
    this.partyCity = item.city; this.applyPalette();
    this.controls.flyTo(d.x, d.z, first ? null : (this.controls.portrait ? 72 : 80), this.clearYaw(d.x, d.z));
    if (!first) { this.party.celebrate(); sfx.play('jump'); }
  }
  // "再去一次": play the whole way again from the stop before, flight, train and stamp included.
  replay(i) {
    const s = this.stops[i], days = this.ctx.getTrip().days, d = days.findIndex(x => x.date === this.day.date);
    const usable = list => list.filter(x => !x.optional && x.key !== s.key && this.layout.byKey.has(x.key)).pop();
    const from = usable(this.stops.slice(0, i)) || (d > 0 ? usable(dailyMapPlaces(days[d - 1])) : null);
    if (!from) return this.goToPlace(s.key);
    this.startAt(this.layout.byKey.get(from.key));
    const my = this.token;
    setTimeout(() => { if (my === this.token) this.goToPlace(s.key); }, 900);
  }
  // ---- the last stop of the day: three stars, today's numbers and a look at tomorrow ----
  dayClear() {
    this.clearPending = false;
    const days = this.ctx.getTrip().days, i = days.findIndex(d => d.date === this.day.date), next = days[i + 1], el = this.$('.world-clear');
    const main = this.stops.filter(s => !s.optional), walked = main.filter(s => this.visited.has(s.key)).length;
    const kept = this.ctx.memories?.store.all().filter(m => m.date === this.day.date || main.some(s => s.key === m.key)).length || 0;
    const c = this.challenge(), wishes = c ? c.list.filter(x => this.ctx.wishDone(x.id)).length : 0;
    const goals = [[walked === main.length, '🏁', '走過每一站', `${walked}/${main.length}`], [kept > 0, '📸', '留下今天的回憶', kept ? `${kept} 則` : '還沒有'], ...(c ? [[wishes === c.list.length, '🌟', '完成今日挑戰', `${wishes}/${c.list.length}`]] : [])];
    const stars = goals.filter(g => g[0]).length, prize = [0, 1, 2].map(k => `day-${this.day.date}-${k}`), first = stars > 0 && !this.coins.got.has(prize[0]);
    if (first) { prize.forEach(k => this.coins.got.add(k)); try { localStorage.setItem('spain-coins', JSON.stringify([...this.coins.got])); } catch {} this.updateCoins(); }
    const day = d => `${+d.slice(5, 7)}/${+d.slice(8)}（${WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]}）`, up = next && dailyMapPlaces(next).find(s => !s.optional && !this.layout.byKey.get(s.key)?.hotel);
    el.innerHTML = `<div class="ww-inner"><header><div><small>DAY ${i + 1} · ${day(this.day.date)}</small><h2>${walked === main.length ? '今天全部走完！' : '抵達今天最後一站！'}</h2></div><button class="wbtn round" data-w="clear-close" aria-label="關閉">✕</button></header>
      <div class="wd-stars" aria-label="${stars} 顆星，共 ${goals.length} 顆">${goals.map((g, k) => `<i class="${k < stars ? 'on' : ''}" style="--d:${.25 + k * .22}s">★</i>`).join('')}</div>
      <ul class="wd-goals">${goals.map(([ok, icon, text, n]) => `<li class="${ok ? 'on' : ''}"><span>${icon}</span><b>${text}</b><em>${ok ? '✓ ' : ''}${n}</em></li>`).join('')}</ul>
      ${first ? '<p class="wd-prize">🪙 +3 枚金幣</p>' : ''}
      ${next ? `<p class="wd-next"><small>明天 DAY ${i + 2} · ${day(next.date)}</small><b>${esc(next.city)}</b>${up ? `<span>第一站 ${esc(up.time)}　${esc(this.names.get(up.key)?.zh || up.title)}</span>` : ''}</p>` : '<p class="wd-next"><small>THE END</small><b>13 天的冒險，全部完成</b><span>謝謝 holyman、勳、ㄓㄒ、33！</span></p>'}
      <div class="wd-actions">${next ? '<button class="wbtn go" data-w="clear-next">看明天 ▶</button>' : '<button class="wbtn go" data-fin="open">🏆 旅程結算</button><button class="wbtn" data-w="clear-tour">🎞️ 回憶之旅</button>'}<button class="wbtn" data-w="clear-memory">${!next ? '📖 相簿' : kept ? '📖 打開回憶相簿' : '📸 放一張照片'}</button></div>
      ${Array.from({ length: 22 }, (_, k) => `<u style="--x:${(k * 37) % 100}%;--c:${['#ff6b6b', '#ffd23f', '#3fc5ff', '#6be675', '#ff9de2', '#9d70e0'][k % 6]};--d:${(k * 53 % 90) / 100}s;--r:${k * 71 % 360}deg"></u>`).join('')}</div>`;
    keepPhrases(el, 'h2,.wd-next b,.wd-next span');
    el.hidden = false; this.party.celebrate(); sfx.play('levelup'); navigator.vibrate?.([20, 60, 20]);
    const p = this.party.position; this.sparkle(p.x, p.y, p.z);
  }
  openReset() {
    const el = this.$('.world-reset');
    el.innerHTML = `<div class="ww-inner"><header><div><small>RESTART</small><h2>🔄 重新出發</h2></div><button class="wbtn round" data-w="reset-close" aria-label="關閉">✕</button></header>
      <button class="wbtn go wr-opt" data-w="reset-day"><b>🎬 今天重來</b><small>回到今天第 1 站，任務打勾清空；金幣和帽子保留</small></button>
      <button class="wbtn wr-opt danger" data-w="reset-all"><b>🧹 全部重置</b><small>回到 DAY 1 開始畫面；金幣、帽子、問答、入境章、結算獎勵全部清空，無法復原</small></button>
      <p class="caption">只影響這支手機的冒險遊戲；行程、票券、願望清單、分帳和回憶相簿都不會動。</p></div>`;
    el.hidden = false;
  }
  restart(all) {
    this.$('.world-reset').hidden = true;
    if (all) {
      for (const k of [COIN_KEY, 'spain-coins', 'spain-quiz', 'spain-wardrobe']) try { localStorage.removeItem(k); } catch {}
      this.ctx.finale?.reset(); this.passport.clear(); this.coins.reset(); this.party.setHat(''); this.updateCoins(); this.syncFinale();
      try { sessionStorage.removeItem('spain-title'); } catch {}
    }
    const first = this.ctx.getTrip().days[0].date;
    this.fromStart = true;
    if (all && this.date !== first) this.ctx.setDate(first); // refresh() then starts that day from its first stop
    if (this.fromStart) { this.visited = new Set(); this.questIndex = this.initialQuestIndex(); this.placeForDay(false); this.markRoute(); this.updateHud(); }
    if (all) this.showTitle(); else this.ctx.toast?.('🎬 回到今天第 1 站，可以重新出發了！');
  }
  // How much stands between the camera and somebody at (x, z), 0 = clear view.
  viewBlocked(x, z, yaw) {
    const y0 = this.heightAt(x, z) + .8; let hit = 0;
    for (const o of this.occluders) {
      const dx = o.x - x, dz = o.z - z, along = dx * Math.sin(yaw) + dz * Math.cos(yaw), side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
      if (along <= 0 || along > 24 || side > o.r + .8) continue;
      const near = Math.max(0, along - o.r), over = o.h - (y0 + near * .62); // .62 = slope of the view line
      if (over > 0) hit += Math.min(3, over);
    }
    return hit;
  }
  // The smallest turn of the camera that keeps buildings from standing between it and the team.
  clearYaw(x, z) {
    let best = 0, least = Infinity;
    for (const yaw of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4]) {
      const cost = this.viewBlocked(x, z, yaw) + Math.abs(yaw) * .6;
      if (cost < least - .01) { least = cost; best = yaw; }
    }
    return best;
  }
  markRoute() {
    const routeKeys = new Map(this.stops.map(s => [s.key, s]));
    for (const L of this.labels) {
      if (L.city) continue;
      const s = routeKeys.get(L.it.key);
      L.route = !!s;
      L.el.classList.toggle('route', !!s); L.el.classList.toggle('optional', !!s?.optional);
      L.num.textContent = s ? s.label : '';
      const target = this.stops[this.questIndex]?.key === L.it.key;
      L.el.classList.toggle('target', target);
      L.el.classList.toggle('visited', !!s && this.visited.has(L.it.key));
      const stars = this.ctx.wishCount?.(L.it.key) || 0;
      L.star = stars > 0; L.el.classList.toggle('star', stars > 0);
      L.width = 0; L.rank = target ? 0 : s && !s.optional ? 1 : L.mem ? 2 : L.kind === 'hotel' ? 3 : s ? 4 : L.star ? 5 : L.kind === 'landmark' ? 6 : L.kind === 'decor' ? 7 : 8;
    }
    this.labelOrder = [...this.labels].sort((a, b) => (a.city ? -1 : a.rank) - (b.city ? -1 : b.rank));
    if (this.starMesh) {
      this.starPos = this.labels.filter(L => !L.city && L.star && !L.it.souvenir).slice(0, 160).map(L => ({ x: L.it.x, y: (L.it.y || 0) + (L.it.h || 6) + 2.6, z: L.it.z }));
      this.starMesh.count = this.starPos.length;
    }
    const target = this.stops[this.questIndex];
    this.markerItem = target ? this.layout.byKey.get(target.key) : null;
    // marching dots between consecutive fixed stops on the same island
    const pts = [];
    const fixed = this.stops.filter(s => !s.optional);
    for (let i = 0; i + 1 < fixed.length; i++) {
      const a = this.layout.byKey.get(fixed[i].key), z = this.layout.byKey.get(fixed[i + 1].key);
      if (!a || !z || a.city !== z.city || a === z) continue;
      const da = doorPoint(a), dz = doorPoint(z);
      const path = [da, ...this.nav[a.city].find(da.x, da.z, dz.x, dz.z)];
      for (let k = 0; k + 1 < path.length; k++) {
        const p = path[k], q = path[k + 1], len = Math.hypot(q.x - p.x, q.z - p.z);
        for (let s = 0; s < len; s += 1.3) { const x = p.x + (q.x - p.x) * s / len, zz = p.z + (q.z - p.z) * s / len; pts.push({ x, y: this.heightAt(x, zz) + .15, z: zz }); }
      }
    }
    this.dotPos = pts.slice(0, 900);
    this.routeDots.count = this.dotPos.length;
  }

  // Country view: which island is today's, and how many memories wait on each.
  updateCityLabels() {
    const today = new Set(this.stops.filter(s => !s.optional).map(s => this.layout.byKey.get(s.key)?.city)), count = {};
    for (const i of this.ctx.memories?.store.items.values() || []) { const c = this.layout.byKey.get(i.key)?.city; if (c) count[c] = (count[c] || 0) + 1; }
    for (const L of this.labels) if (L.city) { L.width = 0; L.today = today.has(L.city); L.el.classList.toggle('today', L.today); L.el.lastChild.textContent = [today.has(L.city) ? '📍 這天' : '', count[L.city] ? `📷 ${count[L.city]}` : ''].filter(Boolean).join('　'); }
  }
  updateHud() {
    this.updateCityLabels(); this.hud = null;
    const trip = this.ctx.getTrip(), idx = trip.days.findIndex(x => x.date === this.day.date), d = new Date(this.day.date + 'T12:00:00Z');
    this.$('.world-day-label small').textContent = `DAY ${idx + 1} · ${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEK[d.getUTCDay()]}）${this.ctx.today() === this.day.date ? ' · 今天' : ''}`;
    this.$('.world-day-label strong').textContent = this.day.city;
    this.$('[data-w="prev"]').disabled = idx <= 0; this.$('[data-w="next"]').disabled = idx >= trip.days.length - 1;
    const q = this.$('.world-quest');
    if (!this.stops.length) { q.innerHTML = `<div class="wq-head"><span class="wq-badge">今日任務</span></div><strong class="wq-title">${esc(this.day.title)}</strong>${this.challengeHtml()}<p class="wq-sub">今天以交通移動為主，點地圖上的建築看看介紹吧！</p>`; return; }
    const s = this.stops[this.questIndex] || this.stops[0];
    const fixedTotal = this.stops.length, done = this.stops.filter(x => this.visited.has(x.key)).length;
    q.classList.toggle('collapsed', !!this.questCollapsed);
    q.innerHTML = `<button class="wq-fold" data-w="fold" aria-label="${this.questCollapsed ? '展開任務' : '收合任務'}">${this.questCollapsed ? '▴' : '▾'}</button>
      <div class="wq-head"><span class="wq-badge">${s.optional ? '有空再去' : '今日任務'} ${this.questIndex + 1}/${fixedTotal}</span><span class="wq-time">${esc(s.time)}</span><span class="wq-progress">★ ${done}/${fixedTotal}</span></div>
      <strong class="wq-title"><span class="wq-num ${s.optional ? 'opt' : ''}">${esc(s.label)}</span>${esc(this.names.get(s.key)?.zh || s.title)}</strong>
      <p class="wq-sub">${esc(this.day.title)}</p>
      <div class="wq-pips">${this.stops.map((x, i) => `<button class="wq-pip ${i === this.questIndex ? 'now' : ''} ${this.visited.has(x.key) ? 'done' : ''} ${x.optional ? 'opt' : ''} ${this.ctx.memories?.store.keys().has(x.key) ? 'mem' : ''}" data-w="pip" data-i="${i}" aria-label="${esc(x.title)}">${esc(x.label)}</button>`).join('')}</div>
      ${this.challengeHtml()}
      <div class="wq-actions"><button class="wbtn go" data-w="go">${this.visited.has(s.key) ? '再去一次' : '出發！'}</button><button class="wbtn" data-w="info">看介紹</button><button class="wbtn" data-w="qnext">下一站 ▶</button></div>`;
  }
  updateTools() {
    const set = (w, icon, text) => { const b = this.$(`[data-w="${w}"]`); b.querySelector('i').textContent = icon; b.querySelector('span').textContent = text; };
    set('sound', sfx.muted ? '🔇' : '🔊', sfx.muted ? '音效：關' : '音效：開');
    set('music', music.on ? '🎵' : '🎶', music.on ? '音樂：開' : '音樂：關');
    set('night', this.nightMode === 'night' ? '🌙' : this.nightMode === 'day' ? '☀️' : '🕒', this.nightMode === 'night' ? '固定夜晚' : this.nightMode === 'day' ? '固定白天' : '依當地時間');
  }
  toggleMenu(open = this.$('.world-menu').hidden) {
    this.$('.world-menu').hidden = !open; this.$('[data-w="menu"]').setAttribute('aria-expanded', String(open));
  }

  // ---------------------------------------------------------------- memories: our own photos, videos and journal
  updateMemories() {
    if (!this.stands) return;
    const store = this.ctx.memories?.store, groups = new Map();
    for (const i of store?.all() || []) (groups.get(i.key) || groups.set(i.key, []).get(i.key)).push(i);
    const spots = [];
    for (const [key, items] of groups) {
      const it = this.layout.byKey.get(key); if (!it) continue;
      const slides = items.map(i => i.kind === 'note' ? { text: i.text, mood: i.mood } : { src: store.thumb(i.id), video: i.kind === 'video' }).filter(s => s.src || s.text);
      if (slides.length) spots.push({ key, ...this.standSpot(it, spots), slides: slides.slice(-24) });
    }
    this.stands.set(spots);
    for (const L of this.labels) {
      if (L.city) continue;
      const n = groups.get(L.it.key)?.length || 0; L.mem = n;
      L.el.classList.toggle('mem', n > 0); L.el.dataset.mem3d = n || '';
    }
    if (this.day) { this.markRoute(); this.updateHud(); }
  }
  // Free ground beside the door, clear of walls, other buildings and other stands.
  standSpot(it, taken) {
    const d = doorPoint(it), nav = this.nav[it.city], y = this.heightAt(d.x, d.z);
    let best = null, least = Infinity;
    for (const [dx, dz] of [[2.9, -.2], [-2.9, -.2], [3.3, .9], [-3.3, .9], [2.6, 1.8], [-2.6, 1.8], [3.9, -.8], [-3.9, -.8]]) {
      const x = d.x + dx, z = d.z + dz; let cost = Math.abs(dz) * .1;
      for (const ox of [-1.1, 0, 1.1]) if (!nav.isFree(x + ox, z)) cost += 1;
      for (const o of this.layout.items) if (Math.hypot(o.x - x, o.z - z) < o.r + 1) cost += 2;
      if (taken.some(s => Math.hypot(s.x - x, s.z - z) < 3)) cost += 3;
      cost += Math.abs(this.heightAt(x, z) - y) * 2;
      if (cost < least - .01) { least = cost; best = { x, z, y: this.heightAt(x, z) }; }
    }
    return best;
  }
  // Walks through the whole trip in the order it happened and plays what we kept at every stop.
  async startTour(from = 0) {
    if (!this.ready) { this.pendingTour = true; try { sessionStorage.setItem('spain-title', '1'); } catch {} return; }
    const stops = this.ctx.memories.tour(); if (!stops.length) return this.ctx.toast?.('還沒有回憶可以播放，先去加幾張照片吧！');
    this.skipTitle(); this.closeCard(); this.toggleMenu(false);
    const T = this.tour = { stops, i: from }; this.root.classList.add('touring'); sfx.play('go');
    for (; T.i < stops.length; T.i++) {
      const s = stops[T.i], item = this.layout.byKey.get(s.key); T.jump = false; this.tourBar();
      if (item) {
        const ok = await this.goToPlace(s.key, false);
        if (this.tour !== T) return;
        if (!ok && !T.jump) return this.endTour('已離開回憶之旅');
        await new Promise(r => setTimeout(r, T.jump ? 300 : Math.max(900, (this.stampUntil || 0) + 60 - performance.now())));
        if (this.tour !== T) return;
      }
      const how = await this.ctx.memories.play(s.items, { title: this.names.get(s.key)?.zh || s.place });
      if (this.tour !== T) return;
      if (how === 'closed') { T.waiting = true; this.tourBar(); await new Promise(r => { T.go = r; }); T.waiting = false; if (this.tour !== T) return; }
    }
    this.endTour('🎉 回憶之旅走完了，謝謝我們四個人！'); this.party.celebrate(); sfx.play('levelup');
    this.sparkle(this.party.position.x, this.party.position.y, this.party.position.z);
  }
  tourBar() {
    const T = this.tour, s = T.stops[T.i], d = new Date(s.date + 'T12:00:00Z'), el = this.$('.world-tour');
    el.innerHTML = `<div class="wq-head"><span class="wq-badge">🎞️ 回憶之旅 ${T.i + 1}/${T.stops.length}</span><span class="wq-time">${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEK[d.getUTCDay()]}）</span></div><strong class="wq-title">${esc(this.names.get(s.key)?.zh || s.place)}</strong><div class="wt-line"><i style="width:${(T.i + 1) / T.stops.length * 100}%"></i></div>
      <div class="wq-actions">${T.waiting ? '<button class="wbtn go" data-w="tour-go">繼續下一站 ▶</button>' : '<button class="wbtn go" data-w="tour-jump">直接到這站 ⏩</button>'}<button class="wbtn" data-w="tour-end">結束</button></div>`;
    el.hidden = false;
  }
  endTour(text) {
    this.tour = null; this.root.classList.remove('touring'); this.$('.world-tour').hidden = true;
    if (text) this.ctx.toast?.(text);
  }
  applyPalette() {
    let mode = this.nightMode;
    if (mode === 'auto') {
      // daylight follows the place the team is at: Taiwan / Shanghai time before the flight, Spain after it
      const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: HOME_ISLANDS[this.partyCity] ? 'Asia/Taipei' : 'Europe/Madrid', hour: 'numeric', hour12: false }).format(this.ctx.now()));
      mode = hour >= 19 || hour < 8 ? 'night' : hour >= 17 || hour < 9 ? 'sunset' : 'day';
    }
    const p = PALETTES[mode];
    this.root.style.setProperty('--sky1', p.sky[0]); this.root.style.setProperty('--sky2', p.sky[1]);
    this.root.dataset.time = mode;
    // Colours glide to the new time of day instead of snapping.
    this.paletteTarget = { sea: new THREE.Color(p.sea), hemi: new THREE.Color(p.hemi[0]), ground: new THREE.Color(p.hemi[1]), hemiI: p.hemi[2], sun: new THREE.Color(p.sun[0]), sunI: p.sun[1], light: p.light, fog: new THREE.Color(p.fog) };
    if (!this.paletteInit) { this.paletteInit = true; this.blendPalette(1); }
    this.mode = mode;
    const eve = ['2026-12-31', '2027-01-01'].includes(this.date), won = !!this.ctx.finale?.claimed, here = BLOCKS[this.partyCity];
    this.fireworks.active = mode === 'night' && (eve || won);
    this.fireworks.at = eve || !here ? this.fireworks.home : { x: here.cx, z: here.cz };
  }

  blendPalette(k) {
    const p = this.paletteTarget; if (!p) return;
    this.sea.material.color.lerp(p.sea, k);
    DETAIL.uCloud.value += ((this.mode === 'night' ? .05 : .14) - DETAIL.uCloud.value) * k;
    this.hemi.color.lerp(p.hemi, k); this.hemi.groundColor.lerp(p.ground, k); this.hemi.intensity += (p.hemiI - this.hemi.intensity) * k;
    this.sun.color.lerp(p.sun, k); this.sun.intensity += (p.sunI - this.sun.intensity) * k;
    const l = this.mats.light.color.r + (p.light - this.mats.light.color.r) * k; this.mats.light.color.setScalar(l);
    this.scene.fog.color.lerp(p.fog, k);
    if (this.lampGlow) { const g = this.lampGlow.material; g.opacity += ((this.mode === 'night' ? .8 : this.mode === 'sunset' ? .22 : 0) - g.opacity) * k; this.lampGlow.visible = g.opacity > .02; }
  }

  // ---------------------------------------------------------------- effects & small game systems
  buildEffects() {
    // floating gold stars over places that still have open wishes
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? .45 : 1, a = i / 10 * Math.PI * 2 - Math.PI / 2; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ExtrudeGeometry(star, { depth: .3, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 1 }); sg.center();
    this.starMesh = new THREE.InstancedMesh(sg, new THREE.MeshToonMaterial({ color: '#ffd23f', emissive: '#7a5600', gradientMap: this.gradient }), 160);
    this.starMesh.count = 0; this.starMesh.frustumCulled = false; this.starPos = [];
    this.scene.add(this.starMesh);
    // warm pools of light under the street lamps, faded in after sunset
    const glow = document.createElement('canvas'); glow.width = glow.height = 64;
    const gg = glow.getContext('2d'), rg = gg.createRadialGradient(32, 32, 2, 32, 32, 32); rg.addColorStop(0, 'rgba(255,190,96,1)'); rg.addColorStop(.35, 'rgba(255,158,58,.5)'); rg.addColorStop(1, 'rgba(255,140,40,0)');
    gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64);
    const glowMap = new THREE.CanvasTexture(glow); glowMap.colorSpace = THREE.SRGBColorSpace;
    const disc = new THREE.PlaneGeometry(7, 7); disc.rotateX(-Math.PI / 2);
    this.lampGlow = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), Math.max(1, this.lamps.length));
    this.lamps.forEach((l, i) => this.lampGlow.setMatrixAt(i, new THREE.Matrix4().setPosition(l.x, l.y + .16, l.z)));
    this.lampGlow.frustumCulled = false; this.lampGlow.visible = false; this.scene.add(this.lampGlow);
    // ripples where you tap, sparkles when the team arrives
    this.ripples = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .09, 6, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })); m.rotation.x = Math.PI / 2; m.visible = false; m.userData.t = 9; this.scene.add(m); return m; });
    const n = 28, dir = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, up = .4 + Math.random() * .8; dir.set([Math.cos(a) * (1 - up * .4), up, Math.sin(a) * (1 - up * .4)], i * 3); }
    this.burstDir = dir;
    this.bursts = [0, 1].map(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffe36b', size: .55, transparent: true, depthWrite: false })); pts.visible = false; pts.frustumCulled = false; pts.userData.t = 9; this.scene.add(pts); return pts; });
    // twinkling sun glints on the sea
    const glint = new THREE.PlaneGeometry(.9, .9); glint.rotateX(-Math.PI / 2); glint.rotateY(Math.PI / 4);
    this.glints = new THREE.InstancedMesh(glint, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthWrite: false }), 260);
    const R = rng('glints'); this.glintPos = Array.from({ length: 260 }, () => ({ x: -260 + R() * 640, z: -220 + R() * 470, p: R() * 6.28, s: .6 + R() * .9 }));
    this.glints.frustumCulled = false; this.scene.add(this.glints);
  }
  updateEffects(dt, t) {
    DETAIL.uTime.value = t % 3600;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), e = new THREE.Euler();
    for (let i = 0; i < this.starMesh.count; i++) {
      const p = this.starPos[i], k = .44 + Math.sin(t * 3 + i) * .04;
      e.set(0, t * 1.6 + i, 0); q.setFromEuler(e); pos.set(p.x, p.y + Math.sin(t * 2.2 + i) * .35, p.z); sc.set(k, k, k);
      this.starMesh.setMatrixAt(i, m.compose(pos, q, sc));
    }
    if (this.starMesh.count) this.starMesh.instanceMatrix.needsUpdate = true;
    for (const r of this.ripples) { if (r.userData.t > .7) { r.visible = false; continue; } r.userData.t += dt; const k = .6 + r.userData.t * 3.4; r.scale.set(k, k, k); r.material.opacity = 1 - r.userData.t / .7; }
    for (const b of this.bursts) {
      if (b.userData.t > .9) { b.visible = false; continue; }
      b.userData.t += dt; const tt = b.userData.t, a = b.geometry.attributes.position.array, d = this.burstDir;
      for (let i = 0; i < a.length; i += 3) { a[i] = d[i] * tt * 5; a[i + 1] = d[i + 1] * tt * 6 - tt * tt * 5; a[i + 2] = d[i + 2] * tt * 5; }
      b.geometry.attributes.position.needsUpdate = true; b.material.opacity = 1 - tt / .9;
    }
    const night = this.mode === 'night';
    this.glints.visible = this.controls.dist < 420;
    if (this.glints.visible) {
      for (let i = 0; i < this.glintPos.length; i++) { const g = this.glintPos[i], k = Math.max(0, Math.sin(t * 2.4 + g.p)) * g.s * (night ? .5 : 1); pos.set(g.x, -2.57, g.z); q.identity(); sc.set(k, 1, k); this.glints.setMatrixAt(i, m.compose(pos, q, sc)); }
      this.glints.instanceMatrix.needsUpdate = true;
    }
    if (this.paletteTarget) this.blendPalette(1 - Math.exp(-dt * 2.5));
  }
  ripple(x, z) { const r = this.ripples.reduce((a, b) => (a.userData.t > b.userData.t ? a : b)); r.userData.t = 0; r.visible = true; r.position.set(x, this.heightAt(x, z) + .12, z); }
  sparkle(x, y, z) { const b = this.bursts.reduce((a, c) => (a.userData.t > c.userData.t ? a : c)); b.userData.t = 0; b.visible = true; b.position.set(x, y + .8, z); }

  wardrobe() {
    let w = {}; try { w = JSON.parse(localStorage.getItem('spain-wardrobe') || '{}'); } catch {}
    return { owned: ['santa'], hat: '', spent: 0, ...w };
  }
  saveWardrobe(w) { try { localStorage.setItem('spain-wardrobe', JSON.stringify(w)); } catch {} }
  balance() { return this.coins.count - this.wardrobe().spent; }
  openWardrobe() {
    const w = this.wardrobe(), el = this.$('.world-wardrobe');
    el.innerHTML = `<div class="ww-inner"><header><div><small>TEAM WARDROBE</small><h2>👒 團隊衣櫃</h2></div><button class="wbtn round" data-w="wardrobe-close" aria-label="關閉">✕</button></header>
      <p class="ww-coins">🪙 可用金幣 <b>${this.balance()}</b><small>撿地圖金幣、答對地標問答、完成今日 🌟 挑戰都能賺金幣</small></p>
      <div class="ww-grid">${[['', '不戴帽子', '🙂', 0], ...Object.entries(HATS).map(([k, h]) => [k, h.name, h.icon, h.price])].map(([k, name, icon, price]) => {
        const owned = !k || w.owned.includes(k), on = w.hat === k, locked = HATS[k]?.finale && !owned;
        return `<button class="ww-item ${on ? 'on' : ''}" data-w="hat" data-hat="${k}"><span>${icon}</span><b>${esc(name)}</b><small>${on ? '已穿上' : owned ? '穿上' : locked ? '🔒 完成旅程' : `🪙 ${price}`}</small></button>`;
      }).join('')}</div><p class="caption">四位團員會一起換上同一頂帽子；金幣紀錄存在這支手機。</p></div>`;
    keepPhrases(el); el.hidden = false;
  }
  chooseHat(kind) {
    const w = this.wardrobe(), hat = HATS[kind];
    if (hat?.finale && !w.owned.includes(kind)) { sfx.play('close'); this.ctx.toast?.('🏆 完成整趟旅程、打開結算寶箱就能拿到金桂冠'); return; }
    if (kind && !w.owned.includes(kind)) {
      if (this.balance() < hat.price) { sfx.play('close'); this.ctx.toast?.(`金幣不夠，還差 ${hat.price - this.balance()} 枚，去地圖上撿金幣吧！`); return; }
      w.owned.push(kind); w.spent += hat.price; sfx.play('coin');
    }
    w.hat = kind; this.saveWardrobe(w);
    this.party.setHat(kind); this.party.celebrate(); sfx.play('levelup');
    this.updateCoins(); this.openWardrobe();
  }

  // Three open wishes in today's city, fixed for the day; finishing all three pays a bonus.
  challenge() {
    const city = this.ctx.cityOf?.(this.day); if (!city || !this.ctx.dailyWishes) return null;
    let store = {}; try { store = JSON.parse(localStorage.getItem('spain-challenge') || '{}'); } catch {}
    const key = `${this.day.date}|${city}`;
    if (!store[key]?.length) {
      const picks = this.ctx.dailyWishes(this.day.date, city);
      if (!picks.length) return null;
      store[key] = picks.map(i => ({ id: i.id, emoji: i.emoji, title: i.title, place: i.place || '' }));
      try { localStorage.setItem('spain-challenge', JSON.stringify(store)); } catch {}
    }
    return { key, list: store[key] };
  }
  challengeHtml() {
    const c = this.challenge(); if (!c) return '';
    const done = c.list.filter(i => this.ctx.wishDone(i.id)).length;
    return `<div class="wq-wishes"><span class="wq-wish-head">🌟 今日挑戰 ${done}/${c.list.length}${done === c.list.length ? ' 🎉' : ' · 全完成 +5🪙'}</span>${c.list.map(i => `<button class="wq-wish ${this.ctx.wishDone(i.id) ? 'done' : ''}" data-w="wish" data-id="${esc(i.id)}" title="${esc(i.title)}"><span>${esc(i.emoji)}</span>${esc(i.title)}</button>`).join('')}</div>`;
  }
  async completeChallengeWish(id) {
    await this.ctx.toggleWish(id);
    const c = this.challenge();
    if (c && c.list.every(i => this.ctx.wishDone(i.id)) && !this.coins.got.has(`challenge-${c.key}-0`)) {
      for (let k = 0; k < 5; k++) this.coins.got.add(`challenge-${c.key}-${k}`);
      try { localStorage.setItem('spain-coins', JSON.stringify([...this.coins.got])); } catch {}
      this.updateCoins(); this.party.celebrate(); sfx.play('levelup'); this.sparkle(this.party.position.x, this.party.position.y, this.party.position.z);
      this.ctx.toast?.('🎉 今日挑戰全部完成！獲得 5 枚金幣');
    }
    this.updateHud();
  }
  focusPlace(key) {
    if (!this.ready) { this.pendingFocus = key; try { sessionStorage.setItem('spain-title', '1'); } catch {} return; }
    this.skipTitle();
    this.goToPlace(key);
  }

  // ---------------------------------------------------------------- interaction
  command(btn) {
    const w = btn.dataset.w;
    sfx.unlock();
    if (['photo', 'wardrobe', 'reset', 'overview'].includes(w)) this.toggleMenu(false);
    if (w === 'prev' || w === 'next') {
      const days = this.ctx.getTrip().days, i = days.findIndex(d => d.date === this.day.date) + (w === 'next' ? 1 : -1);
      if (days[i]) { sfx.play('select'); this.ctx.setDate(days[i].date); }
    } else if (w === 'today') { const t = this.ctx.today(); if (this.ctx.getTrip().days.some(d => d.date === t)) this.ctx.setDate(t); else this.ctx.toast?.('旅程期間會自動跳到今天；可用 ◀ ▶ 換日期。'); }
    else if (w === 'sound') { sfx.setMuted(!sfx.muted); this.updateTools(); sfx.play('select'); }
    else if (w === 'night') { this.nightMode = { auto: 'day', day: 'night', night: 'auto' }[this.nightMode]; this.applyPalette(); this.updateTools(); sfx.play('select'); }
    else if (w === 'party') { this.controls.flyTo(this.party.position.x, this.party.position.z, 56, 0); sfx.play('tap'); }
    else if (w === 'overview') { const w = this.root.clientWidth, h = this.root.clientHeight, yaw = w < h ? -Math.PI / 2 : 0;
      // the four Spanish cities always; Taiwan and Shanghai too on the days we are there
      const ids = Object.keys(BLOCKS).filter(id => !HOME_ISLANDS[id] || this.stops.some(s => this.layout.byKey.get(s.key)?.city === id));
      const f = this.controls.fit(ids.map(id => ({ x: BLOCKS[id].cx, z: BLOCKS[id].cz })), yaw, { w, h }, { w: w - (w < 900 ? 24 : 480), h: h - (w < 900 ? 275 : 220) }, h < 620 ? { x: 52, top: 44, bottom: 22 } : w > 600 ? { x: 110, top: 100, bottom: 80 } : { x: 62, top: 70, bottom: 46 });
      this.controls.flyTo(f.x, f.z, f.dist, yaw); sfx.play('whoosh'); }
    else if (w === 'menu') { this.toggleMenu(); sfx.play('tap'); }
    else if (w === 'tour') { this.startGame(true); this.startTour(); }
    else if (w === 'tour-go') this.tour?.go?.();
    else if (w === 'tour-jump') { const T = this.tour, it = T && this.layout.byKey.get(T.stops[T.i].key); if (it) { T.jump = true; this.startAt(it); } }
    else if (w === 'tour-end') { this.token++; this.party.path = []; this.party.onArrive = null; this.endTour(); }
    else if (w === 'music') { music.set(!music.on); this.updateTools(); }
    else if (w === 'photo') this.takePhoto();
    else if (w === 'photo-close') { this.$('.world-photo').hidden = true; this.root.classList.remove('photo-mode'); }
    else if (w === 'photo-share') this.sharePhoto();
    else if (w === 'photo-keep') this.keepPhoto();
    else if (w === 'quiz') this.answerQuiz(btn.dataset.key, +btn.dataset.i);
    else if (w === 'wardrobe') { sfx.play('select'); this.openWardrobe(); }
    else if (w === 'wardrobe-close') this.$('.world-wardrobe').hidden = true;
    else if (w === 'reset') { sfx.play('select'); this.openReset(); }
    else if (w === 'reset-close') this.$('.world-reset').hidden = true;
    else if (w === 'reset-all' && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.querySelector('b').textContent = '⚠️ 再按一次，確定全部重置'; sfx.play('tap'); }
    else if (w === 'reset-day' || w === 'reset-all') { sfx.play('go'); this.restart(w === 'reset-all'); }
    else if (w === 'hat') this.chooseHat(btn.dataset.hat);
    else if (w === 'wish') this.completeChallengeWish(btn.dataset.id);
    else if (w === 'city') this.flyCity(btn.dataset.city);
    else if (w === 'pip') { this.questIndex = +btn.dataset.i; sfx.play('tap'); this.markRoute(); this.updateHud(); const it = this.markerItem; if (it) this.controls.flyTo(it.x, it.z, Math.min(this.controls.goalDist, 60)); }
    else if (w === 'go') { const s = this.stops[this.questIndex]; if (s) { sfx.play('go'); if (this.visited.has(s.key)) this.replay(this.questIndex); else this.goToPlace(s.key); } }
    else if (w === 'info') { const s = this.stops[this.questIndex]; if (s) { sfx.play('select'); this.openCard(s.key); } }
    else if (w === 'qnext') { if (this.stops.length) { this.questIndex = (this.questIndex + 1) % this.stops.length; sfx.play('tap'); this.markRoute(); this.updateHud(); const it = this.markerItem; if (it) this.controls.flyTo(it.x, it.z, Math.min(this.controls.goalDist, 60)); } }
    else if (w === 'fold') { this.questCollapsed = !this.questCollapsed; try { localStorage.setItem('spain-quest-fold', this.questCollapsed ? '1' : ''); } catch {} this.updateHud(); }
    else if (w === 'close') { this.closeCard(); if (this.clearPending) this.dayClear(); }
    else if (w === 'clear-close') this.$('.world-clear').hidden = true;
    else if (w === 'clear-next') { this.$('.world-clear').hidden = true; const days = this.ctx.getTrip().days, n = days[days.findIndex(d => d.date === this.day.date) + 1]; if (n) { sfx.play('select'); this.ctx.setDate(n.date); } }
    else if (w === 'clear-memory') { this.$('.world-clear').hidden = true; sfx.play('select'); this.ctx.memories.openAlbum(); }
    else if (w === 'clear-tour') { this.$('.world-clear').hidden = true; this.startTour(); }
    else if (w === 'skip') this.skipRide?.();
    else if (w === 'start') this.startGame();
  }
  flyCity(id) {
    const b = BLOCKS[id]; if (!b) return;
    sfx.play('whoosh');
    this.controls.flyTo(b.cx, b.cz + 2, b.R * (this.controls.portrait ? 3.2 : 2.3), 0);
  }
  tap(cx, cy) {
    sfx.unlock();
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((cx - rect.left) / rect.width * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    this.toggleMenu(false);
    const hits = this.raycaster.intersectObjects([...this.party.members.map(m => m.hit), ...this.proxies, ...this.stands.hits, ...(this.trophy.visible ? [this.trophy.userData.hit] : [])], false);
    const hit = hits[0], memory = hit?.object.userData.memory;
    if (memory) { sfx.play('select'); return this.ctx.memories.view(memory); }
    if (hit?.object.userData.trophy) { sfx.play('levelup'); this.sparkle(this.trophy.position.x, this.trophy.position.y + 3, this.trophy.position.z); return this.ctx.finale.show0(); }
    if (hit?.object.userData.member && this.party.group.visible) return this.talk(hit.object.userData.member);
    if (hit?.object.userData.key) { sfx.play('select'); return this.goToPlace(hit.object.userData.key); }
    const ray = this.raycaster.ray, tt = -ray.origin.y / ray.direction.y;
    if (tt > 0) {
      const p = ray.origin.clone().addScaledVector(ray.direction, tt);
      const blk = blockAt(p.x, p.z, 1.5);
      if (blk) { sfx.play('tap'); this.ripple(p.x, p.z); this.closeCard(); this.travel(blk.id, { x: p.x, z: p.z }); }
    }
  }
  talk(member) {
    sfx.play('jump'); member.jump();
    const next = this.stops[this.questIndex];
    member.talks = (member.talks || 0) + 1;
    const text = member.talks % 3 === 2 ? (next ? `下一站：${this.names.get(next.key)?.zh || next.title}（${next.time}）` : `今天：${this.day.title}`) : member.def.lines[member.talks % member.def.lines.length];
    this.say(member, text);
  }
  say(member, text, ms = 3200) {
    const el = this.$('.world-bubble');
    el.innerHTML = `<strong>${esc(member.def.name)}${member.def.flag ? ' 🚩' : ''}</strong><span>${esc(text)}</span>`;
    el.hidden = false;
    this.bubble = { member, until: performance.now() + ms };
  }

  // Resolves true once the team stands at the door.
  async goToPlace(key, card = true) {
    const item = this.layout.byKey.get(key); if (!item) return false;
    this.closeCard(); this.clearPending = false;
    const door = doorPoint(item);
    const ok = await this.travel(item.city, door);
    if (!ok) return false;
    this.placeKey = key;
    this.party.leader.facing = Math.PI; this.party.members.forEach(m => { m.facing = Math.PI; });
    this.party.celebrate(); sfx.play('arrive'); navigator.vibrate?.(20);
    this.sparkle(this.party.position.x, this.party.position.y, this.party.position.z);
    const cat = this.names.get(key)?.category || '', kind = item.hotel ? 'home' : item.transport ? (/\|(tpe|pvg|mad|bcn|grx)$/.test(key) ? 'airport' : 'transport') : item.souvenir ? 'shop' : /餐|甜點|酒|早|午|晚|採買/.test(cat) ? 'dining' : 'sight';
    const lines = ARRIVE_LINES[kind], who = kind === 'dining' ? this.party.members[2] : kind === 'shop' ? this.party.members[3] : kind === 'sight' ? this.party.members[1] : this.party.leader;
    this.say(who, lines[Math.floor(Math.random() * lines.length)], 2600);
    this.controls.goalYaw = this.clearYaw(door.x, door.z);
    if (item.r >= 4.5) { this.controls.goalDist = Math.min(this.controls.goalDist, 46); }
    if (this.stops.some(s => s.key === key)) {
      const fresh = !this.visited.has(key), main = this.stops.filter(s => !s.optional); this.visited.add(key);
      this.clearPending = card && (key === main.at(-1)?.key || fresh && main.every(s => this.visited.has(s.key)));
      const i = this.stops.findIndex(s => s.key === key);
      if (i === this.questIndex) { const nxt = this.stops.findIndex((s, j) => j > i && !this.visited.has(s.key)); if (nxt >= 0) this.questIndex = nxt; }
      this.markRoute(); this.updateHud();
    }
    const my = this.token;
    setTimeout(() => {
      const wait = Math.max(0, (this.stampUntil || 0) + 60 - performance.now()); // the entry stamp plays first, then the card opens
      setTimeout(() => { if (my === this.token && card) this.openCard(key); }, wait);
    }, 380);
    return true;
  }

  // Walk inside an island, hopping on the train / bus / plane when the target is elsewhere.
  async travel(city, point) {
    const my = ++this.token;
    this.controls.follow = this.party.position; this.controls.lastInteract = -1e9;
    if (this.partyCity !== city) {
      const hops = this.route(this.partyCity, city);
      if (!hops) return false;
      for (const hop of hops) {
        const station = this.layout.byKey.get(hop.conn.stations[hop.forward ? 0 : 1]);
        const sd = doorPoint(station);
        if (!(await this.walk(this.partyCity, sd, my))) return false;
        if (my !== this.token) return false;
        if (!(await this.ride(hop.conn, hop.forward, hops.length > 1))) return false;
        if (my !== this.token) return false;
      }
    }
    return this.walk(city, point, my);
  }
  route(from, to) {
    const graph = new Map();
    for (const c of this.layout.connectors) {
      (graph.get(c.a) || graph.set(c.a, []).get(c.a)).push({ conn: c, forward: true, to: c.b });
      (graph.get(c.b) || graph.set(c.b, []).get(c.b)).push({ conn: c, forward: false, to: c.a });
    }
    const prev = new Map([[from, null]]), queue = [from];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === to) break;
      for (const e of graph.get(cur) || []) if (!prev.has(e.to)) { prev.set(e.to, { ...e, from: cur }); queue.push(e.to); }
    }
    if (!prev.has(to)) return null;
    const hops = [];
    for (let c = to; prev.get(c); c = prev.get(c).from) hops.unshift(prev.get(c));
    return hops;
  }
  walk(city, point, my = this.token) {
    const P = this.party.position;
    const path = this.nav[city].find(P.x, P.z, point.x, point.z);
    let len = 0, last = { x: P.x, z: P.z };
    for (const p of path) { len += Math.hypot(p.x - last.x, p.z - last.z); last = p; }
    if (len < .3) return Promise.resolve(my === this.token);
    const speed = Math.max(6.5, len / 3.2);
    return new Promise(resolve => {
      this.party.walk(path, speed, () => resolve(my === this.token));
      const guard = this.token;
      const check = () => { if (this.token !== guard) resolve(false); else if (this.party.moving) setTimeout(check, 200); };
      setTimeout(check, 200);
    });
  }
  ride(conn, forward, quick) {
    const [ka, kb] = forward ? conn.stations : [...conn.stations].reverse();
    const a = this.layout.byKey.get(ka), z = this.layout.byKey.get(kb);
    const [ca, cb] = forward ? [conn.a, conn.b] : [conn.b, conn.a];
    const plane = conn.mode === 'plane';
    let curve;
    if (plane) curve = this.flightCurve(a, z);
    else {
      const lr = this.landRoutes[conn.id];
      const V = (p, y) => new THREE.Vector3(p.x, y, p.z);
      const mid = (forward ? lr.path : lr.path.slice().reverse()).map(p => V(p, -1.8));
      // out of town along the reserved line, over the map, and in again along the other one
      const out = (this.cityLines[`${conn.id}|${ca}`] || [doorPoint(a)]).map(p => V(p, .18)), into = (this.cityLines[`${conn.id}|${cb}`] || [doorPoint(z)]).map(p => V(p, .18)).reverse();
      const pts = [...out, ...mid, ...into].filter((p, i, l) => !i || p.distanceTo(l[i - 1]) > .4);
      curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    }
    curve.arcLengthDivisions = 600;
    const cars = this.vehicles[conn.mode], gap = 3.3, total = curve.getLength();
    const duration = (plane ? Math.min(6.4, 4 + total / 130) : 5) * (quick ? .8 : 1);
    const my = this.token;
    this.party.group.visible = false; cars.forEach(c => { c.visible = true; });
    this.closeCard();
    sfx.play(plane ? 'whoosh' : 'go');
    const banner = this.$('.world-ride');
    banner.innerHTML = `<span>${RIDE[conn.mode]}</span><b>搭乘${esc(!forward && conn.labelBack || conn.label)}</b><small>${esc(BLOCKS[ca].name)} → ${esc(BLOCKS[cb].name)}</small><button class="wbtn" data-w="skip">略過 ⏩</button>`;
    banner.hidden = false;
    const look = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
    const place = (car, s) => {
      s = Math.min(total, Math.max(0, s));
      const s0 = Math.min(s, total - .6);
      curve.getPointAt(s / total, p); curve.getPointAt(Math.max(0, s0) / total, q); curve.getPointAt((s0 + .6) / total, look); look.sub(q);
      car.position.copy(p);
      if (look.lengthSq() > 1e-6) { car.rotation.y = Math.atan2(look.x, look.z) - Math.PI / 2; car.rotation.z = Math.atan2(look.y, Math.hypot(look.x, look.z)); }
    };
    return new Promise(resolve => {
      let t = 0, last = null;
      const finish = ok => {
        this.riding = null; this.skipRide = null; cars.forEach(c => { c.visible = false; }); this.party.group.visible = true; banner.hidden = true;
        if (ok) { const d = doorPoint(z); this.party.place(d.x, d.z, Math.PI); this.partyCity = cb; this.region = cb; this.updateWeatherChip(); this.applyPalette(); this.controls.follow = this.party.position; this.controls.goalDist = Math.min(this.controls.goalDist, 72); sfx.play('jump'); this.party.celebrate(); setTimeout(() => { if (my === this.token) this.passportStamp(cb); }, 300); }
        resolve(ok);
      };
      this.skipRide = () => { t = duration; };
      this.riding = dt => {
        if (my !== this.token) return finish(false);
        t += dt;
        const k = Math.min(1, t / duration), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const lead = Math.min(total, (cars.length - 1) * gap), s = lead + (total - lead) * e;
        cars.forEach((car, i) => place(car, s - i * gap));
        // aim at the vehicle itself: something high up appears further "north" than the ground below it
        const at = cars[0].position, lift = at.y * 1.45, yaw = this.controls.yaw;
        // the camera eases towards its goal, so aim a moment ahead to keep the vehicle in the middle
        const ahead = last && dt > 0 ? .18 / dt : 0, vx = last ? (at.x - last.x) * ahead : 0, vz = last ? (at.z - last.z) * ahead : 0;
        last = { x: at.x, z: at.z };
        this.controls.follow = { x: at.x + vx - Math.sin(yaw) * lift, z: at.z + vz - Math.cos(yaw) * lift };
        this.controls.goalDist = Math.max(this.controls.goalDist, plane ? 90 : 70);
        if (k >= 1) finish(true);
      };
    });
  }
  openCard(key, animate = true) {
    const card = this.$('.world-card');
    const n = this.names.get(key) || { zh: key };
    const item = this.layout.byKey.get(key);
    this.cardKey = key; this.hud = null;
    const stop = this.stops.find(s => s.key === key);
    card.innerHTML = `<div class="wc-head" style="--c:${BLOCKS[item?.city]?.accent || '#ffd23f'}">
        <div><small>${esc(BLOCKS[item?.city]?.name || '')}${stop ? ` · 今日第 ${esc(stop.label)} 站` : ''}</small><h2>${esc(n.zh)}</h2>${n.en && n.en !== n.zh ? `<p>${esc(n.en)}</p>` : ''}</div>
        <button class="wbtn round" data-w="close" aria-label="關閉">✕</button></div>
      <div class="wc-body">${this.ctx.memories?.strip(key) || ''}${DECOR[key] ? `<p class="wc-desc">${esc(DECOR[key].desc)}</p>` : ''}${this.quizHtml(key)}${this.ctx.placeCard(key, { decor: !!DECOR[key], en: n.en })}</div>`;
    card.hidden = false;
    keepPhrases(card);
    if (animate) { card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop'); }
  }
  quizHtml(key) {
    const q = QUIZ[key]; if (!q) return '';
    let done = {}; try { done = JSON.parse(localStorage.getItem('spain-quiz') || '{}'); } catch {}
    const ans = done[key];
    return `<section class="wc-quiz"><h3>🧠 小知識問答 <small>答對 +3 🪙</small></h3><p>${esc(q.q)}</p><div class="wc-quiz-opts">${q.o.map((o, i) => `<button class="wbtn ${ans !== undefined ? (i === q.a ? 'right' : i === ans ? 'wrong' : '') : ''}" ${ans !== undefined ? 'disabled' : ''} data-w="quiz" data-key="${esc(key)}" data-i="${i}">${esc(o)}</button>`).join('')}</div>${ans !== undefined ? `<p class="wc-quiz-fact">${ans === q.a ? '✅ 答對了！' : '❌ 差一點！'}${esc(q.f)}</p>` : ''}</section>`;
  }
  answerQuiz(key, i) {
    const q = QUIZ[key]; if (!q) return;
    let done = {}; try { done = JSON.parse(localStorage.getItem('spain-quiz') || '{}'); } catch {}
    if (done[key] !== undefined) return;
    done[key] = i; try { localStorage.setItem('spain-quiz', JSON.stringify(done)); } catch {}
    const top = this.$('.world-card').scrollTop;
    if (i === q.a) { sfx.play('levelup'); for (let k = 0; k < 3; k++) this.coins.got.add(`quiz-${key}-${k}`); try { localStorage.setItem('spain-coins', JSON.stringify([...this.coins.got])); } catch {} this.updateCoins(); this.party.celebrate(); }
    else sfx.play('close');
    this.openCard(key, false);
    this.$('.world-card').scrollTop = top;
  }

  // Photo mode: hide the HUD, render a crisp frame and stamp it like a postcard.
  takePhoto() {
    this.closeCard();
    this.root.classList.add('photo-mode');
    sfx.play('stamp');
    requestAnimationFrame(() => {
      this.aim(1);
      this.renderer.render(this.scene, this.camera);
      const src = this.renderer.domElement, out = document.createElement('canvas');
      out.width = src.width; out.height = src.height;
      const g = out.getContext('2d');
      const sky = g.createLinearGradient(0, 0, 0, out.height);
      const cs = getComputedStyle(this.root); sky.addColorStop(0, cs.getPropertyValue('--sky1').trim() || '#62c6ff'); sky.addColorStop(.7, cs.getPropertyValue('--sky2').trim() || '#d6f3ff');
      g.fillStyle = sky; g.fillRect(0, 0, out.width, out.height);
      g.drawImage(src, 0, 0);
      const k = out.width / 800, pad = 22 * k;
      g.lineWidth = 14 * k; g.strokeStyle = '#fffdf5'; g.strokeRect(7 * k, 7 * k, out.width - 14 * k, out.height - 14 * k);
      const blk = BLOCKS[this.region || this.partyCity] || BLOCKS.madrid, d = new Date(this.day.date + 'T12:00:00Z');
      const title = `¡VAMOS! ${blk.en}`, sub = `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${blk.name} · holyman 西班牙團`;
      g.font = `900 ${34 * k}px "Arial Rounded MT Bold",sans-serif`; const tw = Math.max(g.measureText(title).width, 0);
      g.font = `800 ${16 * k}px "PingFang TC","Noto Sans TC",sans-serif`; const sw = g.measureText(sub).width;
      const bw = Math.max(tw, sw) + pad * 2, bh = 80 * k, by = out.height - bh - 28 * k;
      g.fillStyle = 'rgba(255,253,245,.95)'; g.strokeStyle = '#2b2433'; g.lineWidth = 4 * k;
      g.beginPath(); g.roundRect?.(24 * k, by, bw, bh, 18 * k); g.fill(); g.stroke();
      g.fillStyle = blk.accent; g.font = `900 ${34 * k}px "Arial Rounded MT Bold",sans-serif`; g.textBaseline = 'top';
      g.lineWidth = 6 * k; g.strokeText(title, 24 * k + pad, by + 10 * k); g.fillText(title, 24 * k + pad, by + 10 * k);
      g.fillStyle = '#2b2433'; g.font = `800 ${16 * k}px "PingFang TC","Noto Sans TC",sans-serif`; g.fillText(sub, 24 * k + pad, by + 50 * k);
      out.toBlob(blob => {
        this.photoBlob = blob;
        const url = URL.createObjectURL(blob);
        const el = this.$('.world-photo');
        el.innerHTML = `<div class="wp-inner"><img src="${url}" alt="冒險紀念照"><div class="wp-actions"><a class="wbtn go" href="${url}" download="spain-adventure-${this.day.date}.png">儲存照片</a>${navigator.canShare ? '<button class="wbtn" data-w="photo-share">分享</button>' : ''}<button class="wbtn" data-w="photo-keep">📖 存進回憶</button><button class="wbtn" data-w="photo-close">關閉</button></div></div>`;
        el.hidden = false;
      }, 'image/png');
    });
  }
  // Files the souvenir shot under the place where the team stands.
  keepPhoto() {
    const P = this.party.position, near = this.layout.items.filter(i => i.city === this.partyCity).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - a.r - Math.hypot(b.x - P.x, b.z - P.z) + b.r)[0];
    if (!near) return;
    this.$('.world-photo').hidden = true; this.root.classList.remove('photo-mode');
    this.ctx.memories.addFiles([new File([this.photoBlob], `3d-${Date.now()}.png`, { type: 'image/png', lastModified: Date.now() })], near.key);
  }
  async sharePhoto() {
    const file = new File([this.photoBlob], 'spain-adventure.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: '西班牙大冒險' }); } catch {}
  }
  closeCard() {
    if (!this.cardKey) return;
    this.cardKey = null; this.hud = null;
    const card = this.$('.world-card'); card.hidden = true; card.innerHTML = '';
  }

  showTitle() {
    const el = this.$('.world-title');
    el.innerHTML = `<div class="wt-inner">
      <div class="wt-logo"><span>¡</span>VAMOS<span>!</span></div>
      <h1>西班牙大冒險</h1>
      <p><span>2026.12.23 – 2027.01.04</span> <span>holyman 西班牙團</span></p>
      <div class="wt-party">${PARTY.map(m => `<span class="wt-face ${m.id}" style="--shirt:${m.shirt};--skin:${m.skin};;--hair:${m.hood || m.hair}" title="${esc(m.name)}"><i></i><b>${esc(m.name)}</b></span>`).join('')}</div>
      <button class="wbtn go big" data-w="start">點一下開始旅程</button>
      ${this.ctx.memories?.store.items.size ? '<button class="wbtn" data-w="tour">🎞️ 播放回憶之旅</button>' : ''}
      <small>拖曳移動・雙指縮放旋轉・點建築看資料</small></div>`;
    el.hidden = false;
  }
  // Someone who asked for a place or the memory tour should not find the title screen in front of it.
  skipTitle() { this.$('.world-title').hidden = true; try { sessionStorage.setItem('spain-title', '1'); } catch {} }
  startGame(quiet) {
    const el = this.$('.world-title');
    el.classList.add('leaving');
    try { sessionStorage.setItem('spain-title', '1'); } catch {}
    sfx.unlock(); sfx.play('levelup');
    setTimeout(() => { el.hidden = true; el.classList.remove('leaving'); }, 500);
    if (quiet) return;
    this.controls.flyTo(this.party.position.x, this.party.position.z, 58);
    setTimeout(() => { this.party.celebrate(); this.talk(this.party.leader); }, 1400);
  }
}

function shade(hex, amt) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt))); return '#' + c.getHexString(); }
