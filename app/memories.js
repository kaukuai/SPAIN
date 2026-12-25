// 回憶：photos, videos and journal notes for every place, kept on this phone.
// They live in their own database so nothing here can ever touch the tickets and the itinerary.
import { makeZip, readZip } from './zip.js';

const DB = 'spain-memories', PHOTO_EDGE = 2048, THUMB_EDGE = 480;
export const MAX_VIDEO = 600 * 1024 * 1024;
export const MOODS = ['😍', '🤩', '😋', '😂', '🥹', '😌', '🥶', '😴'];
const KINDS = ['photo', 'video', 'note'];

// ---------------------------------------------------------------- pure helpers (tested in node)
// "Taken at" from a JPEG's EXIF block, as the camera's own local time: 2026-12-25T14:03:11
export function exifDate(buffer) {
  const v = new DataView(buffer);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  for (let p = 2; p + 4 < v.byteLength;) {
    const marker = v.getUint16(p), len = v.getUint16(p + 2);
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null;
    if (marker === 0xffe1 && p + 10 < v.byteLength && v.getUint32(p + 4) === 0x45786966) {
      const t = p + 10, le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le);
      const find = (dir, tag) => { const n = u16(dir); for (let i = 0; i < n; i++) if (u16(dir + 2 + i * 12) === tag) return dir + 2 + i * 12; return 0; };
      try {
        const ifd = t + u32(t + 4), sub = find(ifd, 0x8769), at = (sub && find(t + u32(sub + 8), 0x9003)) || find(ifd, 0x0132);
        if (!at) return null;
        const s = t + u32(at + 8); let text = '';
        for (let i = 0; i < 19; i++) text += String.fromCharCode(v.getUint8(s + i));
        const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(text);
        return m && m[1] !== '0000' ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}` : null;
      } catch { return null; }
    }
    p += 2 + len;
  }
  return null;
}
// When an MP4 / MOV was filmed (milliseconds), from the movie header; null when it does not say.
export async function videoTaken(file) {
  const view = async (from, size) => new DataView(await file.slice(from, from + size).arrayBuffer());
  const boxes = async function* (from, end) {
    for (let p = from, n = 0; p + 8 <= end && n < 500; n++) {
      const v = await view(p, 16); if (v.byteLength < 8) return;
      let size = v.getUint32(0), head = 8;
      if (size === 1 && v.byteLength >= 16) { size = Number(v.getBigUint64(8)); head = 16; } else if (size === 0) size = end - p;
      if (size < head) return;
      yield { type: String.fromCharCode(...[4, 5, 6, 7].map(i => v.getUint8(i))), at: p + head, end: Math.min(end, p + size) };
      p += size;
    }
  };
  try {
    for await (const box of boxes(0, file.size)) {
      if (box.type !== 'moov') continue;
      for await (const inner of boxes(box.at, box.end)) if (inner.type === 'mvhd') {
        const v = await view(inner.at, 12), s = v.getUint8(0) === 1 ? Number(v.getBigUint64(4)) : v.getUint32(4);
        const ms = (s - 2082844800) * 1000; // counted from 1904
        return ms > 946684800000 ? ms : null;
      }
      return null;
    }
  } catch {}
  return null;
}
// Which day a memory belongs to: the day it was taken when that is part of the trip,
// otherwise the planned visit closest to today. A date that is only the file's (it may be the
// day it was saved or exported) counts when we were at the place that day.
export function pickDate(taken, visits, days, today, sure = true) {
  if ((sure || !visits.length ? days : visits).includes(taken)) return taken;
  if (visits.includes(today)) return today;
  const gap = d => Math.abs(Date.parse(d) - Date.parse(today));
  const list = visits.length ? visits : days;
  return [...list].sort((a, b) => gap(a) - gap(b) || (a < b ? -1 : 1))[0] || today;
}
const order = (a, b) => a.date.localeCompare(b.date) || a.at - b.at || a.created - b.created;
export const sorted = items => [...items].sort(order);
// Journal notes close the page of a day: photos first, then what we wrote about them.
export function byDay(items) {
  const days = new Map();
  for (const i of sorted(items)) (days.get(i.date) || days.set(i.date, []).get(i.date)).push(i);
  return [...days].map(([date, list]) => ({ date, items: [...list.filter(i => i.kind !== 'note'), ...list.filter(i => i.kind === 'note')] }));
}
// The trip in memories: one stop per place and day, in the order things happened.
export function tourStops(items) {
  const stops = [];
  for (const { date, items: list } of byDay(items)) {
    const places = new Map();
    for (const i of sorted(list)) (places.get(i.key) || places.set(i.key, []).get(i.key)).push(i);
    for (const [key, own] of places) stops.push({ key, date, place: own[0].place, city: own[0].city, items: byDay(own)[0].items });
  }
  return stops;
}
export function countText(items) {
  const n = k => items.filter(i => i.kind === k).length, out = [];
  if (n('photo')) out.push(`${n('photo')} 張照片`);
  if (n('video')) out.push(`${n('video')} 段影片`);
  if (n('note')) out.push(`${n('note')} 篇日誌`);
  return out.join('・');
}
export const sizeText = b => b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`;
// Several smaller archives travel through AirDrop and iCloud more reliably than one huge file.
export function backupParts(items, limit = 700 * 1024 * 1024) {
  const parts = [[]]; let size = 0;
  for (const i of sorted(items)) {
    if (i.size && size + i.size > limit && parts.at(-1).length) { parts.push([]); size = 0; }
    parts.at(-1).push(i); size += i.size || 0;
  }
  return parts;
}
// Keep only fields we know, with sane types: a backup may come from somebody else's phone.
export function cleanItem(raw) {
  if (!raw || !/^[\w-]{6,60}$/.test(raw.id) || !KINDS.includes(raw.kind) || typeof raw.key !== 'string' || !raw.key.includes('|') || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null;
  const s = (v, n) => String(v ?? '').slice(0, n), num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
  const item = { id: raw.id, kind: raw.kind, key: raw.key.slice(0, 120), place: s(raw.place, 80), city: s(raw.city, 20), date: raw.date, at: num(raw.at), who: s(raw.who, 20), text: s(raw.text, 5000), created: num(raw.created), updated: num(raw.updated) };
  if (raw.kind === 'note') return { ...item, mood: MOODS.includes(raw.mood) ? raw.mood : '' };
  const type = raw.kind === 'photo' ? 'image/jpeg' : /^video\/[\w.+-]+$/.test(raw.type) ? raw.type : 'video/mp4';
  return { ...item, type, name: s(raw.name, 120), size: num(raw.size), w: num(raw.w), h: num(raw.h), dur: num(raw.dur), src: s(raw.src, 160) };
}
const EXT = { 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/x-matroska': 'mkv' };
const safeName = s => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(0, 60) || '回憶';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export function backupLayout(items) {
  const files = new Map(), used = new Map();
  for (const i of sorted(items)) {
    if (i.kind === 'note') continue;
    const dir = `${i.date.slice(5)} ${safeName(i.place || i.key.split('|')[1])}`, n = (used.get(dir) || 0) + 1; used.set(dir, n);
    files.set(i.id, `${dir}/${String(n).padStart(3, '0')}.${i.kind === 'photo' ? 'jpg' : EXT[i.type] || 'mp4'}`);
  }
  return files;
}
// A page inside the ZIP that shows everything in any browser, years from now, without this app.
export function albumHtml(items, files, names = {}) {
  const url = p => p.split('/').map(encodeURIComponent).join('/');
  const body = tourStops(items).map(s => `<section><h2>${esc(s.date.replaceAll('-', '/'))}　${esc(s.place)}</h2><div class="g">${s.items.filter(i => i.kind !== 'note').map(i => `<figure>${i.kind === 'photo' ? `<img loading="lazy" src="${url(files.get(i.id))}">` : `<video controls preload="metadata" src="${url(files.get(i.id))}"></video>`}${i.text ? `<figcaption>${esc(i.text)}</figcaption>` : ''}</figure>`).join('')}</div>${s.items.filter(i => i.kind === 'note').map(i => `<blockquote>${esc(i.mood || '📖')} ${esc(i.text).replace(/\n/g, '<br>')}${names[i.who] ? `<cite>— ${esc(names[i.who])}</cite>` : ''}</blockquote>`).join('')}</section>`).join('');
  return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>西班牙大冒險・回憶相簿</title><style>body{font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif;background:#fff6e3;color:#2b2433;max-width:1000px;margin:auto;padding:24px}h2{border-bottom:3px solid #ffd23f;padding-bottom:6px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}figure{margin:0;background:#fff;padding:10px;border-radius:6px;box-shadow:0 2px 8px #0002}img,video{width:100%;border-radius:3px}figcaption{padding:8px 2px 0}blockquote{margin:14px 0;background:#fffdf5;border-left:5px solid #e2553a;padding:14px 18px;line-height:1.8}cite{display:block;opacity:.6}</style><h1>¡VAMOS! 西班牙大冒險・回憶相簿</h1><p>2026/12/23 – 2027/1/4</p>${body}</html>`;
}

// ---------------------------------------------------------------- media (browser only)
const within = (p, ms, message) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(message)), ms))]);
function draw(source, w, h, edge) {
  const k = Math.min(1, edge / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, c.width, c.height);
  return c;
}
const jpeg = (canvas, q) => new Promise((ok, no) => canvas.toBlob(b => { canvas.width = canvas.height = 0; b ? ok(b) : no(new Error('圖片轉檔失敗')); }, 'image/jpeg', q));
// Redrawing drops the GPS position and other camera data on the way.
async function readPhoto(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url;
    await within(new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('這台手機無法讀取這張圖片')); }), 30000, '讀取照片逾時');
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) throw new Error('這台手機無法讀取這張圖片');
    const big = draw(img, w, h, PHOTO_EDGE), size = { w: big.width, h: big.height }, thumb = await jpeg(draw(big, big.width, big.height, THUMB_EDGE), .8);
    return { ...size, thumb, full: await jpeg(big, .87), type: 'image/jpeg' };
  } finally { URL.revokeObjectURL(url); img.src = ''; }
}
async function readVideo(file) {
  const url = URL.createObjectURL(file), v = document.createElement('video');
  v.muted = v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', '');
  const on = name => new Promise((ok, no) => { v.addEventListener(name, ok, { once: true }); v.addEventListener('error', () => no(new Error('no preview')), { once: true }); });
  let info = { w: 0, h: 0, dur: 0, thumb: null };
  try {
    const meta = on('loadedmetadata'), data = on('loadeddata'); data.catch(() => {});
    v.src = url; v.load();
    await within(meta, 12000, 'slow');
    info = { ...info, w: v.videoWidth, h: v.videoHeight, dur: Number.isFinite(v.duration) ? v.duration : 0 };
    v.play().then(() => v.pause()).catch(() => {}); // iPhones only decode a frame once playback was asked for
    await within(data, 8000, 'slow');
    const seek = on('seeked'); v.currentTime = Math.min(1, info.dur / 3 || 0); await within(seek, 4000, 'slow').catch(() => {});
    if (v.videoWidth) info.thumb = await jpeg(draw(v, v.videoWidth, v.videoHeight, THUMB_EDGE), .8);
  } catch { /* a video without a preview picture still plays */ } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
  return { ...info, full: file, type: file.type || 'video/mp4' };
}

// ---------------------------------------------------------------- store
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error || new Error('儲存中斷')); });
const result = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const asBlob = r => r?.blob || (r?.buf ? new Blob([r.buf], { type: r.type }) : null);
export const newId = () => `${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(2)).reduce((s, n) => s + n.toString(36), '')}`;

export class MemoryStore extends EventTarget {
  constructor() { super(); this.items = new Map(); this.thumbs = new Map(); this.ready = false; }
  async open() {
    if (!this.dbp) {
      this.dbp = new Promise((ok, no) => {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => { for (const s of ['items', 'thumbs', 'files']) req.result.createObjectStore(s, { keyPath: 'id' }); };
        req.onsuccess = () => { const d = req.result; d.onclose = d.onversionchange = () => { d.close(); this.dbp = null; }; ok(d); };
        req.onerror = () => no(req.error);
      });
      this.dbp.catch(() => { this.dbp = null; });
    }
    return this.dbp;
  }
  load() { return this.loading ||= this.read().catch(error => { this.loading = null; throw error; }); }
  async read() {
    const d = await this.open(), tx = d.transaction(['items', 'thumbs']);
    const [items, thumbs] = await Promise.all([result(tx.objectStore('items').getAll()), result(tx.objectStore('thumbs').getAll())]);
    for (const i of items) this.items.set(i.id, i);
    for (const t of thumbs) if (this.items.has(t.id)) this.thumbs.set(t.id, URL.createObjectURL(asBlob(t)));
    this.ready = true; this.changed();
  }
  changed() { this.dispatchEvent(new Event('change')); }
  all() { return sorted(this.items.values()); }
  at(key) { return sorted([...this.items.values()].filter(i => i.key === key)); }
  keys() { return new Set([...this.items.values()].map(i => i.key)); }
  thumb(id) { return this.thumbs.get(id) || ''; }
  bytes() { return [...this.items.values()].reduce((n, i) => n + (i.size || 0), 0); }

  // One transaction per memory: it is either saved completely or not at all.
  async write(item, full, thumb) {
    const d = await this.open();
    const put = async raw => {
      const pack = async b => raw ? { id: item.id, buf: await b.arrayBuffer(), type: b.type || item.type } : { id: item.id, blob: b };
      const rows = [full && ['files', await pack(full)], thumb && ['thumbs', await pack(thumb)]].filter(Boolean);
      const tx = d.transaction(['items', 'files', 'thumbs'], 'readwrite'), end = done(tx);
      tx.objectStore('items').put(item);
      for (const [store, row] of rows) tx.objectStore(store).put(row);
      await end;
    };
    try { await put(false); }
    catch (error) {
      if (error?.name === 'QuotaExceededError') throw new Error('手機儲存空間不足，請先清出空間再試');
      if (!full || full.size > 200 * 1024 * 1024) throw new Error('這個檔案無法存進手機瀏覽器');
      await put(true); // some iOS versions refuse files straight from the photo picker; plain bytes always work
    }
    this.items.set(item.id, item);
    if (thumb) { URL.revokeObjectURL(this.thumbs.get(item.id)); this.thumbs.set(item.id, URL.createObjectURL(thumb)); }
  }
  async addFile(file, { key, place, city, who = '', dateOf }) {
    const video = file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(file.name);
    if (video && file.size > MAX_VIDEO) throw new Error(`影片太大（${sizeText(file.size)}），請先在相簿剪短到 ${sizeText(MAX_VIDEO)} 以內`);
    const src = `${file.name}|${file.size}`;
    if ([...this.items.values()].some(i => i.key === key && i.src === src)) return null;
    const exif = video ? null : exifDate(await file.slice(0, 256 * 1024).arrayBuffer());
    const filmed = video ? await videoTaken(file) : null;
    const at = exif ? Date.parse(exif) : filmed || file.lastModified || Date.now();
    const m = video ? await readVideo(file) : await readPhoto(file), now = Date.now();
    const item = { id: newId(), kind: video ? 'video' : 'photo', key, place, city, who, text: '', date: dateOf(at, exif?.slice(0, 10), !!(exif || filmed)), at, created: now, updated: now, type: m.type, name: file.name, size: m.full.size, w: m.w, h: m.h, dur: m.dur || 0, src };
    await this.write(item, m.full, m.thumb);
    navigator.storage?.persist?.().catch?.(() => {});
    this.changed();
    return item;
  }
  async saveNote(data) {
    const old = this.items.get(data.id), now = Date.now();
    const item = { id: old?.id || newId(), kind: 'note', created: old?.created || now, at: old?.at || now, ...data, updated: now };
    item.id ||= newId();
    await this.write(item); navigator.storage?.persist?.().catch?.(() => {});
    this.changed(); return item;
  }
  async update(id, patch) { const i = this.items.get(id); if (!i) return; await this.write({ ...i, ...patch, updated: Date.now() }); this.changed(); }
  async remove(id) {
    const d = await this.open(), tx = d.transaction(['items', 'files', 'thumbs'], 'readwrite'), end = done(tx);
    for (const s of ['items', 'files', 'thumbs']) tx.objectStore(s).delete(id);
    await end;
    this.items.delete(id); URL.revokeObjectURL(this.thumbs.get(id)); this.thumbs.delete(id); this.changed();
  }
  async file(id) { const d = await this.open(); return asBlob(await result(d.transaction('files').objectStore('files').get(id))); }

  // ---------- backup
  async backup(items, names, onProgress) {
    const files = backupLayout(items), total = items.reduce((n, i) => n + (i.size || 0), 0) || 1; let sum = 0;
    const entries = [{ name: 'memories.json', text: JSON.stringify({ format: 'spain-memories/v1', at: new Date().toISOString(), items: items.map(i => ({ ...i, file: files.get(i.id) })) }) }, { name: '回憶相簿.html', text: albumHtml(items, files, names) }];
    for (const i of items) {
      if (!files.has(i.id)) continue;
      const blob = await this.file(i.id); if (!blob) throw new Error(`找不到「${i.place}」的一個檔案，請刪除後再備份`);
      entries.push({ name: files.get(i.id), blob, at: i.at });
    }
    return makeZip(entries, n => { sum += n; onProgress?.(Math.min(1, sum / total)); });
  }
  async restore(file, onProgress) {
    const zip = await readZip(file), index = zip.get('memories.json');
    let data; try { data = JSON.parse(await index.text()); } catch { throw new Error('這不是回憶備份檔'); }
    if (data?.format !== 'spain-memories/v1' || !Array.isArray(data.items)) throw new Error('這不是回憶備份檔');
    const out = { added: 0, updated: 0, same: 0, failed: 0 };
    for (const [n, raw] of data.items.entries()) {
      onProgress?.(n / data.items.length);
      const item = cleanItem(raw), old = item && this.items.get(item.id);
      if (!item) { out.failed++; continue; }
      if (old && old.updated >= item.updated) { out.same++; continue; }
      try {
        if (item.kind === 'note' || old) await this.write(old ? { ...old, text: item.text, date: item.date, mood: item.mood, who: item.who, updated: item.updated } : item);
        else {
          const part = zip.get(raw.file); if (!part) { out.failed++; continue; }
          const full = part.slice(0, part.size, item.type), m = item.kind === 'photo' ? await readPhoto(full) : await readVideo(full);
          await this.write({ ...item, size: full.size }, new Blob([full], { type: item.type }), m.thumb);
        }
        old ? out.updated++ : out.added++;
      } catch (error) { if (/空間不足/.test(error.message)) { this.changed(); throw error; } out.failed++; }
    }
    this.changed(); return out;
  }
}
