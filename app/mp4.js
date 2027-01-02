// A small MP4 writer: H.264 pictures from WebCodecs plus ready-made AAC sound, index first, so the
// file plays everywhere a phone video does (photo library, LINE, Instagram…). No dependencies.
const text = s => [...s].map(c => c.charCodeAt(0));
const u16 = n => [n >>> 8 & 255, n & 255], u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
const join = parts => { const all = parts.map(p => p instanceof Uint8Array ? p : Uint8Array.from(p)), out = new Uint8Array(all.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of all) { out.set(p, at); at += p.length; } return out; };
const box = (type, ...parts) => { const body = join(parts); return join([u32(body.length + 8), text(type), body]); };
const full = (type, version, flags, ...parts) => box(type, [version, flags >>> 16 & 255, flags >>> 8 & 255, flags & 255], ...parts);
const table = list => { const out = new Uint8Array(list.length * 4), v = new DataView(out.buffer); list.forEach((n, i) => v.setUint32(i * 4, n)); return out; };
// Run-length pairs [how many, value] as used by the time tables.
const runs = list => { const out = []; for (const v of list) { if (out.length && out.at(-1)[1] === v) out.at(-1)[0]++; else out.push([1, v]); } return out; };
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);

// ---------- AAC in ADTS packaging (.aac): every frame carries its own header
export function adtsFrames(data) {
  const frames = []; let p = 0, rate = 0, channels = 0, profile = 0;
  while (p + 7 <= data.length) {
    if (data[p] !== 0xff || (data[p + 1] & 0xf0) !== 0xf0) throw new Error('配樂檔格式不正確');
    const size = (data[p + 3] & 3) << 11 | data[p + 4] << 3 | data[p + 5] >> 5, head = data[p + 1] & 1 ? 7 : 9;
    if (size <= head || p + size > data.length) break;
    profile = data[p + 2] >> 6; rate = data[p + 2] >> 2 & 15; channels = (data[p + 2] & 1) << 2 | data[p + 3] >> 6;
    frames.push({ whole: data.subarray(p, p + size), raw: data.subarray(p + head, p + size) }); p += size;
  }
  const config = [(profile + 1) << 3 | rate >> 1, (rate & 1) << 7 | channels << 3];
  return { frames, config, channels, rate: [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000][rate] };
}
// The soundtrack: opening (2 bars), four phrases of 4 bars, ending (5 bars); one bar is 94 frames.
// Phrases are joined 40 frames before the bar line, inside the bar that all of them share.
export const BAR = 94, BEAT = BAR * 1024 / 48000 / 4, JOIN = 40, PRIMING = 1024;
export function soundtrack(frames, phrases) {
  const cut = bar => 1 + BAR * bar - JOIN, out = frames.slice(0, cut(2));
  for (let i = 0; i < phrases; i++) { const from = 2 + 4 * (i % 4); out.push(...frames.slice(cut(from), cut(from + 4))); }
  // the ending is recorded after the fourth phrase, so it always continues from that shared bar
  out.push(...frames.slice(cut(18)));
  return out;
}

// video: { width, height, fps, avcC, samples:[{ data, key, pts }] } in decoding order, pts in frames
// audio: { config, channels, rate, samples:[Uint8Array] }; either one can be left out
export function muxMp4({ video, audio, seconds }) {
  const SCALE = 1000, total = Math.round(seconds * SCALE), step = 512, tracks = [], pictures = video?.samples || [];
  // Encoders may hand pictures over out of order; the offsets put them back.
  const late = pictures.reduce((n, s, i) => Math.max(n, i - s.pts), 0), offsets = pictures.map((s, i) => (s.pts - i + late) * step), mixed = offsets.some(o => o !== offsets[0]) || late > 0;
  if (video) tracks.push({ kind: 'video', list: pictures.map(s => s.data), group: Math.round(video.fps / 2), scale: video.fps * step, duration: pictures.length * step });
  if (audio) { const n = Math.min(audio.samples.length, Math.ceil(seconds * audio.rate / 1024) + 2); tracks.push({ kind: 'audio', list: audio.samples.slice(0, n), group: Math.round(audio.rate / 1024 / 2), scale: audio.rate, duration: n * 1024 }); }
  // Half a second of each in turn, so a phone can play while it is still reading.
  const order = []; for (let g = 0; tracks.some(t => g * t.group < t.list.length); g++) for (const t of tracks) { const part = t.list.slice(g * t.group, (g + 1) * t.group); if (part.length) order.push({ t, part }); }
  const moov = base => {
    for (const t of tracks) t.chunks = [];
    let at = base; for (const { t, part } of order) { t.chunks.push([at, part.length]); for (const s of part) at += s.length; }
    const trak = (t, id) => {
      const isVideo = t.kind === 'video', w = isVideo ? video.width : 0, h = isVideo ? video.height : 0, sizes = table(t.list.map(s => s.length));
      const stsc = []; t.chunks.forEach(([, n], i) => { if (!stsc.length || stsc.at(-1)[1] !== n) stsc.push([i + 1, n]); });
      const entry = isVideo
        ? box('avc1', [0, 0, 0, 0, 0, 0], u16(1), new Uint8Array(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), [255, 255], box('avcC', video.avcC), ...(video.color ? [box('colr', text('nclx'), ...video.color.slice(0, 3).map(u16), [video.color[3] ? 128 : 0])] : []))
        : box('mp4a', [0, 0, 0, 0, 0, 0], u16(1), new Uint8Array(8), u16(audio.channels), u16(16), u32(0), u32(audio.rate * 65536), full('esds', 0, 0, [3, 25], u16(id), [0, 4, 17, 0x40, 0x15, 0, 0, 0], u32(160000), u32(144000), [5, 2], audio.config, [6, 1, 2]));
      const skip = isVideo ? (late ? late * step : 0) : PRIMING;
      return box('trak',
        full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(total), new Uint8Array(8), u16(0), u16(0), u16(isVideo ? 0 : 0x100), u16(0), MATRIX, u32(w * 65536), u32(h * 65536)),
        box('edts', full('elst', 0, 0, u32(1), u32(total), u32(skip), u32(0x10000))),
        box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(t.scale), u32(t.duration), u16(0x55c4), u16(0)),
          full('hdlr', 0, 0, u32(0), text(isVideo ? 'vide' : 'soun'), new Uint8Array(12), text(isVideo ? 'Video' : 'Sound'), [0]),
          box('minf', isVideo ? full('vmhd', 0, 1, new Uint8Array(8)) : full('smhd', 0, 0, new Uint8Array(4)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(1), u32(t.list.length), u32(isVideo ? step : 1024)),
              ...(isVideo && mixed ? [(r => full('ctts', 0, 0, u32(r.length), table(r.flat())))(runs(offsets))] : []),
              ...(isVideo ? [(k => full('stss', 0, 0, u32(k.length), table(k)))(video.samples.flatMap((s, i) => s.key ? [i + 1] : []))] : []),
              full('stsc', 0, 0, u32(stsc.length), table(stsc.flatMap(([a, n]) => [a, n, 1]))), full('stsz', 0, 0, u32(0), u32(t.list.length), sizes), full('stco', 0, 0, u32(t.chunks.length), table(t.chunks.map(c => c[0])))))));
    };
    return box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(SCALE), u32(total), u32(0x10000), u16(0x100), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(tracks.length + 1)), ...tracks.map((t, i) => trak(t, i + 1)));
  };
  const ftyp = box('ftyp', text('isom'), u32(512), text(video ? 'isomiso2avc1mp41' : 'isomM4A mp42')), head = ftyp.length + moov(0).length + 8, body = tracks.reduce((n, t) => n + t.list.reduce((m, s) => m + s.length, 0), 0);
  return [ftyp, moov(head), join([u32(body + 8), text('mdat')]), ...order.flatMap(o => o.part)];
}
