// 旅程結算: what the trip adds up to. Pure functions only, so everything here can be tested in node.
import { CP_ITEMS, cpCalc } from './cp-data.js';
import { venueKey } from './map-data.js';
import { allWishes, badges, levelFor, score } from './wishlist.js';

export const FOUR = ['madrid', 'sevilla', 'granada', 'barcelona'];
const AT = { tpe: [25.08, 121.23], sha: [31.14, 121.81], madrid: [40.4168, -3.7038], sevilla: [37.3891, -5.988], granada: [37.1773, -3.5986], barcelona: [41.388, 2.17] };
export const LEGS = [
  { from: 'tpe', to: 'sha', by: '✈️', at: '2026-12-23T18:40:00+08:00' },
  { from: 'sha', to: 'madrid', by: '✈️', at: '2026-12-24T01:00:00+08:00' },
  { from: 'madrid', to: 'sevilla', by: '🚄', at: '2026-12-26T19:00:00+01:00' },
  { from: 'sevilla', to: 'granada', by: '🚌', at: '2026-12-28T08:00:00+01:00' },
  { from: 'granada', to: 'barcelona', by: '✈️', at: '2026-12-29T10:55:00+01:00' },
  { from: 'barcelona', to: 'sha', by: '✈️', at: '2027-01-03T10:20:00+01:00' },
  { from: 'sha', to: 'tpe', by: '✈️', at: '2027-01-04T12:10:00+08:00' },
].map(l => ({ ...l, km: kmBetween(AT[l.from], AT[l.to]) }));
export function kmBetween([a, b], [c, d]) {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
// Great moments for the recap. They only show once their time has come, and each can be switched off.
export const MOMENTS = [
  ['2026-12-24T13:00:00+01:00', 'madrid|Plaza Mayor', '🎄', '主廣場聖誕市集'], ['2026-12-24T23:55:00+01:00', 'madrid|Catedral de la Almudena', '⛪', '平安夜子夜彌撒'],
  ['2026-12-25T08:30:00+01:00', 'madrid|Chocolatería San Ginés', '🍫', '熱巧克力配油條'], ['2026-12-26T10:15:00+01:00', 'madrid|Palacio Real de Madrid', '👑', '馬德里王宮'],
  ['2026-12-26T13:00:00+01:00', 'madrid|Botín', '🐷', '波丁烤乳豬'], ['2026-12-26T15:45:00+01:00', 'madrid|Museo del Prado', '🎨', '普拉多看名畫'],
  ['2026-12-27T08:30:00+01:00', 'sevilla|Plaza de España', '⛲', '塞維亞西班牙廣場'], ['2026-12-27T10:00:00+01:00', 'sevilla|Real Alcázar de Sevilla', '🏰', '塞維亞王宮'],
  ['2026-12-27T14:35:00+01:00', 'sevilla|Catedral de Sevilla / Giralda', '🔔', '登上希拉達塔'], ['2026-12-27T18:00:00+01:00', 'sevilla|Casa de la Memoria', '💃', '佛朗明哥之夜'],
  ['2026-12-28T13:00:00+01:00', 'granada|Alhambra / Generalife', '🌹', '夏宮與花園'], ['2026-12-28T15:00:00+01:00', 'granada|Alhambra / Palacios Nazaríes', '🕌', '阿爾罕布拉宮'],
  ['2026-12-28T17:45:00+01:00', 'granada|Mirador de San Nicolás', '🌇', '聖尼古拉斯看夕陽'],
  ['2026-12-29T16:30:00+01:00', 'barcelona|Casa Batlló', '🐉', '巴特略之家'], ['2026-12-30T10:00:00+01:00', 'barcelona|Recinte Modernista de Sant Pau', '🏥', '聖保祿醫院'],
  ['2026-12-30T14:30:00+01:00', 'barcelona|Basílica de la Sagrada Família', '⛪', '聖家堂的彩色光'], ['2026-12-31T09:30:00+01:00', 'barcelona|Park Güell', '🦎', '奎爾公園'],
  ['2026-12-31T23:59:00+01:00', 'barcelona|Plaça d’Espanya', '🍇', '12 顆葡萄跨年'], ['2027-01-01T11:30:00+01:00', 'barcelona|Casa Milà / La Pedrera', '🗿', '米拉之家屋頂'],
  ['2027-01-01T16:35:00+01:00', 'barcelona|Platja de la Barceloneta', '🌊', '元旦的地中海'], ['2027-01-01T19:00:00+01:00', 'barcelona|7 Portes', '🥘', '七扇門海鮮飯'],
  ['2027-01-02T13:00:00+01:00', 'barcelona|Palau Güell', '🏛️', '奎爾宮'], ['2027-01-02T17:15:00+01:00', 'barcelona|Jon Cake', '🧀', '藍起司蛋糕'],
].map(([at, key, emoji, text]) => ({ id: `m:${key}`, at, key, city: key.split('|')[0], emoji, text, date: at.slice(0, 10) }));

// The adventure in Spain is over when the plane home leaves: that is when the chest opens.
export function finishTime(days) {
  const all = days.flatMap(d => d.events), last = Math.max(0, ...all.filter(e => FOUR.includes(e.venue?.cityId)).map(e => Date.parse(e.start)));
  const home = all.filter(e => e.isFlight && Date.parse(e.start) > last).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0];
  return Date.parse(home?.start || LEGS[5].at); // an older companion pack may not carry the flights
}
const MEAL = /早餐|午餐|晚餐|甜點|小酌/;
// What the timetable says we have been to by now. Flexible entries do not count, they may have been skipped.
export function visited(days, now) {
  const sights = new Map(), meals = new Map();
  for (const e of days.flatMap(d => d.events)) {
    if (e.conditional || Date.parse(e.start) > now) continue;
    const v = e.mealOptions?.length ? e.mealOptions[0].venue : e.venue;
    if (!v || !FOUR.includes(v.cityId) || /彈性|條件/.test(e.category)) continue;
    const list = MEAL.test(e.category) ? meals : sights, id = e.mealOptions?.length ? e.id : venueKey(v);
    if (!list.has(id)) list.set(id, { key: venueKey(v), zh: e.mealOptions?.length ? '' : v.nameZh.split(/[・／｜]/)[0].trim(), en: v.nameEn.split(/[|/(]/)[0].trim(), city: v.cityId, at: e.start });
  }
  return { sights: [...sights.values()], meals: [...meals.values()] };
}
export function tripStats({ days, now, base, wishState, memories = [], world = {} }) {
  const t = Number(now), been = visited(days, t), items = allWishes(base, wishState), done = items.filter(i => wishState.done[i.id]), sum = score(items, wishState);
  const ended = t >= finishTime(days), legs = LEGS.filter(l => ended || Date.parse(l.at) <= t), count = k => memories.filter(m => m.kind === k).length, tag = s => done.filter(i => i.tags?.includes(s)).length;
  const started = ended ? days.length : days.filter(d => Date.parse(d.events[0]?.start || `${d.date}T08:00:00+01:00`) <= t).length;
  return {
    now: t, ended, days: started, totalDays: days.length, nights: Math.max(0, Math.min(started, days.length) - 1),
    cities: FOUR.filter(c => LEGS.some(l => l.to === c && Date.parse(l.at) <= t)), legs, km: Math.round(legs.reduce((n, l) => n + l.km, 0) / 10) * 10,
    sights: been.sights, meals: been.meals, totalStops: visited(days, Infinity).sights.length + visited(days, Infinity).meals.length,
    wishes: sum.done, xp: sum.xp, level: levelFor(sum.xp), badges: badges(items, wishState).filter(b => b.got),
    done: [...done].sort((a, b) => wishState.done[a.id] - wishState.done[b.id]), food: tag('美食') + tag('飲品'), shop: done.filter(i => i.type === 'buy').length + tag('購物'), photoWishes: tag('拍照'),
    saved: Math.round(CP_ITEMS.filter(i => wishState.done[i.id]).reduce((n, i) => n + Math.max(0, cpCalc(i).save), 0)),
    photos: count('photo'), videos: count('video'), notes: count('note'),
    coins: world.coins || 0, stamps: (world.stamps || []).filter(c => FOUR.includes(c)).length, quiz: world.quiz || 0,
  };
}

const cap = (n, max) => Math.round(Math.max(0, Math.min(max, n)));
export function scoreTrip(s) {
  const parts = [
    { icon: '🧳', name: '完成旅程', got: cap(400 * s.days / s.totalDays, 400), max: 400, note: `${s.days}/${s.totalDays} 天` },
    { icon: '📍', name: '走過的地方', got: cap(250 * (s.sights.length + s.meals.length) / Math.max(1, s.totalStops), 250), max: 250, note: `${s.sights.length + s.meals.length} 站` },
    { icon: '🏵️', name: '願望與成就', got: cap(s.wishes * 4, 150), max: 150, note: `${s.wishes} 個` },
    { icon: '🏅', name: '徽章', got: cap(s.badges.length * 8, 80), max: 80, note: `${s.badges.length} 枚` },
    { icon: '📸', name: '留下的回憶', got: cap(s.photos * 2 + s.videos * 4 + s.notes * 6, 80), max: 80, note: `${s.photos + s.videos + s.notes} 則` },
    { icon: '🎮', name: '3D 冒險地圖', got: cap(s.stamps * 5, 20) + cap(s.coins / 2, 20), max: 40, note: `${s.stamps} 章・${s.coins} 幣` },
  ];
  const total = parts.reduce((n, p) => n + p.got, 0);
  return { total, parts, ...GRADES.find(g => total >= g.from) };
}
export const GRADES = [
  { from: 900, grade: 'SS', word: '傳說級冒險', color: '#ff5a9d', stars: 5, coins: 150 }, { from: 760, grade: 'S', word: '大師級冒險', color: '#ff7a3d', stars: 5, coins: 120 },
  { from: 600, grade: 'A', word: '精彩的冒險', color: '#3fa7ff', stars: 4, coins: 100 }, { from: 420, grade: 'B', word: '完整的冒險', color: '#4fb35a', stars: 3, coins: 80 },
  { from: 0, grade: 'C', word: '冒險進行中', color: '#9d70e0', stars: 2, coins: 60 },
];
// The name the whole team goes home with: whatever they did most of, compared with how much there was to do.
export function teamTitle(s) {
  const pick = [
    [s.food / 14, '西班牙美食征服者'], [(s.photos + s.videos * 2) / 60, '快門停不下來旅行團'], [s.shop / 12, '行李箱爆滿採購團'],
    [s.notes / 8, '旅途故事收藏家'], [s.coins / 45, '地圖寶藏獵人'], [.3 * (s.sights.length + 1) / 30, '高第迷你朝聖團'],
  ].sort((a, b) => b[0] - a[0])[0];
  return s.badges.length >= 12 ? '西班牙全成就傳說' : pick[1];
}
export const AWARDS = {
  holyman: ['金牌導遊', '最可靠的旗手', '時間管理大師'], xun: ['首席攝影師', '光線獵人', '再拍一張大師'],
  zx: ['美食雷達', '零食補給站', '咖啡續航王'], 33: ['可愛擔當', '伴手禮女王', '逛街達人'],
};
export const awardOf = (id, saved) => String(saved?.[id] || '').trim().slice(0, 10) || AWARDS[id][0];
export function rewards(grade) {
  return [
    { id: 'trophy', img: 'trophy', name: '黃金獎盃', text: '立在 3D 地圖的台灣島上' },
    { id: 'hat', icon: '🌿', name: '限定帽子：金桂冠', text: '只有完成旅程才有，在團隊衣櫃換上' },
    { id: 'coins', icon: '🪙', name: `金幣 ×${grade.coins}`, text: '直接加進 3D 地圖的錢包' },
    { id: 'fireworks', icon: '🎆', name: '每晚放煙火', text: '3D 地圖切到夜晚就看得到' },
  ];
}

// ---------------------------------------------------------------- what goes into the recap
export const PER_CITY = { madrid: 4, sevilla: 4, granada: 4, barcelona: 6 }, MAX_MEDIA = 24;
// One picture per place first, then the next best ones, spread over the days; people can change it.
export function autoPick(memories, city, want) {
  const own = memories.filter(m => m.kind !== 'note' && m.city === city).sort((a, b) => a.at - b.at || a.created - b.created), groups = new Map();
  for (const m of own) (groups.get(m.key) || groups.set(m.key, []).get(m.key)).push(m);
  const value = m => (m.text ? 2 : 0) + (m.kind === 'video' ? 1 : 0), lists = [...groups.values()].map(g => g.map((m, i) => [value(m) - i * .01, m]).sort((a, b) => b[0] - a[0]).map(x => x[1]));
  const out = [];
  for (let round = 0; out.length < want && lists.some(l => l.length > round); round++) {
    const row = lists.map(l => l[round]).filter(Boolean), step = Math.max(1, row.length / (want - out.length));
    for (let i = 0; i < row.length && out.length < want; i += step) out.push(row[Math.floor(i)]);
  }
  return out.sort((a, b) => a.at - b.at || a.created - b.created);
}
// choice: { media: [ids] | null, off: [moment ids], quote: true }
export function recapContent(stats, memories, choice = {}) {
  const off = new Set(choice.off || []), cities = stats.cities.map(city => {
    const media = choice.media ? memories.filter(m => choice.media.includes(m.id) && m.city === city && m.kind !== 'note').sort((a, b) => a.at - b.at) : autoPick(memories, city, PER_CITY[city]);
    const keys = new Set(media.map(m => m.key)), moments = MOMENTS.filter(m => m.city === city && Date.parse(m.at) <= stats.now && !off.has(m.id) && !keys.has(m.key));
    const gap = Math.max(0, PER_CITY[city] - media.length), step = Math.max(1, moments.length / Math.max(1, gap)), fill = [];
    for (let i = 0; i < moments.length && fill.length < gap; i += step) fill.push(moments[Math.floor(i)]);
    const slots = [...media.map(m => ({ kind: m.kind, item: m, at: m.at })), ...fill.map(m => ({ kind: 'moment', item: m, at: Date.parse(m.at) }))].sort((a, b) => a.at - b.at);
    return { city, slots };
  }).filter(c => c.slots.length);
  const notes = memories.filter(m => m.kind === 'note' && m.text.trim().length >= 6).sort((a, b) => Number(!!b.mood) - Number(!!a.mood) || Math.abs(45 - a.text.length) - Math.abs(45 - b.text.length));
  return { cities, quote: choice.quote === false ? null : notes[0] || null };
}
// Lengths in beats (two a second). Everything between the title and the ending has to fill whole
// musical phrases of 16 beats, so the spare beats are handed out one by one.
export function timeline(content) {
  const scenes = [
    { id: 'title', beats: 8 }, { id: 'route', beats: 12, soft: 1 }, { id: 'numbers', beats: 8, soft: 2 },
    ...content.cities.map(c => ({ id: 'city', city: c.city, slots: c.slots, lens: c.slots.map(s => (s.kind === 'video' ? 4 : 2)), soft: 3 })),
    { id: 'food', beats: 8, soft: 1 }, ...(content.quote ? [{ id: 'quote', note: content.quote, beats: 8, soft: 1 }] : []), { id: 'badges', beats: 8, soft: 1 }, { id: 'awards', beats: 12, soft: 1 }, { id: 'final', beats: 20 },
  ];
  const beats = s => s.lens ? 4 + s.lens.reduce((a, b) => a + b, 0) : s.beats, middle = () => scenes.slice(1, -1).reduce((n, s) => n + beats(s), 0);
  const cities = scenes.filter(s => s.lens), rest = scenes.filter(s => s.soft && !s.lens);
  for (let k = 0; middle() % 16; k++) {
    // give photos more time first, one beat each from the front, then everything else
    const slot = cities.flatMap(c => c.lens.map((n, i) => [c, i, n])).filter(x => x[2] < 3)[0];
    if (slot && k % 3) slot[0].lens[slot[1]]++; else { const s = rest[Math.floor(k / 3) % rest.length]; s ? s.beats++ : cities[0].lens[0]++; }
  }
  let at = 0;
  for (const s of scenes) { s.beats = beats(s); s.at = at; at += s.beats; }
  return { scenes, beats: at, phrases: middle() / 16 };
}
