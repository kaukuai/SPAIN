import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CP_ITEMS, CP_CATS, CP_RATE, cpCalc, cpWishes } from '../app/cp-data.js';
import { CP_PHOTOS } from '../app/cp-photos.js';
import { cpFilter, cpStats } from '../app/cp.js';
import { allWishes, badges, dailyPicks, emptyWishState } from '../app/wishlist.js';

const wishlist = JSON.parse(readFileSync(new URL('../app/data/wishlist.json', import.meta.url)));

test('the 30 items from the team sheet are all there, with the sheet prices', () => {
  const sheet = CP_ITEMS.filter(i => !i.est);
  assert.equal(sheet.length, 30);
  assert.deepEqual(sheet.map(i => i.no), Array.from({ length: 30 }, (_, k) => k + 1));
  const jamon = CP_ITEMS.find(i => i.id === 'cp-01');
  assert.deepEqual([jamon.eur, jamon.twd, jamon.bring], [[4, 9], [650, 1400], 'no']);
  const saffron = CP_ITEMS.find(i => i.id === 'cp-28');
  assert.deepEqual([saffron.eur, saffron.twd, saffron.bring], [[4, 7], [550, 700], 'yes']);
  assert.equal(CP_RATE, 35.8);
});

test('every item is complete, has a valid category and a bundled photo with credits', () => {
  const cats = new Set(CP_CATS.map(c => c[0]));
  assert.ok(CP_ITEMS.length >= 45);
  assert.equal(new Set(CP_ITEMS.map(i => i.id)).size, CP_ITEMS.length);
  for (const i of CP_ITEMS) {
    assert.ok(cats.has(i.cat), i.id);
    assert.ok(i.zh && i.es && i.spec && i.tip && i.where, i.id);
    assert.ok(i.eur[0] > 0 && i.eur[1] >= i.eur[0] && i.twd[1] >= i.twd[0], i.id);
    assert.ok(['yes', 'no'].includes(i.bring), i.id);
    assert.ok(existsSync(new URL(`../app/${i.img}`, import.meta.url)), `${i.id} photo missing`);
    assert.ok(CP_PHOTOS[i.id]?.by && CP_PHOTOS[i.id]?.license, `${i.id} photo credit missing`);
  }
});

test('pork, poultry and fresh food are never marked as bring-back', () => {
  for (const id of ['cp-01', 'cp-02', 'cp-03', 'cp-04', 'cp-05', 'cp-06', 'cp-07', 'cp-08', 'cp-09', 'cp-30']) assert.equal(CP_ITEMS.find(i => i.id === id).bring, 'no', id);
});

test('price maths: average, ratio and saving follow the sheet formula', () => {
  const c = cpCalc(CP_ITEMS.find(i => i.id === 'cp-13'), 35.8); // burrata €2–2.5 vs NT$280–450
  assert.equal(c.es, Math.round(2.25 * 35.8));
  assert.equal(c.twd, 365);
  assert.equal(c.ratio, Math.round((365 / (2.25 * 35.8)) * 10) / 10);
  assert.equal(c.save, 365 - Math.round(2.25 * 35.8));
});

test('filters, sorting and savings meter', () => {
  const s = emptyWishState();
  const back = cpFilter(CP_ITEMS, s, { cpBring: 'yes' });
  assert.ok(back.length > 0 && back.every(i => i.bring === 'yes'));
  const sorted = cpFilter(CP_ITEMS, s, { cpSort: 'ratio' });
  for (let k = 1; k < sorted.length; k++) assert.ok(cpCalc(sorted[k - 1]).ratio >= cpCalc(sorted[k]).ratio);
  assert.equal(cpFilter(CP_ITEMS, s, { cpq: 'turrón' }).length >= 2, true);
  const done = { ...s, done: { 'cp-01': 1, 'cp-13': 1 } };
  const st = cpStats(done);
  assert.equal(st.done, 2);
  assert.equal(st.saved, cpCalc(CP_ITEMS[0]).save + cpCalc(CP_ITEMS[12]).save);
});

test('CP items join stamps and badges but stay out of the 100 list, daily picks and city badges', () => {
  const base = allWishes({ items: wishlist.items }, emptyWishState());
  const merged = allWishes({ items: [...wishlist.items, ...cpWishes()] }, emptyWishState());
  const s = emptyWishState();
  assert.deepEqual(dailyPicks(merged, s, 'madrid', '2026-12-25').map(i => i.id), dailyPicks(base, s, 'madrid', '2026-12-25').map(i => i.id));
  const cityDesc = list => badges(list, s).filter(b => b.id.startsWith('city-')).map(b => b.desc);
  assert.deepEqual(cityDesc(merged), cityDesc(base));
  const ten = { ...s, done: Object.fromEntries(CP_ITEMS.slice(0, 10).map(i => [i.id, 1])) };
  assert.ok(badges(merged, ten).find(b => b.id === 'cp10').got);
  const all = { ...s, done: Object.fromEntries(CP_ITEMS.map(i => [i.id, 1])) };
  assert.ok(badges(merged, all).find(b => b.id === 'cp-ticket').got);
});
