// The end of the trip on screen: the treasure chest with the results, the recap player, choosing what
// goes into it, and saving it as a video. The numbers come from finale.js, the pictures from recap.js.
import { AWARDS, FOUR, MAX_MEDIA, MOMENTS, autoPick, awardOf, finishTime, PER_CITY, recapContent, rewards, scoreTrip, teamTitle, timeline, tripStats } from './finale.js';
import { CITY, Recap } from './recap.js';
import { exportVideo, musicBuffer, posterFile } from './recap-video.js';
import { clock, dateInZone, shortDate } from './time.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'spain-finale', IMG = n => `./img/recap/${n}.${/^(madrid|sevilla|granada|barcelona|night)$/.test(n) ? 'jpg' : 'png'}`;
const json = (k, empty) => { try { return JSON.parse(localStorage.getItem(k)) ?? empty; } catch { return empty; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const wait = ms => new Promise(ok => setTimeout(ok, ms)), mb = n => `${(n / 1048576).toFixed(n < 1e7 ? 1 : 0)} MB`, nt = n => `NT$${Math.round(n).toLocaleString('en-US')}`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const paper = n => Array.from({ length: n }, (_, k) => `<u style="--x:${(k * 37) % 100}%;--c:${['#ff6b6b', '#ffd23f', '#3fc5ff', '#6be675', '#ff9de2', '#9d70e0'][k % 6]};--d:${(k * 53 % 90) / 60}s;--r:${k * 71 % 360}deg"></u>`).join('');

export class FinaleUI {
  // ctx: days(), now(), wishes() → {base, state}, memories (MemoryUI), team, sfx, music, toast, onOpen(open), claimed(), showTrophy()
  constructor(ctx) {
    this.ctx = ctx; this.saved = { at: 0, seen: 0, media: null, off: [], quote: true, awards: {}, ...json(KEY, {}) }; this.view = null; this.result = null;
    this.el = Object.assign(document.createElement('div'), { className: 'fin-overlay', hidden: true }); this.player = Object.assign(document.createElement('div'), { className: 'rc-player', hidden: true });
    for (const [el, name] of [[this.el, '旅程結算'], [this.player, '經典回顧']]) { el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', name); document.body.append(el); }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fin]'); if (b && !b.disabled) this.command(b); });
    document.addEventListener('keydown', e => this.key(e));
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.show?.playing) this.pause(); });
    this.el.addEventListener('input', e => { const f = e.target.dataset.award; if (f) { this.saved.awards[f] = e.target.value.trim().slice(0, 10); this.save(); } });
    this.el.addEventListener('submit', e => e.preventDefault());
  }
  save() { put(KEY, this.saved); }
  get open() { return !this.el.hidden || !this.player.hidden; }
  get ended() { return Number(this.ctx.now()) >= finishTime(this.ctx.days()); }
  get claimed() { return !!this.saved.at; }
  media() { return this.ctx.memories.store.all(); }
  stats() {
    const { base, state } = this.ctx.wishes(), coins = json('spain-coins', []), stamps = json('spain-passport', []);
    return tripStats({ days: this.ctx.days(), now: this.ctx.now(), base, wishState: state, memories: this.media(), world: { coins: Array.isArray(coins) ? coins.filter(c => !String(c).startsWith('finale-')).length : 0, stamps: Array.isArray(stamps) ? stamps : [], quiz: Object.keys(json('spain-quiz', {})).length } });
  }
  // Everything the film needs, worked out afresh each time so new photos are always in it.
  data() {
    const stats = this.stats(), content = recapContent(stats, this.media(), this.saved);
    return { stats, score: scoreTrip(stats), title: teamTitle(stats), preview: !stats.ended, content, line: timeline(content), awards: Object.fromEntries(Object.keys(AWARDS).map(id => [id, awardOf(id, this.saved.awards)])) };
  }
  film(data) { const store = this.ctx.memories.store; return new Recap({ data, art: IMG, file: id => store.file(id), thumb: id => store.thumb(id) }); }
  get when() { const t = new Date(finishTime(this.ctx.days())); return `${shortDate(dateInZone(t))} ${clock(t)}`; }

  // ---------- the card on the other pages
  card() {
    const days = this.ctx.days(), s = this.stats(); if (!s.days) return '';
    const done = this.ended, left = days.length - s.days, fresh = done && !this.claimed;
    return `<section class="fin-entry ${fresh ? 'fresh' : ''}"><button data-fin="open"><img src="${IMG(this.claimed ? 'trophy' : 'chest0')}" alt="" width="64" height="64"><span><b>${done ? fresh ? '結算寶箱等你打開！' : '旅程結算' : '目前戰績'}</b><small>${done ? fresh ? '13 天的冒險完成了，來領獎勵' : `${scoreTrip(s).grade} 級・${esc(teamTitle(s))}` : `第 ${s.days} 天・${s.cities.length} 座城市・${s.sights.length} 個景點${left ? `，寶箱 ${this.when} 打開` : ''}`}</small></span><em aria-hidden="true">›</em></button>
      <div class="fin-entry-row"><button class="wbtn" data-fin="play">▶ 經典回顧</button><button class="wbtn" data-fin="video">🎬 存成影片</button></div></section>`;
  }
  // Comes up by itself once, the first time the app is opened after the plane home has left.
  greet() { if (this.saved.seen || !this.ended || this.open || !this.ctx.wishes().base) return false; this.saved.seen = Date.now(); this.save(); this.openChest(); return true; }

  // ---------- sheets
  reveal(html, name, cls = '') {
    if (this.el.hidden) { this.back ||= document.activeElement; this.el.hidden = false; document.body.classList.add('fin-open'); document.querySelector('#app').inert = true; this.ctx.onOpen?.(true); this.hush(); }
    this.view = name; this.el.className = `fin-overlay ${cls}`; this.el.innerHTML = html; this.el.scrollTop = 0; (this.el.querySelector('.wbtn.go') || this.el.querySelector('header button'))?.focus({ preventScroll: true });
  }
  hush() { this.ctx.music.hush?.(true); }
  close() {
    if (this.job) return; this.view = null; this.token = {}; this.el.hidden = true; this.el.innerHTML = ''; if (!this.player.hidden) return;
    document.body.classList.remove('fin-open'); document.querySelector('#app').inert = false; this.ctx.music.hush?.(false); this.ctx.onOpen?.(false); this.ctx.claimed?.(); this.back?.isConnected && this.back.focus?.({ preventScroll: true }); this.back = null;
  }
  show0() { this.ended ? this.claimed ? this.results() : this.openChest() : this.results(); }
  openChest() {
    this.token = {}; const s = this.stats();
    this.reveal(`<div class="fin-stage"><button class="wbtn round fin-x" data-fin="close" aria-label="關閉">✕</button><div class="fin-rays" aria-hidden="true"></div>
      <small class="fin-tag">¡MISIÓN CUMPLIDA!</small><h2 class="fin-title">${s.totalDays} 天的西班牙大冒險<br>完成了！</h2>
      <button class="fin-chest" data-fin="chest" aria-label="打開結算寶箱"><img class="shut" src="${IMG('chest0')}" alt=""><img class="wide" src="${IMG('chest1')}" alt=""></button>
      <div class="fin-crew" aria-hidden="true">${this.ctx.team.map((_, i) => `<img src="${IMG(`p${i}`)}" alt="" style="--n:${i}">`).join('')}</div>
      <button class="wbtn go big" data-fin="chest">打開結算寶箱</button><button class="fin-later" data-fin="close">晚點再開</button></div>`, 'chest', 'night');
  }
  async unlock() {
    const my = this.token, stage = this.el.querySelector('.fin-stage'); if (!stage || stage.classList.contains('shake')) return; this.wake();
    stage.classList.add('shake'); this.ctx.sfx.play('gacha'); navigator.vibrate?.([30, 50, 30, 50, 60]); await wait(calm() ? 200 : 1000); if (this.token !== my) return;
    stage.classList.add('opened'); stage.insertAdjacentHTML('beforeend', paper(36)); this.ctx.sfx.play('levelup'); setTimeout(() => this.ctx.sfx.play('coin'), 500); navigator.vibrate?.(120); this.claim();
    await wait(calm() ? 400 : 1500); if (this.token === my) this.results(true);
  }
  // Everything is stored under fixed names, so opening the chest again never pays twice.
  claim() {
    const g = scoreTrip(this.stats()), had = json('spain-coins', []), first = !this.saved.at, coins = new Set(Array.isArray(had) ? had : []); for (let i = 0; i < g.coins; i++) coins.add(`finale-${i}`); put('spain-coins', [...coins]);
    const w = { owned: ['santa'], hat: '', spent: 0, ...json('spain-wardrobe', {}) }; if (!w.owned.includes('laurel')) w.owned.push('laurel'); if (first) w.hat = 'laurel'; put('spain-wardrobe', w);
    this.saved.at ||= Date.now(); this.saved.seen ||= this.saved.at; this.save();
  }
  reset() { this.saved.at = 0; this.save(); }
  results(fresh = false) {
    const token = this.token = {}, s = this.stats(), r = scoreTrip(s), done = s.ended, title = teamTitle(s), media = s.photos + s.videos;
    const facts = [['🗓️', s.days, '天'], ['🏙️', s.cities.length, '座城市'], ['🧭', s.km, '公里（約）'], ['📍', s.sights.length, '個景點'], ['🍽️', s.meals.length, '餐'], ['🏵️', s.wishes, '個願望'], ['🏅', s.badges.length, '枚徽章'], ['📸', media, '張照片影片'], ['📖', s.notes, '篇日誌'], ['🪙', s.coins, '枚金幣']].filter(x => x[1]);
    this.reveal(`<div class="fin-sheet ${fresh ? 'fresh' : ''}"><header><div><small>${done ? '¡MISIÓN CUMPLIDA!' : 'SO FAR'}</small><h2>${done ? '旅程結算' : '目前戰績'}</h2></div><button class="wbtn round" data-fin="close" aria-label="關閉">✕</button></header>
      <section class="fin-hero"><img src="${IMG('trophy')}" alt=""><div class="fin-grade" style="--c:${r.color}" aria-label="評級 ${r.grade}"><b>${r.grade}</b><i>${'★'.repeat(r.stars)}</i></div><h3>${esc(title)}</h3><p>${r.word}　<b data-count="${r.total}">${r.total}</b> 分</p></section>
      <div class="fin-cta"><p>${done ? '🎞️ 專屬你們的<b>經典回顧</b>做好了！' : '🎞️ 先看看到目前為止的<b>經典回顧</b>'}</p><button class="wbtn go big" data-fin="play">▶ 播放經典回顧</button><div><button class="wbtn" data-fin="video">🎬 存成影片</button><button class="wbtn" data-fin="poster">🖼️ 戰績圖</button></div><button class="fin-link" data-fin="edit">挑選照片、改團員獎項 ›</button></div>
      <h4>${done ? '🎁 結算獎勵' : `🔒 結算獎勵（${this.when} 返程起飛後打開）`}</h4><ul class="fin-gifts ${done ? '' : 'locked'}">${rewards(r).map((x, i) => `<li style="--n:${i}"><span>${x.img ? `<img src="${IMG(x.img)}" alt="">` : x.icon}</span><div><b>${esc(x.name)}</b><small>${esc(x.text)}</small></div><em>${done ? '✓' : '🔒'}</em></li>`).join('')}</ul>
      <h4>📊 這趟旅程</h4><div class="fin-facts">${facts.map(([icon, n, unit]) => `<div><span>${icon}</span><b data-count="${n}">${n.toLocaleString('en-US')}</b><small>${unit}</small></div>`).join('')}</div>${s.saved ? `<p class="fin-saved">💰 CP 值達人：比在台灣買省了約 <b>${nt(s.saved)}</b></p>` : ''}
      <h4>🧮 分數怎麼來的</h4><ul class="fin-score">${r.parts.map((p, i) => `<li><span>${p.icon} ${p.name}<small>${p.note}</small></span><i><u style="width:${p.got / p.max * 100}%;--n:${i}"></u></i><b>${p.got}<small>／${p.max}</small></b></li>`).join('')}</ul>
      ${s.badges.length ? `<h4>🏅 帶回家的徽章</h4><div class="fin-badges">${s.badges.map(b => `<span>${b.icon}<small>${esc(b.name)}</small></span>`).join('')}</div>` : ''}
      <p class="caption">景點和餐廳依行程時間計算；照片、願望和金幣來自這支手機。之後再補照片或願望，分數和回顧會跟著更新。</p>
      ${done ? '<div class="fin-row"><button class="wbtn" data-fin="trophy">🏆 去地圖看獎盃</button><button class="wbtn" data-fin="again">🎁 重看開箱</button></div>' : ''}${fresh ? paper(26) : ''}</div>`, 'results');
    if (fresh) { this.ctx.sfx.play('stamp'); this.count(token); }
  }
  count(token) {
    if (calm()) return; const list = [...this.el.querySelectorAll('[data-count]')], t0 = performance.now();
    const step = t => { if (this.token !== token) return; const k = Math.min(1, (t - t0) / 1400), e = 1 - (1 - k) ** 3; for (const b of list) b.textContent = Math.round(b.dataset.count * e).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }

  // ---------- choosing photos and the members' titles
  picked() { const all = this.media(); return new Set(this.saved.media ? this.saved.media.filter(id => all.some(m => m.id === id)) : FOUR.flatMap(c => autoPick(all, c, PER_CITY[c]).map(m => m.id))); }
  editor() {
    this.token = {}; const all = this.media().filter(m => m.kind !== 'note' && FOUR.includes(m.city)), on = this.picked(), off = new Set(this.saved.off), t = Number(this.ctx.now()), notes = this.media().some(m => m.kind === 'note' && m.text.trim().length >= 6), top = this.view === 'editor' ? this.el.scrollTop : 0;
    const groups = FOUR.map(c => [c, all.filter(m => m.city === c).sort((a, b) => a.at - b.at), MOMENTS.filter(m => m.city === c && Date.parse(m.at) <= t)]).filter(g => g[1].length || g[2].length);
    this.reveal(`<div class="fin-sheet"><header><div><small>DIRECTOR'S CUT</small><h2>回顧要放什麼</h2></div><button class="wbtn round" data-fin="back" aria-label="返回">✕</button></header>
      <p class="fin-lead">已選 <b>${on.size}</b> 張，最多 ${MAX_MEDIA} 張。${all.length ? '點一下加入或拿掉。' : '還沒有照片，會先用經典時刻來做；之後在景點加照片，回顧會自動換上。'}</p>${this.saved.media || off.size ? '<button class="fin-link" data-fin="auto">↺ 恢復自動挑選</button>' : ''}
      ${groups.map(([c, media, moments]) => `<section class="fin-pick"><h4 style="--c:${CITY[c].c}">${CITY[c].zh}</h4>${media.length ? `<div class="fin-grid">${media.map(m => { const src = this.ctx.memories.store.thumb(m.id), i = on.has(m.id); return `<button data-fin="pick" data-id="${esc(m.id)}" class="${i ? 'on' : ''}" aria-pressed="${i}" aria-label="${m.kind === 'video' ? '影片' : '照片'}：${esc(m.text || m.place)}">${src ? `<img src="${src}" alt="" loading="lazy" decoding="async">` : '<span>🖼️</span>'}${m.kind === 'video' ? '<i>▶</i>' : ''}<em>${i ? '✓' : ''}</em></button>`; }).join('')}</div>` : ''}
        ${moments.length ? `<p class="caption">經典時刻（照片不夠時用插圖補上；沒去的可以關掉）</p><div class="fin-chips">${moments.map(m => `<button data-fin="moment" data-id="${esc(m.id)}" class="${off.has(m.id) ? '' : 'on'}" aria-pressed="${!off.has(m.id)}">${m.emoji} ${esc(m.text)}</button>`).join('')}</div>` : ''}</section>`).join('')}
      ${notes ? `<section class="fin-pick"><h4>日誌</h4><div class="fin-chips"><button data-fin="quote" class="${this.saved.quote ? 'on' : ''}" aria-pressed="${!!this.saved.quote}">📖 放一段我們寫的心得</button></div></section>` : ''}
      <section class="fin-pick"><h4>🏆 最佳團員獎</h4><div class="fin-awards">${this.ctx.team.map((m, i) => `<label><img src="${IMG(`p${i}`)}" alt=""><b>${esc(m.name)}</b><input data-award="${m.id}" maxlength="10" value="${esc(awardOf(m.id, this.saved.awards))}" aria-label="${esc(m.name)} 的獎項" enterkeyhint="done"><button class="wbtn round" type="button" data-fin="dice" data-id="${m.id}" aria-label="換一個獎項">🎲</button></label>`).join('')}</div></section>
      <div class="fin-foot"><button class="wbtn go big" data-fin="play">▶ 播放看看</button></div></div>`, 'editor'); this.el.scrollTop = top;
  }
  choose(id) {
    const on = this.picked(); if (on.has(id)) on.delete(id); else { if (on.size >= MAX_MEDIA) return this.ctx.toast(`最多放 ${MAX_MEDIA} 張，先拿掉幾張吧`); on.add(id); }
    this.saved.media = [...on]; this.save(); this.ctx.sfx.play('tap'); this.editor(); this.el.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }

  // ---------- the player
  wake() { try { this.ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (this.ac.state !== 'running') this.ac.resume?.()?.catch?.(() => {}); } catch {} return this.ac; } // has to happen inside the tap itself
  async play() {
    if (this.job) return; this.wake(); this.stopShow(); const data = this.data(), film = this.film(data), show = this.show = { film, data, t: 0, scene: -1, playing: true, hold: true, src: null };
    if (this.player.hidden) { this.back ||= document.activeElement; this.player.hidden = false; document.body.classList.add('fin-open'); document.querySelector('#app').inert = true; this.ctx.onOpen?.(true); this.hush(); }
    this.el.inert = true; this.player.className = 'rc-player';
    this.player.innerHTML = `<div class="rc-frame"><canvas width="720" height="1280" aria-label="經典回顧動畫"></canvas><div class="rc-bars" aria-hidden="true">${film.scenes.map(s => `<i style="flex:${s.beats}"><u></u></i>`).join('')}</div>
      <button class="rc-side prev" data-fin="prev" aria-label="上一段"></button><button class="rc-side mid" data-fin="pause" aria-label="暫停或繼續"></button><button class="rc-side next" data-fin="next" aria-label="下一段"></button>
      <div class="rc-top"><button class="wbtn round" data-fin="sound" aria-label="配樂">${this.saved.mute ? '🔇' : '🔊'}</button><button class="wbtn round" data-fin="stop" aria-label="關閉回顧">✕</button></div><div class="rc-wait"><div class="world-spinner"></div><p>正在沖洗照片…</p></div><div class="rc-paused" aria-hidden="true">▶</div>
      <div class="rc-end" hidden><h2>¡Hasta la próxima!</h2><p>分享給朋友看看你們的戰績</p><button class="wbtn go big" data-fin="video">🎬 存成影片分享</button><button class="wbtn" data-fin="poster">🖼️ 分享戰績圖</button><button class="wbtn" data-fin="replay">🔁 再看一次</button><button class="wbtn" data-fin="stop">完成</button></div></div>`;
    show.g = this.player.querySelector('canvas').getContext('2d', { alpha: false }); show.bars = [...this.player.querySelectorAll('.rc-bars u')]; this.player.querySelector('[data-fin="stop"]').focus({ preventScroll: true });
    if (this.ac) musicBuffer(this.ac, data.line.phrases, film.seconds).then(b => { show.buffer = b; if (show === this.show && show.playing && !show.hold) this.sound(); }).catch(e => console.warn('[recap]', e));
    await film.base(); if (this.show !== show) return; show.last = performance.now(); this.lock(); requestAnimationFrame(t => this.frame(show, t));
  }
  lock() { navigator.wakeLock?.request('screen').then(l => { if (this.show?.playing) { this.awake?.release?.(); this.awake = l; } else l.release(); }, () => {}); }
  sound() {
    const s = this.show; this.silence(); if (!s?.buffer || this.saved.mute || !this.ac) return; try { this.ac.resume?.()?.catch?.(() => {}); } catch {}
    s.src = this.ac.createBufferSource(); s.src.buffer = s.buffer; s.src.connect(this.ac.destination); s.src.start(0, Math.min(s.t, s.buffer.duration - .01)); s.zero = this.ac.currentTime - s.t;
  }
  silence() { const s = this.show; if (s?.src) { try { s.src.stop(); } catch {} s.src.disconnect(); s.src = null; } }
  frame(s, now) {
    if (this.show !== s) return; const dt = Math.min(.1, Math.max(0, (now - s.last) / 1000)); s.last = now; const film = s.film;
    const at = film.at(s.t).i; if (at !== s.scene) { s.scene = at; s.ready = false; film.ready(s.t).then(() => { if (s.scene === at) s.ready = true; }); s.asked = now; }
    if (!s.ready) { if (!s.hold && now - s.asked > 60) { s.hold = true; this.silence(); } this.player.classList.toggle('loading', s.hold && now - s.asked > 350); return requestAnimationFrame(t => this.frame(s, t)); }
    if (s.hold) { s.hold = false; this.player.classList.remove('loading'); if (s.playing) this.sound(); }
    if (s.playing) { s.t += dt; if (s.src && this.ac.state === 'running') { const want = this.ac.currentTime - s.zero - (this.ac.outputLatency || 0); if (Math.abs(want - s.t) > .09) s.t = Math.max(0, want); } }
    if (s.t >= film.seconds - .05) { s.t = film.seconds - .05; if (s.playing) this.ending(); }
    film.live(s.t, s.playing); film.draw(s.g, s.t);
    const b = film.at(s.t); s.bars.forEach((u, i) => { u.style.transform = `scaleX(${i < b.i ? 1 : i > b.i ? 0 : b.b / b.scene.beats})`; });
    requestAnimationFrame(t => this.frame(s, t));
  }
  ending() { const s = this.show; s.playing = false; s.over = true; this.silence(); this.player.classList.add('over'); const end = this.player.querySelector('.rc-end'); end.hidden = false; end.querySelector('button').focus({ preventScroll: true }); this.awake?.release?.(); }
  pause(on = false) { const s = this.show; if (!s || s.over) return; s.playing = on; this.player.classList.toggle('held', !on); if (on) { if (!s.hold) this.sound(); this.lock(); } else { this.silence(); this.awake?.release?.(); } }
  jump(to) {
    const s = this.show; if (!s) return; if (s.over) { s.over = false; s.playing = true; this.player.classList.remove('over'); this.player.querySelector('.rc-end').hidden = true; this.lock(); }
    const i = typeof to === 'number' ? to : s.scene; s.t = i >= s.film.scenes.length ? s.film.seconds - .1 : s.film.start(Math.max(0, i)) + .001; if (!s.playing) this.pause(true); else if (!s.hold) this.sound();
  }
  stopShow() { const s = this.show; if (!s) return; this.silence(); this.show = null; s.film.dispose(); this.awake?.release?.(); this.awake = null; this.player.innerHTML = ''; }
  stop() { this.stopShow(); this.player.hidden = true; this.el.inert = false; if (this.el.hidden) this.close(); else this.el.querySelector('[data-fin="play"]')?.focus({ preventScroll: true }); }

  // ---------- saving and sharing
  async video() {
    if (this.job) return; const ac = this.wake(); if (this.show) { this.stopShow(); this.player.hidden = true; } this.el.inert = false; this.token = {}; const data = this.data();
    const sign = JSON.stringify([data.content, data.score.total, data.title, data.awards, data.preview]); if (this.result?.sign === sign) return this.ready(this.result);
    const job = this.job = new AbortController();
    this.reveal(`<div class="fin-sheet fin-work"><header><div><small>MAKING OF</small><h2>正在製作影片</h2></div></header><div class="fin-reel" aria-hidden="true"><img src="${IMG('p1')}" alt=""><span>🎬</span></div><div class="fin-bar" role="progressbar" aria-label="製作進度" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="fin-now" aria-live="polite">準備中…</p><p class="caption">影片在你的手機裡製作，照片不會上傳。請讓畫面開著，先不要切到別的 App。</p><div class="fin-row"><button class="wbtn" data-fin="cancel">取消</button></div></div>`, 'work');
    const bar = this.el.querySelector('.fin-bar'), text = this.el.querySelector('.fin-now'), t0 = performance.now(); let shown = -1;
    const onProgress = (k, live) => { const p = Math.floor(k * 100); if (live) bar.dataset.live = '1'; if (p === shown) return; shown = p; bar.firstChild.style.width = `${p}%`; bar.setAttribute('aria-valuenow', p); const left = (performance.now() - t0) / 1000 * (1 - k) / k; text.textContent = `${p}%${k > .06 ? `・大約還要 ${left > 75 ? `${Math.ceil(left / 60)} 分鐘` : `${Math.max(5, Math.ceil(left / 5) * 5)} 秒`}` : ''}${bar.dataset.live ? '（這支手機會一邊播放一邊錄）' : ''}`; };
    try {
      const file = await exportVideo({ makeRecap: () => this.film(data), phrases: data.line.phrases, ac, onProgress, signal: job.signal, only: this.only }); this.job = null;
      this.forget(); this.result = { kind: 'video', file, url: URL.createObjectURL(file), sign }; this.ctx.sfx.play('levelup'); navigator.vibrate?.(60); this.ready(this.result);
    } catch (error) { this.job = null; if (error.name === 'AbortError') this.ctx.toast('已取消製作影片'); else { console.error(error); this.ctx.toast(`影片沒有做成（${error.message || '請再試一次'}）。也可以播放回顧時用手機的螢幕錄影。`); } if (this.view === 'work') this.results(); }
  }
  forget() { if (this.result) { const url = this.result.url; setTimeout(() => URL.revokeObjectURL(url), 2000); this.result = null; } }
  async poster() {
    if (this.job) return; const data = this.data(), film = this.film(data);
    try { const file = await posterFile(film); if (this.show) { this.stopShow(); this.player.hidden = true; } this.el.inert = false; if (this.picture) URL.revokeObjectURL(this.picture); this.picture = URL.createObjectURL(file); this.ready({ kind: 'image', file, url: this.picture }); } catch (error) { this.ctx.toast(`戰績圖沒有做成：${error.message}`); } finally { film.dispose(); }
  }
  ready(r) {
    this.token = {}; this.out = r; const can = navigator.canShare?.({ files: [r.file] }), v = r.kind === 'video';
    this.reveal(`<div class="fin-sheet fin-done"><header><div><small>LISTO!</small><h2>${v ? '影片做好了！' : '戰績圖'}</h2></div><button class="wbtn round" data-fin="back" aria-label="返回">✕</button></header>${v ? `<video src="${r.url}" controls playsinline preload="metadata" poster="${IMG('night')}"></video>` : `<img class="fin-poster" src="${r.url}" alt="我們的西班牙戰績圖">`}
      <div class="fin-row big">${can ? `<button class="wbtn go big" data-fin="share">📤 分享／存到相簿</button>` : ''}<a class="wbtn ${can ? '' : 'go big'}" href="${r.url}" download="${esc(r.file.name)}">⬇️ 下載${v ? `影片（${mb(r.file.size)}）` : '圖片'}</a></div><p class="caption">${can ? `按「分享」可以直接傳 LINE、Instagram；要存進相簿選「儲存${v ? '影片' : '影像'}」。` : '下載後就能傳給朋友。'}${v && r.file.type.includes('webm') ? '這個瀏覽器做的是 WebM 檔，iPhone 可能打不開。' : ''}</p>
      <div class="fin-row">${v ? '<button class="wbtn" data-fin="poster">🖼️ 戰績圖</button>' : '<button class="wbtn" data-fin="video">🎬 存成影片</button>'}<button class="wbtn" data-fin="edit">✏️ 換照片</button></div></div>`, 'ready');
  }
  async share() { try { await navigator.share({ files: [this.out.file] }); } catch (error) { if (error.name !== 'AbortError') this.ctx.toast('這裡不能直接分享，請按下載'); } }

  key(e) {
    if (!this.open) return; const s = this.show;
    if (e.key === 'Escape') { e.stopPropagation(); if (s) this.stop(); else if (this.job) this.job.abort(); else ['editor', 'ready'].includes(this.view) ? this.results() : this.close(); }
    else if (s && e.key === 'ArrowRight') this.jump(s.scene + 1); else if (s && e.key === 'ArrowLeft') this.jump(s.scene - 1);
    else if (s && e.key === ' ' && !/^(BUTTON|A|INPUT)$/.test(e.target.tagName)) { e.preventDefault(); this.pause(!s.playing); }
  }
  command(b) {
    const c = b.dataset.fin, s = this.show, sfx = this.ctx.sfx;
    if (c === 'open') { sfx.play('select'); this.show0(); } else if (c === 'close') { sfx.play('close'); this.close(); } else if (c === 'chest') this.unlock();
    else if (c === 'again') { sfx.play('select'); this.openChest(); } else if (c === 'back') { sfx.play('close'); this.results(); } else if (c === 'edit') { sfx.play('tap'); if (s) this.stop(); this.editor(); }
    else if (c === 'play') this.play(); else if (c === 'stop') { sfx.play('close'); this.stop(); } else if (c === 'prev') this.jump(s && s.t - s.film.start(s.scene) > 1.5 ? s.scene : s?.scene - 1); else if (c === 'next') this.jump(s?.scene + 1);
    else if (c === 'pause') this.pause(!s?.playing); else if (c === 'replay') this.jump(0);
    else if (c === 'sound') { this.saved.mute = !this.saved.mute; this.save(); b.textContent = this.saved.mute ? '🔇' : '🔊'; if (s?.playing && !s.hold) this.sound(); }
    else if (c === 'video') this.video(); else if (c === 'poster') this.poster(); else if (c === 'cancel') this.job?.abort(); else if (c === 'share') this.share();
    else if (c === 'pick') this.choose(b.dataset.id); else if (c === 'auto') { this.saved.media = null; this.saved.off = []; this.save(); sfx.play('tap'); this.editor(); }
    else if (c === 'moment') { const off = new Set(this.saved.off); off.has(b.dataset.id) ? off.delete(b.dataset.id) : off.add(b.dataset.id); this.saved.off = [...off]; this.save(); sfx.play('tap'); this.editor(); }
    else if (c === 'quote') { this.saved.quote = !this.saved.quote; this.save(); this.editor(); }
    else if (c === 'dice') { const list = AWARDS[b.dataset.id], i = list.indexOf(awardOf(b.dataset.id, this.saved.awards)); this.saved.awards[b.dataset.id] = list[(i + 1) % list.length]; this.save(); sfx.play('tap'); b.parentElement.querySelector('input').value = this.saved.awards[b.dataset.id]; }
    else if (c === 'trophy') { this.close(); this.ctx.showTrophy?.(); }
  }
}
