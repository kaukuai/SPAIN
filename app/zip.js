// Minimal ZIP writer/reader for the memories backup. Photos and videos are already compressed, so
// entries are stored as they are; the result opens in Files, Finder and Windows without the app.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const CHUNK = 4 * 1024 * 1024, enc = new TextEncoder(), dec = new TextDecoder();

// Read in slices so a long video never has to fit in memory at once.
export async function crc32(blob, onBytes) {
  let c = 0xffffffff;
  for (let at = 0; at < blob.size; at += CHUNK) {
    const bytes = new Uint8Array(await blob.slice(at, at + CHUNK).arrayBuffer());
    for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    onBytes?.(bytes.length);
  }
  return (c ^ 0xffffffff) >>> 0;
}
const dosTime = d => [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()];

export async function makeZip(entries, onBytes) {
  const parts = [], central = []; let offset = 0;
  for (const e of entries) {
    const blob = e.blob || new Blob([e.text]), name = enc.encode(e.name), crc = await crc32(blob, onBytes), [time, date] = dosTime(new Date(e.at || Date.now()));
    const fields = v => { v.setUint16(0, 20, true); v.setUint16(2, 0x0800, true); v.setUint16(4, 0, true); v.setUint16(6, time, true); v.setUint16(8, date, true); v.setUint32(10, crc, true); v.setUint32(14, blob.size, true); v.setUint32(18, blob.size, true); v.setUint16(22, name.length, true); };
    const head = new Uint8Array(30); const hv = new DataView(head.buffer); hv.setUint32(0, 0x04034b50, true); fields(new DataView(head.buffer, 4));
    const dir = new Uint8Array(46); const dv = new DataView(dir.buffer); dv.setUint32(0, 0x02014b50, true); dv.setUint16(4, 20, true); fields(new DataView(dir.buffer, 6)); dv.setUint32(42, offset, true);
    parts.push(head, name, blob); central.push(dir, name);
    offset += 30 + name.length + blob.size;
    if (offset > 0xfff00000) throw new Error('備份檔超過 4 GB');
  }
  const size = central.reduce((n, p) => n + p.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true); ev.setUint32(12, size, true); ev.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

// name → Blob slice of the archive. Only stored entries are supported (that is what makeZip writes).
export async function readZip(file) {
  const bad = () => new Error('這不是回憶備份檔（或檔案不完整）');
  const tailAt = Math.max(0, file.size - 65557), tail = new DataView(await file.slice(tailAt).arrayBuffer());
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw bad();
  const count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true);
  if (start + size > file.size) throw bad();
  const dir = await file.slice(start, start + size).arrayBuffer(), v = new DataView(dir), out = new Map();
  for (let i = 0, p = 0; i < count; i++) {
    if (p + 46 > size || v.getUint32(p, true) !== 0x02014b50) throw bad();
    const method = v.getUint16(p + 10, true), bytes = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), note = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(dir, p + 46, n));
    p += 46 + n + extra + note;
    if (name.endsWith('/')) continue;
    if (method !== 0) throw new Error('備份檔被重新壓縮過，請選 App 匯出的原始 ZIP');
    const local = new DataView(await file.slice(at, at + 30).arrayBuffer());
    if (local.byteLength < 30 || local.getUint32(0, true) !== 0x04034b50) throw bad();
    const from = at + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    if (from + bytes > file.size) throw bad();
    out.set(name, file.slice(from, from + bytes));
  }
  return out;
}
