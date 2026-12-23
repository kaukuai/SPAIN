import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldLayout, BLOCKS, insideBlock, doorPoint } from '../app/world/layout.js';
import { NavGrid } from '../app/world/nav.js';
import { dailyMapPlaces, venueKey } from '../app/map-data.js';
import { allWishes, emptyWishState, levelFor, score, badges, pickGacha, makeCustom, wishesForPlace, validWishData } from '../app/wishlist.js';

const trip = JSON.parse(readFileSync(new URL('../app/data/share.json', import.meta.url)));
const wishData = JSON.parse(readFileSync(new URL('../app/data/wishlist.json', import.meta.url)));
const layout = worldLayout();

test('every itinerary venue has a building on its city island', () => {
  for (const day of trip.days) {
    for (const event of day.events) for (const option of event.mealOptions?.length ? event.mealOptions : [event]) {
      const key = venueKey(option.venue || event.venue);
      if (!key) continue;
      const item = layout.byKey.get(key);
      assert.ok(item, `missing world building for ${key}`);
      assert.ok(insideBlock(BLOCKS[item.city], item.x, item.z), `${key} outside its island`);
    }
    for (const stop of day.optionalStops || []) assert.ok(layout.byKey.get(venueKey(stop.venue)), venueKey(stop.venue));
  }
});

test('daily quest stops all exist in the world', () => {
  for (const day of trip.days) {
    const stops = dailyMapPlaces(day).filter(s => layout.byKey.has(s.key));
    assert.ok(stops.length > 0, `no quest stops on ${day.date}`);
  }
});

test('buildings on the same island do not overlap and doors stay on land', () => {
  for (const id of Object.keys(BLOCKS)) {
    const list = layout.items.filter(i => i.city === id);
    for (let i = 0; i < list.length; i++) {
      assert.ok(insideBlock(BLOCKS[id], doorPoint(list[i]).x, doorPoint(list[i]).z), `${list[i].key} door in the sea`);
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.r + b.r, `${a.key} overlaps ${b.key}`);
      }
    }
  }
});

test('wishlist data is valid, unique and linked places exist', () => {
  assert.ok(validWishData(wishData));
  const ids = new Set();
  for (const item of wishData.items) {
    assert.ok(!ids.has(item.id), item.id); ids.add(item.id);
    if (item.place) assert.ok(layout.byKey.has(item.place), `wish ${item.id} links unknown place ${item.place}`);
  }
});

test('wishlist scoring, levels, badges and gacha', () => {
  const state = emptyWishState();
  const items = allWishes(wishData, state);
  assert.equal(score(items, state).xp, 0);
  assert.equal(levelFor(0).level, 1);
  state.done['bcn-grapes'] = 1; state.done['mad-chocolate'] = 2;
  assert.equal(score(items, state).xp, 30);
  assert.equal(levelFor(30).level, 2);
  const got = badges(items, state).filter(b => b.got).map(b => b.id);
  assert.ok(got.includes('first') && got.includes('nye'));
  const pick = pickGacha(items, state, 'madrid', () => 0);
  assert.ok(pick && !state.done[pick.id]);
  const custom = makeCustom({ title: ' 看足球賽 ', type: 'do', city: 'barcelona', emoji: '⚽' }, 1000);
  assert.equal(custom.title, '看足球賽');
  state.custom.push(custom); state.hidden.push('buy-zara');
  const merged = allWishes(wishData, state);
  assert.ok(merged.some(i => i.id === custom.id && i.custom));
  assert.ok(!merged.some(i => i.id === 'buy-zara'));
  assert.ok(wishesForPlace(merged, 'barcelona|souvenir').every(i => i.type === 'buy'));
  assert.throws(() => makeCustom({ title: '  ' }));
});

test('holyman 100-item list is complete, numbered and filterable', async () => {
  const { filterWishes, dailyPicks, inCity, CATEGORIES } = await import('../app/wishlist.js');
  const state = emptyWishState();
  const items = allWishes(wishData, state);
  const numbered = items.filter(i => i.no).sort((a, b) => a.no - b.no);
  assert.equal(numbered.length, 100);
  assert.deepEqual(numbered.map(i => i.no), Array.from({ length: 100 }, (_, i) => i + 1));
  for (const i of items) assert.ok(i.cities.length >= 1 && i.cities.every(c => ['madrid', 'sevilla', 'granada', 'barcelona'].includes(c)), i.id);
  // overlapping old recommendations keep their ids so stamps survive
  for (const id of ['mad-chocolate', 'bcn-grapes', 'svq-flamenco', 'buy-violetas']) assert.ok(numbered.some(i => i.id === id), id);
  const zara = filterWishes(items, state, { q: 'zara' });
  assert.ok(zara.some(i => i.no === 4) && zara.some(i => i.no === 45));
  const bcnFood = filterWishes(items, state, { city: 'barcelona', cat: '美食' });
  assert.ok(bcnFood.length > 5 && bcnFood.every(i => inCity(i, 'barcelona') && i.tags.includes('美食')));
  assert.ok(filterWishes(items, state, { cat: '伴手禮' }).every(i => i.type === 'buy'));
  assert.ok(CATEGORIES.length > 5);
  const picks = dailyPicks(items, state, 'granada', '2026-12-28');
  assert.equal(picks.length, 3);
  assert.deepEqual(picks, dailyPicks(items, state, 'granada', '2026-12-28'), 'daily picks are stable for the same day');
  state.done[picks[0].id] = 1;
  assert.ok(!dailyPicks(items, state, 'granada', '2026-12-28').some(i => i.id === picks[0].id));
});

test('Shanghai is its own island and every city change uses a real connection', () => {
  const { byKey, connectors, items } = worldLayout();
  assert.equal(new Set(items.map(i => i.key)).size, items.length, 'no building is built twice');
  assert.equal(byKey.get('transport|pvg').city, 'sha');
  assert.equal(byKey.get('transport|tpe').city, 'tpe');
  const linked = (a, b) => connectors.find(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
  for (const [a, b] of [['tpe', 'sha'], ['sha', 'madrid'], ['barcelona', 'sha'], ['granada', 'barcelona']]) assert.equal(linked(a, b)?.mode, 'plane', `${a}-${b} is a flight`);
  assert.equal(linked('madrid', 'sevilla').mode, 'train');
  assert.equal(linked('sevilla', 'granada').mode, 'bus');
  // islands and islets of different cities never touch
  const blocks = Object.values(BLOCKS);
  for (const a of blocks) for (const b of blocks) if (a !== b) for (const p of [...a.poly, ...a.islets.flatMap(i => Array.from({ length: 16 }, (_, k) => ({ x: i.x + Math.cos(k * .3927) * i.r, z: i.z + Math.sin(k * .3927) * i.r })))]) assert.ok(!insideBlock(b, p.x, p.z), `${a.id} touches ${b.id}`);
});

test('walking between any two stops of a city never crosses the sea', () => {
  const { items } = worldLayout();
  for (const block of Object.values(BLOCKS)) {
    const nav = new NavGrid(block, (x, z) => insideBlock(block, x, z, .9));
    const its = items.filter(i => i.city === block.id);
    for (const it of its) nav.blockCircle(it.x, it.z, it.r * .8, true);
    for (const it of its) { const d = doorPoint(it); nav.unblockCircle(d.x, d.z, 1); }
    const hub = its.find(i => !i.satellite) || its[0], start = doorPoint(hub);
    for (const it of its) {
      if (it === hub) continue;
      const d = doorPoint(it), path = [start, ...nav.find(start.x, start.z, d.x, d.z)];
      assert.ok(path.length > 1, `${it.key} can be reached on foot`);
      for (let i = 0; i + 1 < path.length; i++) for (let k = 0; k <= 20; k++) {
        const x = path[i].x + (path[i + 1].x - path[i].x) * k / 20, z = path[i].z + (path[i + 1].z - path[i].z) * k / 20;
        assert.ok(insideBlock(block, x, z), `walk to ${it.key} stays on land`);
      }
    }
    // a click in open water is refused instead of answered with a straight line over it
    assert.ok(nav.find(start.x, start.z, block.cx + 500, block.cz).every(p => insideBlock(block, p.x, p.z)));
  }
});
