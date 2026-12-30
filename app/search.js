// Search across the whole trip: which day we go somewhere, which days something can be bought or eaten,
// and which achievements go with it. Pure functions, so every kind of question can be checked in tests.
import { eventKind, eventClock, activityTitle } from './presentation.js';
import { venueKey } from './map-data.js';
import { guideFor } from './place-guide.js';
import { CP_ITEMS } from './cp-data.js';
import { ALIASES, KINDS, SHOPS, SHUT, WISH_KINDS, STUFF, kindsFromText } from './search-data.js';

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/, LATIN = /[a-z0-9]/;
const VARIANT = { '臺': '台', '裏': '裡', '佈': '布', '啓': '啟', '峯': '峰', '麪': '麵', '醃': '腌', '羣': '群', '牀': '床' };

// Lower case, no accents, no punctuation; spaces only between Latin words. `at` maps back to the original text.
export function fold(text) {
  const src = String(text ?? ''), at = [];
  let t = '', gap = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i], k = CJK.test(c) ? VARIANT[c] || c : c.normalize('NFKD').toLowerCase();
    for (const ch of k) {
      if (ch >= '\u0300' && ch <= '\u036f') continue;
      if (!CJK.test(ch) && !LATIN.test(ch)) { gap = true; continue; }
      if (gap && t && LATIN.test(ch) && LATIN.test(t[t.length - 1])) { t += ' '; at.push(i); }
      t += ch; at.push(i); gap = false;
    }
  }
  return { t, at };
}
export const flat = text => fold(text).t;
// What is typed so far, without the 注音 symbols that are still being composed.
export const cleanQuery = raw => String(raw ?? '').replace(/[\u3100-\u312f\u31a0-\u31bf\u02ca\u02c7\u02cb\u02d9]+/g, ' ').trim();

// Latin words match from the start of a word ("bar" is not in "embarcadero"); short ones must be whole words.
function find(hay, term, whole = false) {
  if (!term) return -1;
  const latin = LATIN.test(term[0]), end = LATIN.test(term[term.length - 1]) && (whole || term.length <= 2);
  for (let i = hay.indexOf(term); i >= 0; i = hay.indexOf(term, i + 1)) {
    if (latin && i && LATIN.test(hay[i - 1])) continue;
    if (end && LATIN.test(hay[i + term.length] || '')) continue;
    return i;
  }
  return -1;
}

const GROUPS = ALIASES.map(g => g.map(flat));
const KIND_WORDS = Object.entries(KINDS).map(([k, v]) => [k, v.words.map(flat)]);
const longEnough = t => t.length >= (LATIN.test(t[0]) ? 3 : 2);
// Every spelling of one search word: what was typed first, then the other names of the same thing.
// A Latin word that is complete as it stands ("bar") is not the beginning of another ("Barcelona").
function spellings(term, known) {
  const whole = known.has(term), out = [{ t: term, own: true, whole }];
  for (const g of GROUPS) {
    if (!g.some(m => m === term || (!whole && longEnough(term) && m.startsWith(term)))) continue;
    for (const m of g) if (m !== term && !m.startsWith(term)) out.push({ t: m, own: false });
  }
  return out;
}
const hits = (hay, word) => word.some(s => find(hay, s.t, s.whole || (!s.own && s.t.length <= 5)) >= 0);

// The parts of `text` to highlight.
export function highlight(text, terms) {
  const { t, at } = fold(text), marks = [];
  for (const s of [...terms].sort((a, b) => b.length - a.length)) {
    const i = find(t, s); if (i < 0) continue;
    const from = at[i], to = at[i + s.length - 1] + 1;
    if (!marks.some(m => from < m[1] && to > m[0])) marks.push([from, to]);
  }
  return marks.sort((a, b) => a[0] - b[0]);
}

// ---------- dates and cities in a question ----------
const CITY = [['馬德里', 'madrid'], ['madrid', 'madrid'], ['塞維亞', 'sevilla'], ['塞維利亞', 'sevilla'], ['sevilla', 'sevilla'], ['seville', 'sevilla'], ['格拉納達', 'granada'], ['granada', 'granada'],
  ['巴塞隆納', 'barcelona'], ['巴塞羅那', 'barcelona'], ['巴塞隆那', 'barcelona'], ['巴塞', 'barcelona'], ['barcelona', 'barcelona'], ['bcn', 'barcelona']];
export const CITY_ZH = { madrid: '馬德里', sevilla: '塞維亞', granada: '格拉納達', barcelona: '巴塞隆納' };
const WEEK = '日一二三四五六';
const REL = [['大後天', 3], ['後天', 2], ['明天', 1], ['明日', 1], ['今天', 0], ['今日', 0], ['今晚', 0], ['昨天', -1], ['前天', -2]];
const shift = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const weekday = date => WEEK[new Date(`${date}T12:00:00Z`).getUTCDay()];

function takeDate(s, days, today) {
  const md = (m, d) => days.find(x => Number(x.date.slice(5, 7)) === Number(m) && Number(x.date.slice(8)) === Number(d))?.date;
  let m = s.match(/(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})\s*[日號号]?/);
  if (m && md(m[1], m[2])) return [[md(m[1], m[2])], s.replace(m[0], ' ')];
  m = s.match(/(^|\s)d\s?(\d{1,2})(?=\s|$)/i);
  if (m && days[m[2] - 1]) return [[days[m[2] - 1].date], s.replace(m[0], ' ')];
  m = s.match(/(\d{1,2})\s*[號日号]/);
  if (m) { const list = days.filter(x => Number(x.date.slice(8)) === Number(m[1])).map(x => x.date); if (list.length) return [list, s.replace(m[0], ' ')]; }
  for (const [w, n] of REL) if (s.includes(w)) { const d = shift(today, n); if (days.some(x => x.date === d)) return [[d], s.replace(w, ' ')]; }
  m = s.match(/(?:星期|禮拜|週|周)([日天一二三四五六])/);
  if (m) { const w = m[1] === '天' ? '日' : m[1], list = days.filter(x => weekday(x.date) === w).map(x => x.date); if (list.length) return [list, s.replace(m[0], ' ')]; }
  return null;
}
// 「12/31 晚上」: only what starts in those hours.
const HOURS = [['早上', 0, 12], ['上午', 0, 12], ['中午', 11, 14.5], ['下午', 12, 18], ['傍晚', 16, 20], ['晚上', 18, 24], ['今晚', 18, 24], ['半夜', 0, 5]];
function takeHours(s) { for (const [w, a, b] of HOURS) if (s.includes(w)) return [[a, b], s.replace(w, w === '今晚' ? '今天' : ' ')]; return null; }
function takeCity(s) {
  const low = s.toLowerCase();
  for (const [w, id] of CITY) {
    const i = low.indexOf(w); if (i < 0) continue;
    if (LATIN.test(w[0]) && (LATIN.test(low[i - 1] || '') || LATIN.test(low[i + w.length] || ''))) continue;
    return [id, `${s.slice(0, i)} ${s.slice(i + w.length)}`];
  }
  return null;
}
// 「我想買橄欖油要去哪裡」 → 「橄欖油」
const LEAD = /^(?:請問|給.{1,4}的|什麼|東西|行程|安排|我們|我|大家|可以|想要|想|需要|要|幫我|搜尋|找|查|是|哪一?天|哪裡|哪里|哪邊|什麼時候|何時|幾號|幾點|去|買|吃|喝|逛|看|有賣|賣|有|會|能|在)+/;
const TAIL = /(?:什麼|東西|行程|安排|在哪裡?|在哪里|哪裡|哪里|哪邊|哪一?天|什麼時候|何時|幾號|幾點|怎麼[走去買]|可以|需要|想要|要|能|會|是|去|買得到|買|有賣|賣|吃|喝|有|嗎|呢|的|店|成就|可能)+$/;
const strip = s => s.replace(LEAD, '').replace(TAIL, '').trim();

// ---------- index ----------
const MINOR = new Set(['交通', '報到', '準備', '緩衝', '候位', '登機', '出境', '領箱', '取行李', '寄物', '退房寄物', '休息', '轉機']);
const PLACEHOLDER = /目前未確認|依實際|尚未核實|未指定|依當日|未核實|現場選擇/;
const cityOfText = (text, last) => { const f = CITY.filter(([w]) => CJK.test(w[0]) && String(text).includes(w)).sort((a, b) => text.indexOf(a[0]) - text.indexOf(b[0])); return (last ? f.at(-1) : f[0])?.[1] || null; };
const uniq = list => [...new Set(list.filter(Boolean))];

export function buildIndex({ days, tickets = [], hotels = [], wishes = [], phrases = [] }) {
  const stops = [], order = new Map(days.map((d, i) => [d.date, i]));
  const add = (day, e, optional, index) => {
    const venues = e.mealOptions?.length ? e.mealOptions.map(o => o.venue).filter(Boolean) : e.venue ? [e.venue] : [];
    const keys = venues.map(venueKey), guides = keys.map(guideFor).filter(Boolean), a = e.activity || {};
    const title = optional ? e.displayTitle || e.title : activityTitle(e, day, hotels), kind = optional ? 'dining' : eventKind(e);
    const label = optional ? '有空再去' : e.lodgingAction ? '住宿' : e.category;
    const eat = [...guides.flatMap(g => (g.eat || []).map(([zh, es]) => [zh, es])), ...[...(a.mustTry || []), ...(e.mustTry || [])].filter(x => !PLACEHOLDER.test(x) && x.length <= 40).map(x => [x, ''])];
    const tags = [label, kind === 'dining' && !optional ? '餐廳 吃飯' : '', kind === 'lodging' ? '住宿 飯店' : '', e.isFlight ? '飛機 航班' : '', /機場/.test(title) ? '機場' : ''];
    const shop = keys.map(k => SHOPS[k]).find(Boolean) || (/買翌日早餐|買隔天早餐/.test(title) ? { kinds: ['super'], note: '這段本來就要買隔天早餐，可以順路找超市' } : null);
    const more = [e.note, a.description, e.description, ...(a.highlights || []), ...(a.tips || []), ...(e.mustTry || []), ...(a.mustTry || []), e.transport, ...(e.mealOptions || []).flatMap(o => [o.note, o.activity?.description]),
      ...guides.flatMap(g => [g.intro, ...(g.see || []), ...(g.facts || []), ...(g.tips || []), ...(g.eat || []).map(x => x[2])])].filter(x => x && !PLACEHOLDER.test(x));
    stops.push({
      date: day.date, index, optional, id: e.id ? `${optional ? 'stop' : 'event'}-${e.id}` : '', keys, key: keys[0] || '', title, label, kind, shop, eat,
      time: optional ? '' : eventClock(e), note: !optional && e.displayTime ? e.displayTime : '', start: optional ? 0 : Date.parse(e.start), end: optional ? 0 : Date.parse(e.end),
      city: venues[0]?.cityId || e.cityId || cityOfText(day.city, true), minor: !optional && (MINOR.has(e.category) || (!!e.lodgingAction && !/入住|退房/.test(e.lodgingAction))),
      heads: uniq([title, ...venues.flatMap(v => [v.nameZh, v.nameEn])].map(x => flat(String(x || '').split(/[（(｜|・／/]/)[0]))),
      venueNames: uniq(venues.flatMap(v => [String(v.nameZh || '').split('周邊')[0], v.nameEn])).map(flat),
      names: uniq([title, e.title, ...venues.flatMap(v => [v.nameZh, v.nameEn])]).map(flat), tags: flat(tags.join(' ')), eatText: flat(eat.flat().join('。')), more: uniq(more).map(s => ({ s, t: flat(s) })),
    });
  };
  for (const day of days) {
    day.events.forEach((e, i) => add(day, e, false, i));
    for (const s of day.optionalStops || []) {
      const at = day.events.findIndex(e => e.id === (s.beforeEventId || s.afterEventId));
      add(day, s, true, at < 0 ? day.events.length : at + (s.afterEventId ? .5 : -.5));
    }
  }
  const byDate = (a, b) => order.get(a.date) - order.get(b.date) || a.index - b.index;
  stops.sort(byDate);
  const cp = new Map(CP_ITEMS.map(i => [i.id, i]));
  const goals = wishes.map(w => {
    const item = cp.get(w.id), kinds = WISH_KINDS[w.id] || (item && item.cat !== 'eats' ? kindsFromText(item.where) : w.custom && w.type === 'buy' ? ['super', 'gift'] : []);
    return { w, item, kinds, names: [w.title, item?.es].filter(Boolean).map(flat), tags: flat([...(w.tags || []), w.type === 'buy' ? '伴手禮 要買' : '', w.no ? `${w.no}` : ''].join('。')), note: flat([w.note, item?.where, item?.tip, w.place?.split('|')[1]].filter(Boolean).join('。')) };
  });
  const stuff = STUFF.map(([emoji, zh, es, kinds, words, tip, until]) => ({ emoji, zh, es, kinds, tip, until, names: [zh, es, ...words].map(flat) }));
  const talk = phrases.flatMap(g => g.list.map(([zh, es]) => ({ zh, es, names: [flat(zh), flat(es)] })));
  const passes = tickets.map(t => ({ t, names: [flat(t.title)] }));
  const known = new Set(stops.flatMap(s => s.names.flatMap(n => n.match(/[a-z0-9]{3,}/g) || [])));
  return { days, stops, goals, stuff, talk, passes, known, vocab: vocabulary(stops, goals, stuff) };
}

// Words a misspelled search can be corrected to.
function vocabulary(stops, goals, stuff) {
  const v = new Map(), add = s => { for (const p of String(s || '').split(/[（）()／/｜|・、，,：:＋+＆&\s–-]+/)) { const t = flat(p); if (t.length >= 2 && t.length <= 14 && !/^\d+$/.test(t) && !v.has(t)) v.set(t, p.trim()); } };
  for (const g of ALIASES) for (const w of g) { const t = flat(w); if (!v.has(t)) v.set(t, w); }
  for (const k of Object.values(KINDS)) k.words.forEach(add);
  for (const s of stuff) { add(s.zh); add(s.es); }
  for (const s of stops) if (!s.minor) { add(s.title); s.keys.forEach(k => add(k.split('|')[1])); s.eat.forEach(x => { add(x[0]); add(x[1]); }); }
  for (const g of goals) { add(g.w.title); add(g.item?.es); }
  return v;
}
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), before = null;
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (before && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row.push(d); low = Math.min(low, d);
    }
    if (low > max) return max + 1;
    before = prev; prev = row;
  }
  return prev[b.length];
}
export function suggest(index, query, limit = 4) {
  const q = flat(query), latin = LATIN.test(q[0] || ''); if (q.length < (latin ? 3 : 2)) return [];
  const max = latin ? (q.length < 4 ? 0 : q.length < 8 ? 1 : 2) : q.length <= 5 ? 1 : 2, out = [];
  for (const [t, word] of index.vocab) {
    let d = distance(q, t, max);
    // Part of a longer name (「聖佳堂」 in 「聖家堂教堂內部」), or every second character of it (「聖堂」).
    if (d > max && t.length > q.length) for (let i = 0; i + q.length <= t.length && d > max; i++) d = distance(q, t.slice(i, i + q.length), max) + .3;
    if (d > max + .3 && !latin && t.length <= q.length + 2) { let k = 0; for (const c of t) if (c === q[k]) k++; if (k === q.length) d = 1; }
    if (d > max + .3) continue;
    if (!latin && q.length <= 2 && d > 0 && !(t.length > 2 && [...q].every(c => t.includes(c))) && t[0] !== q[0]) continue;
    let same = 0; for (const c of new Set(q)) if (t.includes(c)) same++;
    if (!same || (!latin && same < q.length / 2)) continue;
    out.push({ word, score: d / q.length - same / 100 + Math.abs(t.length - q.length) / 60 });
  }
  return uniq(out.sort((a, b) => a.score - b.score).map(x => x.word)).slice(0, limit);
}

// ---------- asking ----------
function lookup(index, words, { dates, city, hours }, ctx) {
  const at = s => Number(s.time.slice(0, 2)) + Number(s.time.slice(3, 5)) / 60;
  const inDay = s => (!dates || dates.includes(s.date)) && (!city || s.city === city) && (!hours || (!s.optional && at(s) >= hours[0] && at(s) < hours[1]));
  const every = fn => words.every(fn), any = words.length > 0;
  const single = words.some(w => w[0].t.length === 1);
  const strong = s => !(single && s.minor) && every(w => s.names.some(n => hits(n, w)) || hits(s.tags, w));
  const eats = s => every(w => hits(s.eatText, w) || s.names.some(n => hits(n, w)) || hits(s.tags, w)) && words.some(w => hits(s.eatText, w));

  // 1 · on the itinerary
  let plan = any ? index.stops.filter(s => inDay(s) && strong(s)) : dates || city ? index.stops.filter(s => inDay(s) && !s.minor) : [];
  const main = new Set(plan.filter(s => !s.minor).map(s => s.date));
  plan = plan.filter(s => !s.minor || !main.has(s.date));
  // 「聖家堂」 is the church; a restaurant with those words in its name comes later, under "also mentioned".
  const exact = plan.filter(s => !s.minor && words.some(w => w.some(x => s.heads.includes(x.t)))), aside = exact.length ? plan.filter(s => !exact.includes(s)) : [];
  if (exact.length) plan = exact;

  // 2 · the thing itself: wishes, the price list and everyday goods
  // One character (「水」) means the thing with that very name, when there is one.
  const goodsOf = list => list.filter(g => every(w => g.names.some(n => hits(n, w))));
  const only = list => { const same = single ? list.filter(g => words.every(w => g.names.includes(w[0].t))) : []; return same.length ? same : single && list.length && !list[0].w ? [] : list; };
  const goals = any ? index.goals.filter(g => every(w => g.names.some(n => hits(n, w)) || hits(g.tags, w) || (w[0].t.length > 1 && hits(g.note, w)))) : [];
  const things = any ? only(goodsOf(index.stuff)) : [], named = new Set(single && things.length ? [] : goodsOf(goals));
  // 「超市」「藥局」, or the name of a shop we go to, asks for that kind of shop.
  const asked = new Set();
  for (const w of words) for (const [k, list] of KIND_WORDS) if (list.some(x => x === w[0].t || (longEnough(w[0].t) && x.startsWith(w[0].t)))) asked.add(k);
  const kinds = new Set(asked);
  for (const g of things) g.kinds.forEach(k => kinds.add(k));
  // 「高第」 or 「飯店」 is a topic or a place, even if one of its wishes happens to be sold somewhere.
  const sold = [...named].filter(g => g.kinds.length), typed = sold.filter(g => words.every(w => g.names.some(n => find(n, w[0].t) >= 0)));
  if (!plan.length || (typed.length && sold.length * 2 >= named.size)) for (const g of sold) g.kinds.forEach(k => kinds.add(k));
  const until = things.length && things.every(t => t.until) ? things.map(t => t.until).sort().at(-1) : '';

  // 3 · days on which it can be bought or eaten
  const shown = new Set([...plan, ...aside]), reach = [];
  for (const s of any ? index.stops : []) {
    if (shown.has(s)) continue;
    let eat = eats(s) ? s.eat.filter(x => words.some(w => hits(flat(x.join('。')), w))) : [];
    if (eat.some(x => x[1])) eat = eat.filter(x => x[1]); // dishes from the guide before our own notes
    let sells = s.shop ? s.shop.kinds.filter(k => kinds.has(k)) : [];
    if ((SHUT[s.date] && !s.shop?.museum) || (until && s.date > until)) sells = [];
    const wish = !s.minor && s.key ? [...named].filter(g => g.w.place === s.key && !(single && g.w.quest) && (g.w.type === 'buy' || g.w.tags?.some(t => /美食|飲品|購物|伴手禮/.test(t)))).map(g => g.w.title) : [];
    if (eat.length || sells.length || wish.length) reach.push({ stop: s, eat: eat.slice(0, 3), kinds: sells, wish, note: sells.length ? s.shop.note || '' : '' });
  }
  const here = reach.filter(r => inDay(r.stop));
  const relaxed = !!(dates || city) && !here.length && !plan.length && reach.length > 0;
  // One place can fill several rows of a day (王宮, 聖家堂…): the first is enough.
  const once = new Set(), buy = (relaxed ? reach : here).filter(r => { const k = `${r.stop.date}${r.stop.key || r.stop.id}`; if (once.has(k)) return false; once.add(k); return true; });

  // 4 · achievements: about the thing, at the places found, or available in that kind of shop
  const spots = plan.filter(s => !s.minor && every(w => s.venueNames.some(n => hits(n, w)) || hits(s.tags, w)));
  const places = uniq(spots.flatMap(s => s.keys)), rank = new Map();
  const put = (g, r) => { if (!rank.has(g) || rank.get(g) > r) rank.set(g, r); };
  // 「特級初榨橄欖油」 is olive oil; 「橄欖油薄餅」 is a biscuit with olive oil in it.
  const itself = g => g.names[0] && words.every(w => w.some(x => g.names[0].endsWith(x.t) || g.names[0].startsWith(x.t + ' ')));
  for (const g of goals) if (named.has(g) || !(single && things.length)) put(g, named.has(g) ? (itself(g) ? 0 : .5) : 2);
  if (places.length && places.length <= (any ? 4 : 40)) for (const g of index.goals) if (places.includes(g.w.place)) put(g, 1);
  if (asked.size) for (const g of index.goals) if (g.kinds.some(k => asked.has(k))) put(g, 3);
  const sure = [...rank.values()].filter(r => r !== 2).length;
  if (sure) for (const [g, r] of [...rank]) if (r === 2) rank.delete(g); // it is only mentioned there, and there are better ones
  const cities = city ? [city] : dates ? uniq(index.stops.filter(s => dates.includes(s.date)).map(s => s.city)) : null;
  const done = id => !!ctx.done?.[id];
  const wishes = [...rank].filter(([g]) => !cities || !g.w.cities || g.w.cities.some(c => cities.includes(c)))
    .sort(([a, x], [b, y]) => done(a.w.id) - done(b.w.id) || x - y || (b.w.type === 'buy') - (a.w.type === 'buy') || (a.w.no || 999) - (b.w.no || 999)).map(([g, r]) => ({ ...g, rank: r, days: g.w.place ? uniq(index.stops.filter(s => s.keys.includes(g.w.place)).map(s => s.date)) : [] }));

  // 5 · everywhere else it is mentioned
  const seen = new Set([...plan, ...aside, ...buy.map(r => r.stop)]), long = words.filter(w => w[0].t.length > 1);
  const mention = !any || long.length < words.length ? [] : [...aside.map(s => ({ stop: s, text: '' })), ...index.stops.filter(s => inDay(s) && !seen.has(s)).map(s => {
    const line = s.more.find(m => words.some(w => hits(m.t, w)));
    return line && every(w => s.names.some(n => hits(n, w)) || s.more.some(m => hits(m.t, w))) ? { stop: s, text: line.s } : null;
  }).filter(Boolean)];
  const pick = list => any ? list.filter(x => every(w => x.names.some(n => hits(n, w)))) : [];
  return { plan, buy, relaxed, things, kinds: [...kinds], asked: [...asked], wishes, mention, talk: pick(index.talk), tickets: pick(index.passes).map(p => p.t) };
}

const md = dates => dates.length === 1 ? `${Number(dates[0].slice(5, 7))}/${Number(dates[0].slice(8))}` : '';
const found = r => r.plan.length + r.buy.length + r.wishes.length + r.things.length + r.talk.length + r.tickets.length + r.kinds.length;

export function search(index, raw, ctx = {}) {
  const today = ctx.today || index.days[0].date, text = cleanQuery(raw);
  const blank = { query: text, empty: true, plan: [], buy: [], wishes: [], mention: [], things: [], kinds: [], asked: [], talk: [], tickets: [], terms: [], suggest: [] };
  if (!flat(text)) return blank;
  const ask = (s, split) => {
    let rest = s, dates = null, city = null, hours = null;
    if (split) {
      const h = takeHours(rest); if (h) [hours, rest] = h;
      const d = takeDate(rest, index.days, today); if (d) [dates, rest] = d;
      const c = takeCity(rest); if (c) [city, rest] = c;
    }
    const parts = uniq(rest.split(/\s+/).map(flat)), whole = flat(rest);
    const run = list => { const words = list.map(w => spellings(w, index.known)); return { ...lookup(index, words, { dates, city, hours }, ctx), words, dates, city, hours }; };
    if (!parts.length) return dates || city ? run([]) : null;
    let r = parts.length > 1 ? run([whole]) : run(parts);
    if (parts.length > 1 && !found(r) && !r.mention.length) r = run(parts);
    return r;
  };
  const good = r => r && found(r);
  const asked = text.split(/[?？!！。，,、]+/).join(' ').trim();
  let r = null, weak = null, corrected = '', options = [];
  // As typed; then with the date and city taken out; then without the words around it (「我想買…要去哪裡」).
  const tries = [[asked, false], [asked, true]];
  const h = takeHours(asked), d = takeDate(h ? h[1] : asked, index.days, today), rest = (d ? d[1] : asked).replace(/\s+/g, ' ').trim(), core = strip(rest);
  const day = [d ? md(d[0]) : '', d && h ? HOURS.find(x => asked.includes(x[0]))[0].replace('今晚', '晚上') : ''].filter(Boolean).join(' ');
  if (core && core !== rest) { if (day) tries.push([`${day} ${core}`, true]); tries.push([core, true]); }
  else if (!core && rest && day) tries.push([/吃/.test(rest) ? `${day} 餐廳` : day, true]); // 「明天要去哪裡」「今天吃什麼」
  const dated = d || takeCity(asked);
  if (dated && flat(asked).length < 6) tries.shift(); // 「今天晚餐」 is about today; 「蘭布拉31號麵包店」 is a name
  for (const [s, split] of tries) {
    const x = ask(s, split); if (good(x) && (split || !dated || x.plan.length || x.wishes.length)) { r = x; break; }
    if (x?.mention.length && (split || !dated)) weak ||= x;
  }
  if (!r) {
    options = uniq([...suggest(index, asked), ...suggest(index, core || rest)]).slice(0, 5);
    if (!weak) for (const o of options) { const x = ask(o, false); if (good(x)) { r = x; corrected = o; break; } }
    r ||= weak;
  }
  if (!r) return { ...blank, empty: false, suggest: options };
  const last = index.days.at(-1).date, late = s => s.date < today || (s.date === today && ctx.now && s.end && s.end < ctx.now);
  const split = (list, of) => ({ next: list.filter(x => !late(of(x))), past: list.filter(x => late(of(x))) });
  return {
    ...r, query: text, empty: false, corrected, suggest: options.filter(o => o !== corrected), terms: uniq(r.words.flatMap(w => w.map(s => s.t))), hit: found(r) > 0,
    planNext: split(r.plan, s => s).next, planPast: split(r.plan, s => s).past, buyNext: split(r.buy, x => x.stop).next, buyPast: split(r.buy, x => x.stop).past,
    shut: r.kinds.some(k => !['football'].includes(k)) ? Object.entries(SHUT).filter(([d]) => d >= today && d <= last).map(([date, name]) => ({ date, name })) : [], over: today > last,
  };
}
export { KINDS };
