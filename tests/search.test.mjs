import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildIndex, search, suggest, flat, highlight, cleanQuery } from '../app/search.js';
import { ALIASES, KINDS, SHOPS, STUFF, WISH_KINDS } from '../app/search-data.js';
import { allWishes, emptyWishState } from '../app/wishlist.js';
import { guideQuests } from '../app/place-guide.js';
import { cpWishes } from '../app/cp-data.js';
import { PHRASES } from '../app/tools.js';
import { venueKey } from '../app/map-data.js';
import { places } from '../app/map-places.js';

const json = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const trip = await json('../app/data/share.json'), wishlist = await json('../app/data/wishlist.json');
const wishes = allWishes({ items: [...wishlist.items, ...guideQuests(), ...cpWishes()] }, emptyWishState());
const index = buildIndex({ days: trip.days, tickets: [{ id: 'K01', title: '聖家堂塔樓票', date: '2026-12-30' }], wishes, phrases: PHRASES });
const ask = (q, today = '2026-12-30', done = {}) => search(index, q, { today, now: Date.parse(`${today}T12:00:00+01:00`), done });
const all = r => [...r.planNext, ...r.planPast], buys = r => [...r.buyNext, ...r.buyPast];
const dates = list => [...new Set(list.map(s => s.date || s.stop.date))];
const names = r => r.wishes.map(g => g.w.title).join('\n');

test('a place name gives the day it is planned, whatever name is typed', () => {
  for (const q of ['家樂福', 'Carrefour', 'carrefour market', '家樂', '哪一天去家樂福', '家樂福是哪一天？', '家樂福 超市']) {
    const r = ask(q); assert.equal(all(r)[0]?.id, 'event-d29-carrefour', q); assert.deepEqual(dates(all(r)), ['2026-12-29'], q);
  }
  assert.deepEqual(dates(all(ask('桂爾宮'))), ['2027-01-02']);
  assert.equal(all(ask('奎爾宮'))[0].key, 'barcelona|Palau Güell');
  for (const q of ['巴特婁之家', 'casa batllo', '巴特略']) assert.equal(all(ask(q))[0].date, '2026-12-29', q);
  assert.equal(all(ask('哪一天去畢卡索美術館'))[0].date, '2027-01-02');
  // The church itself, not the restaurants named after it; those are still listed further down.
  const church = ask('聖家堂'); assert.ok(all(church).every(s => s.key === 'barcelona|Basílica de la Sagrada Família'));
  assert.ok(church.mention.some(m => /Puertecillo/.test(m.stop.title))); assert.equal(church.tickets[0].id, 'K01');
});

test('typing errors still lead to the right place', () => {
  for (const [q, want] of [['家樂褔', '家樂福'], ['carrefor', 'carrefour'], ['橄覽油', '橄欖油'], ['聖家唐', '聖家堂'], ['聖堂', '聖家堂'], ['batlo', 'Batlló'], ['火退', '火腿']]) assert.equal(ask(q).corrected, want, q);
  assert.equal(ask('家樂福').corrected, '');
  const none = ask('恐龍'); assert.equal(none.plan.length + none.wishes.length, 0); assert.ok(!('planNext' in none)); assert.deepEqual(suggest(index, '恐龍'), []);
});

test('something to buy gives the days with a shop that has it, and what it completes', () => {
  for (const q of ['橄欖油', 'aceite de oliva', '我想買橄欖油要去哪裡', '橄欖油哪裡買']) {
    const r = ask(q); assert.deepEqual(dates(buys(r)).sort(), ['2026-12-24', '2026-12-29', '2026-12-30'], q);
    assert.match(names(r), /特級初榨橄欖油/); assert.match(r.wishes[0].w.title, /橄欖油$/, q); assert.ok(r.kinds.includes('super'));
  }
  const ham = ask('火腿'); assert.ok(ham.buyNext.some(b => b.stop.key === 'barcelona|Mercat de la Boqueria' && b.eat.length)); assert.match(names(ham), /伊比利/);
  for (const q of ['杏仁糖', '牛軋糖', 'turron']) { const r = ask(q); assert.match(names(r), /杜隆/); assert.ok(r.kinds.includes('super'), q); }
  const drug = ask('感冒藥'); assert.deepEqual(drug.kinds, ['pharmacy']); assert.equal(drug.things[0].es, 'Paracetamol, ibuprofeno');
  const paella = ask('海鮮飯'); assert.ok(paella.buyNext.some(b => b.stop.key === 'barcelona|7 Portes')); assert.match(names(paella), /米飯料理/);
  // A supermarket is what 家樂福 is: other days for shopping, and what can be ticked off there.
  const shop = ask('家樂福'); assert.ok(shop.asked.includes('super')); assert.ok(shop.buyNext.some(b => b.stop.date === '2026-12-30')); assert.match(names(shop), /橄欖油/);
});

test('shops are not offered on days when they are shut, nor after the day something is for', () => {
  for (const q of ['衣服', '鞋', '藥妝', '感冒藥']) assert.ok(!dates(buys(ask(q, '2026-12-23'))).some(d => ['2026-12-25', '2027-01-01'].includes(d)), q);
  assert.ok(dates(buys(ask('磁鐵'))).includes('2027-01-01')); // the shop inside 米拉之家 keeps the house's hours
  assert.ok(ask('橄欖油').shut.some(x => x.date === '2027-01-01'));
  assert.ok(buys(ask('葡萄')).every(b => b.stop.date <= '2026-12-31'));
});

test('dates and cities narrow the answer', () => {
  assert.deepEqual(dates(all(ask('今天晚餐'))), ['2026-12-30']); assert.ok(all(ask('今天晚餐')).every(s => /晚餐/.test(s.title)));
  assert.deepEqual(dates(all(ask('明天'))), ['2026-12-31']); assert.deepEqual(dates(all(ask('1/1 晚餐'))), ['2027-01-01']); assert.deepEqual(dates(all(ask('1月2日'))), ['2027-01-02']); assert.deepEqual(dates(all(ask('週六早餐', '2027-01-01'))).sort(), ['2026-12-26', '2027-01-02']);
  assert.ok(buys(ask('馬德里 火腿')).every(b => b.stop.city === 'madrid')); assert.ok(buys(ask('巴塞隆納火腿')).every(b => b.stop.city === 'barcelona'));
  // Whole sentences, and part of a day.
  assert.deepEqual(dates(all(ask('明天要去哪裡'))), ['2026-12-31']); assert.ok(all(ask('今天吃什麼')).every(s => s.date === '2026-12-30' && s.kind === 'dining')); assert.match(names(ask('給媽媽的禮物')), /摺扇/);
  for (const q of ['12/31晚上', '明天晚上']) assert.ok(all(ask(q)).length && all(ask(q)).every(s => s.date === '2026-12-31' && s.time >= '18:00'), q);
  assert.ok(all(ask('今晚')).every(s => s.date === '2026-12-30' && s.time >= '18:00'));
  const other = ask('12/31 橄欖油'); assert.ok(other.relaxed); assert.ok(other.buyNext.length); // nothing that day: other days instead of an empty page
});

test('days still to come are listed apart from the ones that are over', () => {
  const r = ask('起司蛋糕'); assert.deepEqual(r.planNext.map(s => s.date), ['2027-01-02']); assert.ok(r.planPast.every(s => s.date < '2026-12-30'));
  assert.equal(ask('家樂福', '2026-12-23').planNext.length, 1); assert.equal(ask('橄欖油', '2027-01-10').over, true);
});

test('finished achievements go to the end', () => {
  const first = ask('橄欖油').wishes[0].w.id, r = ask('橄欖油', '2026-12-30', { [first]: 1 });
  assert.equal(r.wishes.at(-1).w.id, first);
});

test('unrelated results stay out', () => {
  assert.equal(ask('高第').kinds.length, 0); assert.equal(ask('飯店').kinds.length, 0); // topics and places, not goods
  assert.ok(!all(ask('bar')).some(s => /Barcelona/.test(s.title))); // a whole word is not the start of another
  assert.ok(!/人間樂園|普拉多/.test(names(ask('咖啡'))));
  assert.ok(ask('').empty); assert.ok(ask('ㄐㄧㄚ').empty); assert.equal(cleanQuery('家樂ㄈㄨˊ'), '家樂'); // half-typed 注音
  assert.equal(ask('退稅').talk[0].zh, '可以幫我辦退稅嗎？');
});

test('highlighting points at the original letters, accents and spaces included', () => {
  const t = '巴特略之家（Casa Batlló）'; assert.deepEqual(highlight(t, ['casa batllo']).map(([a, b]) => t.slice(a, b)), ['Casa Batlló']);
  assert.equal(flat(' El Corte  Inglés！臺灣 '), 'el corte ingles台灣');
});

test('the shop tables refer to stops, shop kinds and wishes that exist', () => {
  const keys = new Set(trip.days.flatMap(d => [...d.events.flatMap(e => [e.venue, ...(e.mealOptions || []).map(o => o.venue)]), ...(d.optionalStops || []).map(s => s.venue)]).filter(Boolean).map(venueKey));
  for (const [key, s] of Object.entries(SHOPS)) { assert.ok(keys.has(key), key); for (const k of s.kinds) assert.ok(KINDS[k], k); }
  for (const [id, kinds] of Object.entries(WISH_KINDS)) { assert.ok(wishes.some(w => w.id === id), id); for (const k of kinds) assert.ok(KINDS[k], k); }
  for (const s of STUFF) for (const k of s[3]) assert.ok(KINDS[k], k);
  for (const g of ALIASES) assert.equal(new Set(g.map(flat)).size, g.map(flat).length, g[0]);
  for (const key of keys) assert.ok(places[key], `no map place for ${key}`);
});

test('every place, dish and wish can be found by its own name', () => {
  for (const s of index.stops) if (!s.minor) { const r = ask(s.title); assert.ok(all(r).some(x => x.id === s.id && x.title === s.title), s.title); }
  for (const g of index.goals) assert.ok(ask(g.w.title).wishes.some(x => x.w.id === g.w.id), g.w.title);
});
