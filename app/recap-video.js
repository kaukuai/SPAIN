// Turns the recap into a video file on this phone. Nothing is uploaded anywhere.
// First choice: encode every frame with WebCodecs and add the music as it is (exact, and quicker than
// watching). Where that is missing: record the canvas while it plays.
import { adtsFrames, muxMp4, soundtrack } from './mp4.js';
import { W, H } from './recap.js';

const FPS = 30, SIZES = [[1080, 1920, 5.4e6], [720, 1280, 3.2e6]], CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f'];
const channel = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), waiting = [];
if (channel) channel.port1.onmessage = () => waiting.shift()?.();
const tick = () => new Promise(ok => { if (channel) { waiting.push(ok); channel.port2.postMessage(0); } else setTimeout(ok, 0); }); // not slowed down in the background
const stopped = signal => { if (signal?.aborted) throw new DOMException('已取消', 'AbortError'); };

let music;
export async function loadMusic() {
  music ||= fetch('./audio/recap.aac').then(r => { if (!r.ok) throw new Error('配樂載入失敗'); return r.arrayBuffer(); }).then(b => adtsFrames(new Uint8Array(b)));
  try { return await music; } catch (error) { music = null; throw error; }
}
const track = (m, phrases) => { const frames = soundtrack(m.frames, phrases); return { config: m.config, channels: m.channels, rate: m.rate, samples: frames.map(f => f.raw), whole: frames.map(f => f.whole) }; };
// The same music, ready to play in step with the pictures.
export async function musicBuffer(ac, phrases, seconds) {
  const t = track(await loadMusic(), phrases), bytes = async parts => new Blob(parts).arrayBuffer(), decode = data => new Promise((ok, no) => { const p = ac.decodeAudioData(data, ok, no); p?.then?.(ok, no); });
  try { return await decode(await bytes(muxMp4({ audio: t, seconds }))); } catch { return decode(await bytes(t.whole)); }
}

const COLOR = { bt709: 1, smpte170m: 6, bt470bg: 5, 'iec61966-2-1': 13, rgb: 0 };
async function encode(recap, phrases, [w, h, bitrate], onProgress, signal) {
  let config = null;
  for (const codec of CODECS) { const c = { codec, width: w, height: h, bitrate, framerate: FPS, avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported) { config = c; break; } }
  if (!config) throw new Error('不支援這個尺寸');
  const samples = []; let avcC = null, color = null, broken = null;
  const encoder = new VideoEncoder({
    error: e => { broken = e; },
    output: (chunk, meta) => {
      const d = meta?.decoderConfig; if (d?.description && !avcC) { avcC = ArrayBuffer.isView(d.description) ? new Uint8Array(d.description.buffer, d.description.byteOffset, d.description.byteLength).slice() : new Uint8Array(d.description).slice(); const s = d.colorSpace; if (s?.matrix in COLOR && s.primaries in COLOR) color = [COLOR[s.primaries], COLOR[s.transfer] ?? 1, COLOR[s.matrix], !!s.fullRange]; }
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); samples.push({ data, key: chunk.type === 'key', pts: Math.round(chunk.timestamp * FPS / 1e6) });
    },
  });
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d', { alpha: false });
  try {
    encoder.configure(config); const n = Math.round(recap.seconds * FPS); let scene = -1;
    for (let i = 0; i < n; i++) {
      stopped(signal); if (broken) throw broken; const t = i / FPS, at = recap.at(t).i;
      if (at !== scene) { scene = at; await recap.ready(t); }
      await recap.exact(t); recap.draw(g, t);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 }); frame.close();
      while (encoder.encodeQueueSize > 3 && !broken) { stopped(signal); await new Promise(ok => setTimeout(ok, 2)); }
      if (i % 4 === 0) { onProgress?.((i + 1) / n * .98); await tick(); }
    }
    await encoder.flush(); if (broken) throw broken; if (!avcC || !samples.length) throw new Error('沒有產生畫面');
    const audio = await loadMusic().then(m => track(m, phrases), () => null);
    return new Blob(muxMp4({ video: { width: w, height: h, fps: FPS, avcC, color, samples }, audio, seconds: recap.seconds }), { type: 'video/mp4' });
  } finally { if (encoder.state !== 'closed') encoder.close(); canvas.width = canvas.height = 0; }
}

const RECORD = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
async function record(recap, phrases, ac, onProgress, signal) {
  const type = RECORD.find(t => MediaRecorder.isTypeSupported(t)); if (!type) throw new Error('這個瀏覽器不能錄影');
  const canvas = Object.assign(document.createElement('canvas'), { width: 720, height: 1280 }), g = canvas.getContext('2d', { alpha: false }), stream = canvas.captureStream(FPS);
  let src = null; const buffer = ac ? await musicBuffer(ac, phrases, recap.seconds).catch(() => null) : null, out = buffer && ac.createMediaStreamDestination(); if (out) for (const t of out.stream.getAudioTracks()) stream.addTrack(t);
  await recap.ready(0); recap.draw(g, 0);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6 }), parts = []; rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = e => no(e.error || new Error('錄影中斷')); });
  const sound = at => { if (!out) return; src?.stop(); src = ac.createBufferSource(); src.buffer = buffer; src.connect(out); src.start(0, at); };
  try {
    rec.start(1000); sound(0); let t = 0, last = performance.now(), scene = 0;
    while (t < recap.seconds) {
      await new Promise(ok => { const end = setTimeout(ok, 120); requestAnimationFrame(() => { clearTimeout(end); ok(); }); }); stopped(signal);
      const now = performance.now(), gap = (now - last) / 1000; last = now; t += Math.min(.25, gap); if (gap > .25) sound(t); // after a hiccup
      const at = recap.at(t).i; if (at !== scene && t < recap.seconds) { scene = at; const from = performance.now(), ready = recap.ready(t); let ok = false; ready.then(() => { ok = true; }); await tick(); await tick(); if (!ok) { rec.pause(); src?.stop(); src = null; await ready; rec.resume(); sound(t); } last += performance.now() - from; }
      recap.live(t, true); recap.draw(g, Math.min(t, recap.seconds - .02)); onProgress?.(Math.min(.99, t / recap.seconds));
    }
    rec.stop(); await done; return new Blob(parts, { type: type.split(';')[0] });
  } finally { if (rec.state !== 'inactive') { rec.onstop = rec.onerror = null; rec.stop(); } try { src?.stop(); } catch {} stream.getTracks().forEach(t => t.stop()); canvas.width = canvas.height = 0; }
}

// makeRecap() → a fresh Recap; ac: an AudioContext that a tap has already woken up.
export async function exportVideo({ makeRecap, phrases, ac, onProgress, signal, only }) {
  const ways = [];
  if (only !== 'record' && typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') ways.push(...SIZES.map(size => ({ live: false, run: r => encode(r, phrases, size, onProgress, signal) })));
  if (typeof MediaRecorder !== 'undefined' && HTMLCanvasElement.prototype.captureStream) ways.push({ live: true, run: r => record(r, phrases, ac, onProgress, signal) });
  let lock = null, why = new Error('這個瀏覽器還不支援輸出影片'); const hold = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { lock = l; }, () => {}); };
  hold(); document.addEventListener('visibilitychange', hold);
  try {
    for (const way of ways) {
      const recap = makeRecap();
      try { await recap.base(); onProgress?.(0, way.live); const blob = await way.run(recap); onProgress?.(1); return new File([blob], `Spain-Adventure-2027.${blob.type.includes('webm') ? 'webm' : 'mp4'}`, { type: blob.type }); }
      catch (error) { stopped(signal); if (error.name === 'AbortError') throw error; console.warn('[recap]', error); why = error; } finally { recap.dispose(); }
    }
    throw why;
  } finally { document.removeEventListener('visibilitychange', hold); lock?.release?.().catch(() => {}); }
}
export async function posterFile(recap) {
  await recap.base(); const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); recap.poster(c.getContext('2d', { alpha: false }));
  const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('圖片沒有產生')), 'image/jpeg', .93)); c.width = c.height = 0;
  return new File([blob], 'Spain-Adventure-2027.jpg', { type: 'image/jpeg' });
}
