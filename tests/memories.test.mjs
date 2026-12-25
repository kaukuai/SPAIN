import test from 'node:test';
import assert from 'node:assert/strict';
import { makeZip, readZip, crc32 } from '../app/zip.js';
import { exifDate, videoTaken, pickDate, byDay, tourStops, countText, backupParts, backupLayout, cleanItem, albumHtml } from '../app/memories.js';

const item = (id, more = {}) => ({ id: `item-${id}`, kind: 'photo', key: 'sevilla|Catedral', place: '塞維亞主教座堂', city: 'sevilla', date: '2026-12-27', at: 0, created: 0, updated: 1, text: '', who: '', size: 100, type: 'image/jpeg', ...more });

test('the backup ZIP survives a round trip, with Chinese file names and binary content', async () => {
  assert.equal(await crc32(new Blob(['123456789'])), 0xcbf43926);
  const bytes = new Uint8Array(5e6).map((_, i) => i * 7);
  const zip = await makeZip([{ name: '12-27 主教座堂/001.jpg', blob: new Blob([bytes]) }, { name: 'memories.json', text: '{"a":"回憶"}' }]);
  const back = await readZip(zip);
  assert.deepEqual([...back.keys()], ['12-27 主教座堂/001.jpg', 'memories.json']);
  assert.deepEqual(new Uint8Array(await back.get('12-27 主教座堂/001.jpg').arrayBuffer()), bytes);
  assert.equal(await back.get('memories.json').text(), '{"a":"回憶"}');
  await assert.rejects(readZip(new Blob(['not a zip at all'])), /不是回憶備份檔/);
  await assert.rejects(readZip(zip.slice(3000)), /不是回憶備份檔/);
});
test('the time a photo was taken comes from its EXIF block', () => {
  const build = le => {
    const b = new ArrayBuffer(120), v = new DataView(b), t = 12;
    v.setUint16(0, 0xffd8); v.setUint16(2, 0xffe1); v.setUint16(4, 100); v.setUint32(6, 0x45786966);
    v.setUint16(t, le ? 0x4949 : 0x4d4d); v.setUint16(t + 2, 42, le); v.setUint32(t + 4, 8, le);
    v.setUint16(t + 8, 1, le); v.setUint16(t + 10, 0x8769, le); v.setUint16(t + 12, 4, le); v.setUint32(t + 14, 1, le); v.setUint32(t + 18, 30, le);
    v.setUint16(t + 30, 1, le); v.setUint16(t + 32, 0x9003, le); v.setUint16(t + 34, 2, le); v.setUint32(t + 36, 20, le); v.setUint32(t + 40, 50, le);
    [...'2026:12:27 14:03:11'].forEach((c, i) => v.setUint8(t + 50 + i, c.charCodeAt(0)));
    return b;
  };
  assert.equal(exifDate(build(true)), '2026-12-27T14:03:11');
  assert.equal(exifDate(build(false)), '2026-12-27T14:03:11');
  assert.equal(exifDate(new TextEncoder().encode('plain text file').buffer), null);
  assert.equal(exifDate(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 40, 0x45, 0x78, 0x69, 0x66, 0, 0, 1, 2]).buffer), null);
});
test('a memory lands on the day it was taken, or else on the visit nearest to today', () => {
  const days = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'], visits = ['2026-12-24', '2026-12-27'];
  assert.equal(pickDate('2026-12-25', visits, days, '2026-12-27'), '2026-12-25');
  assert.equal(pickDate('2025-01-01', visits, days, '2026-12-24'), '2026-12-24');
  assert.equal(pickDate('2027-03-01', visits, days, '2027-03-01'), '2026-12-27');
  assert.equal(pickDate('2027-03-01', [], days, '2027-03-01'), '2026-12-27');
  // a file date alone may just be the day it was exported
  assert.equal(pickDate('2026-12-24', ['2026-12-27'], days, '2026-12-24', false), '2026-12-27');
  assert.equal(pickDate('2026-12-27', ['2026-12-24', '2026-12-27'], days, '2027-03-01', false), '2026-12-27');
  assert.equal(pickDate('2026-12-24', [], days, '2026-12-27', false), '2026-12-24');
});
test('the filming time is read from MP4 and MOV files, wherever the header sits', async () => {
  const box = (type, ...parts) => { const body = Buffer.concat(parts), head = Buffer.alloc(8); head.writeUInt32BE(body.length + 8); head.write(type, 4); return Buffer.concat([head, body]); };
  const filmed = Date.parse('2026-12-27T09:15:00Z'), old = Buffer.alloc(100), wide = Buffer.alloc(112);
  old.writeUInt32BE(filmed / 1000 + 2082844800, 4); wide[0] = 1; wide.writeBigUInt64BE(BigInt(filmed / 1000 + 2082844800), 4);
  const start = box('ftyp', Buffer.from('qt  ')), data = box('mdat', Buffer.alloc(70000));
  assert.equal(await videoTaken(new Blob([start, data, box('moov', box('mvhd', old))])), filmed);
  assert.equal(await videoTaken(new Blob([start, box('moov', box('mvhd', wide)), data])), filmed);
  assert.equal(await videoTaken(new Blob([start, box('moov', box('mvhd', Buffer.alloc(100))), data])), null, 'an empty time is no time');
  assert.equal(await videoTaken(new Blob([Buffer.from('not a movie at all, just text')])), null);
  assert.equal(await videoTaken(new Blob([])), null);
});
test('the memory tour follows the trip: by day, then by time, one stop per place', () => {
  const list = [
    item('c', { key: 'granada|Alhambra', date: '2026-12-28', at: 5 }), item('n', { kind: 'note', at: 1 }), item('b', { at: 30 }), item('a', { at: 10 }),
    item('t', { key: 'sevilla|Tapas', at: 20 }), item('v', { kind: 'video', at: 40 }), item('d', { date: '2026-12-29', at: 1 }),
  ];
  const stops = tourStops(list);
  assert.deepEqual(stops.map(s => `${s.date} ${s.key}`), ['2026-12-27 sevilla|Catedral', '2026-12-27 sevilla|Tapas', '2026-12-28 granada|Alhambra', '2026-12-29 sevilla|Catedral']);
  assert.deepEqual(stops[0].items.map(i => i.id), ['item-a', 'item-b', 'item-v', 'item-n'], 'the journal closes the stop');
  assert.equal(byDay(list).length, 3);
  assert.equal(countText(list), '5 張照片・1 段影片・1 篇日誌');
});
test('backups split into parts and name files so they can be read without the app', () => {
  const list = [item('a', { size: 60 }), item('b', { size: 60, at: 1 }), item('big', { kind: 'video', type: 'video/quicktime', size: 900, at: 2 }), item('n', { kind: 'note', text: '<b>好美</b>', size: 0, at: 3 })];
  assert.deepEqual(backupParts(list, 100).map(p => p.length), [1, 1, 2]);
  const files = backupLayout(list);
  assert.equal(files.get('item-a'), '12-27 塞維亞主教座堂/001.jpg'); assert.equal(files.get('item-big'), '12-27 塞維亞主教座堂/003.mov'); assert.ok(!files.has('item-n'));
  const html = albumHtml(list, files); assert.ok(html.includes('/001.jpg')); assert.ok(!html.includes('<b>好美'));
});
test('restoring ignores malformed or hostile entries', () => {
  assert.equal(cleanItem({ id: '../x', kind: 'photo', key: 'a|b', date: '2026-12-27' }), null);
  assert.equal(cleanItem(item('ok', { kind: 'script' })), null);
  assert.equal(cleanItem(item('ok', { date: 'tomorrow' })), null);
  const clean = cleanItem(item('ok', { type: 'text/html', extra: 1, mood: '😍' }));
  assert.equal(clean.type, 'image/jpeg'); assert.ok(!('extra' in clean));
  assert.equal(cleanItem(item('vv', { kind: 'video', type: 'text/html' })).type, 'video/mp4');
});
