import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AWARDS, LEGS, MAX_MEDIA, MOMENTS, PER_CITY, autoPick, awardOf, finishTime, recapContent, rewards, scoreTrip, teamTitle, timeline, tripStats, visited } from '../app/finale.js';
import { BAR, BEAT, adtsFrames, muxMp4, soundtrack } from '../app/mp4.js';
import { emptyWishState } from '../app/wishlist.js';
import { guideQuests } from '../app/place-guide.js';
import { cpWishes } from '../app/cp-data.js';
import { venueKey } from '../app/map-data.js';
import { PARTY } from '../app/world/team.js';

const json = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const { days } = await json('../app/data/share.json'), wishlist = await json('../app/data/wishlist.json'), base = { ...wishlist, items: [...wishlist.items, ...guideQuests(), ...cpWishes()] };
const at = iso => Date.parse(iso), home = at('2027-01-03T10:20:00+01:00');
const photo = (id, m, more = {}) => ({ id, kind: 'photo', key: m.key, city: m.city, place: m.text, date: m.date, at: at(m.at), created: 1, text: '', ...more });
const stats = (now, { done = 0, memories = [], world } = {}) => { const wishState = emptyWishState(); base.items.slice(0, done).forEach((x, i) => { wishState.done[x.id] = 1000 + i; }); return tripStats({ days, now, base, wishState, memories, world }); };

test('the chest opens when the plane home leaves Barcelona', () => {
  assert.equal(finishTime(days), home);
  assert.equal(stats(home - 60000).ended, false);
  const s = stats(home); assert.equal(s.ended, true); assert.equal(s.days, 13); assert.deepEqual(s.cities, ['madrid', 'sevilla', 'granada', 'barcelona']); assert.equal(s.legs.length, LEGS.length);
  assert.ok(s.km > 21000 && s.km < 24000, `${s.km} km`);
});
test('before and during the trip only what has happened counts', () => {
  const before = stats(at('2026-12-20T12:00:00+01:00')); assert.deepEqual([before.days, before.km, before.cities.length, before.sights.length, before.meals.length], [0, 0, 0, 0, 0]);
  const mid = stats(at('2026-12-28T12:00:00+01:00')); assert.deepEqual(mid.cities, ['madrid', 'sevilla', 'granada']); assert.equal(mid.days, 6);
  assert.ok(mid.sights.length > 5 && mid.sights.length < stats(home).sights.length);
  assert.ok(mid.sights.every(s => s.city !== 'barcelona'));
});
test('places are counted once, and optional or conditional ones not at all', () => {
  const { sights, meals } = visited(days, Infinity); assert.equal(new Set(sights.map(s => s.key)).size, sights.length);
  const maybe = new Set(days.flatMap(d => d.events).filter(e => e.conditional && e.venue).map(e => e.id)); assert.ok(meals.length >= 15 && sights.length >= 25); assert.ok(maybe.size > 0);
  for (const key of ['madrid|Museo del Prado', 'barcelona|Basílica de la Sagrada Família', 'granada|Alhambra / Palacios Nazaríes', 'barcelona|Palau Güell']) assert.ok(sights.some(s => s.key === key), key);
});
test('score, grade, title and rewards', () => {
  const plain = scoreTrip(stats(home)); assert.equal(plain.grade, 'A'); assert.equal(plain.total, plain.parts.reduce((n, p) => n + p.got, 0)); assert.equal(plain.parts.reduce((n, p) => n + p.max, 0), 1000);
  const memories = Array.from({ length: 30 }, (_, i) => photo(`p${i}`, MOMENTS[i % MOMENTS.length])), full = scoreTrip(stats(home, { done: base.items.length, memories, world: { coins: 60, stamps: ['madrid', 'sevilla', 'granada', 'barcelona'] } }));
  assert.equal(full.grade, 'SS'); assert.ok(full.total <= 1000 && full.parts.every(p => p.got <= p.max));
  assert.ok(scoreTrip(stats(at('2026-12-25T12:00:00+01:00'))).total < 420);
  assert.ok(teamTitle(stats(home)).length > 3); assert.notEqual(teamTitle(stats(home, { memories })), teamTitle(stats(home)));
  assert.deepEqual(rewards(plain).map(r => r.id), ['trophy', 'hat', 'coins', 'fireworks']); assert.match(rewards(plain)[2].name, new RegExp(`${plain.coins}`));
  for (const m of PARTY) { assert.ok(AWARDS[m.id].length > 1, m.id); assert.equal(awardOf(m.id, {}), AWARDS[m.id][0]); assert.equal(awardOf(m.id, { [m.id]: '  超長的獎項名字會被切掉喔喔喔 ' }).length, 10); }
});
test('every classic moment is a real stop of the plan on that day', () => {
  for (const m of MOMENTS) {
    const day = days.find(d => d.date === m.date), list = day.events.filter(e => [e.venue, ...(e.mealOptions || []).map(o => o.venue)].some(v => v && venueKey(v) === m.key));
    assert.ok(list.length, `${m.date} ${m.key}`);
    assert.ok(list.some(e => Date.parse(e.start) <= at(m.at) && at(m.at) <= Date.parse(e.end) + 30 * 60000), `${m.text} ${m.at}: ${list.map(e => e.start)}`);
  }
});
test('photos: one per place first, never too many, people decide in the end', () => {
  const m = MOMENTS.filter(x => x.city === 'madrid'), list = [...Array.from({ length: 9 }, (_, i) => photo(`a${i}`, m[0], { created: i })), photo('b', m[2]), photo('c', m[4], { text: '好吃' }), { ...photo('n', m[1]), kind: 'note' }];
  const auto = autoPick(list, 'madrid', 4).map(x => x.id); assert.equal(auto.length, 4); for (const id of ['a0', 'b', 'c']) assert.ok(auto.includes(id), id); assert.ok(!auto.includes('n'));
  const s = stats(home, { memories: list }), own = recapContent(s, list, { media: ['a3', 'b'] }), madrid = own.cities[0].slots;
  assert.deepEqual(madrid.filter(x => x.kind !== 'moment').map(x => x.item.id), ['a3', 'b']); assert.equal(madrid.length, PER_CITY.madrid); assert.ok(!madrid.some(x => x.kind === 'moment' && x.item.key === m[0].key), 'no drawing of a place that has a photo');
  const off = recapContent(s, [], { off: MOMENTS.map(x => x.id) }); assert.equal(off.cities.length, 0);
  assert.ok(Object.values(PER_CITY).reduce((a, b) => a + b) <= MAX_MEDIA);
});
test('the film always fills whole musical phrases', () => {
  const note = { ...photo('n', MOMENTS[3], { text: '今天大家都走到腳痛，可是好開心。' }), kind: 'note' }, all = MOMENTS.map((m, i) => photo(`p${i}`, m, i % 4 ? {} : { kind: 'video' }));
  for (let n = 0; n <= all.length; n++) for (const now of [home, at('2026-12-25T12:00:00+01:00')]) for (const notes of [[], [note]]) {
    const memories = [...all.slice(0, n), ...notes], s = stats(now, { memories }), line = timeline(recapContent(s, memories, { media: all.slice(0, n).map(x => x.id) }));
    assert.equal(Number.isInteger(line.phrases), true); assert.equal(line.beats, 8 + 20 + 16 * line.phrases); let t = 0; for (const x of line.scenes) { assert.equal(x.at, t); t += x.beats; if (x.lens) assert.ok(x.lens.every(l => l >= 2)); } assert.equal(t, line.beats);
  }
  const empty = timeline(recapContent(stats(home), [], { off: MOMENTS.map(x => x.id) })); assert.equal(empty.beats, 28 + 16 * empty.phrases);
});
test('the soundtrack is cut on the frame, exactly as long as the film', async () => {
  const a = adtsFrames(new Uint8Array(await readFile(new URL('../app/audio/recap.aac', import.meta.url)))); assert.equal(a.rate, 48000); assert.equal(a.channels, 2); assert.deepEqual(a.config, [0x11, 0x90]);
  for (const phrases of [1, 3, 4, 7, 9]) { const f = soundtrack(a.frames, phrases), seconds = (28 + 16 * phrases) * BEAT; assert.ok(f.length - 1 >= (7 + 4 * phrases) * BAR, `${phrases}`); assert.ok(f.length - (7 + 4 * phrases) * BAR < 6); assert.ok(seconds < (f.length - 1) * 1024 / 48000 + 1e-6); }
  assert.throws(() => adtsFrames(new Uint8Array(20)));
});
test('MP4: index first, every sample where the index says it is', () => {
  const sample = (n, v) => new Uint8Array(n).fill(v), pts = [0, 2, 1, 3, 4, 6, 5, 7]; // two pictures handed over early
  const parts = muxMp4({ video: { width: 720, height: 1280, fps: 4, avcC: [1, 2, 3], samples: pts.map((p, i) => ({ data: sample(10 + i, p), key: i % 4 === 0, pts: p })) }, audio: { config: [0x11, 0x90], channels: 2, rate: 48000, samples: Array.from({ length: 200 }, (_, i) => sample(5 + i % 3, 100 + i % 50)) }, seconds: 2 });
  const file = Buffer.concat(parts.map(p => Buffer.from(p))), boxes = (from, to) => { const out = {}; while (from < to) { const n = file.readUInt32BE(from), name = file.toString('latin1', from + 4, from + 8); (out[name] ||= []).push([from + 8, from + n]); from += n; } return out; };
  const top = boxes(0, file.length); assert.deepEqual(Object.keys(top), ['ftyp', 'moov', 'mdat']); const moov = boxes(...top.moov[0]); assert.equal(moov.trak.length, 2); assert.equal(file.readUInt32BE(moov.mvhd[0][0] + 16), 2000);
  const read = ([a]) => { const t = boxes(...[moov.trak[a]][0]), s = boxes(...boxes(...boxes(...t.mdia[0]).minf[0]).stbl[0]), list = (name, skip, w) => { const [f] = s[name][0], n = file.readUInt32BE(f + skip); return Array.from({ length: n * w }, (_, i) => file.readUInt32BE(f + skip + 4 + i * 4)); }; return { sizes: list('stsz', 8, 1), chunks: list('stco', 4, 1), map: list('stsc', 4, 3), ctts: s.ctts && list('ctts', 4, 2), sync: s.stss && list('stss', 4, 1) }; };
  const check = (t, value) => { let n = 0; t.chunks.forEach((pos, c) => { let per = 0; for (let i = 0; i < t.map.length; i += 3) if (t.map[i] <= c + 1) per = t.map[i + 1]; for (let k = 0; k < per; k++) { assert.equal(file[pos], value(n), `sample ${n}`); assert.equal(file[pos + t.sizes[n] - 1], value(n)); pos += t.sizes[n++]; } }); assert.equal(n, t.sizes.length); return n; };
  const v = read([0]), a = read([1]); assert.equal(check(v, i => pts[i]), 8); assert.deepEqual(v.sync, [1, 5]); check(a, i => 100 + i % 50); assert.equal(a.sizes.length, Math.ceil(2 * 48000 / 1024) + 2);
  const shift = []; for (let i = 0; i < v.ctts.length; i += 2) for (let k = 0; k < v.ctts[i]; k++) shift.push(v.ctts[i + 1] / 512); assert.deepEqual(shift.map((o, i) => o + i - 1), pts, 'decode order plus offset gives the real order');
  const only = muxMp4({ audio: { config: [0x11, 0x90], channels: 2, rate: 48000, samples: [sample(9, 1)] }, seconds: 1 }); assert.equal(Buffer.from(only[0]).toString('latin1', 8, 12), 'isom');
});
