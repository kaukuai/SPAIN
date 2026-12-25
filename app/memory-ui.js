// Everything you see of the memories: the strip on a place card, the page of one place, the album,
// and the full-screen viewer that also plays them as a slideshow (used by the 3D memory tour).
import { MemoryStore, MOODS, byDay, countText, pickDate, sizeText, tourStops, backupParts } from './memories.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const local = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const dayText = d => { const x = new Date(`${d}T12:00:00Z`); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}（${WEEK[x.getUTCDay()]}）`; };
const clip = s => { const t = Math.round(s || 0); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const noteTime = i => Math.min(15000, 3500 + i.text.length * 110);

export class MemoryUI {
  // ctx: days(), visits(key), info(key), today(), dayOf(ms, city), team, who(), toast, sfx, music, walkTo(key), tour()
  constructor(ctx) {
    this.ctx = ctx; this.store = new MemoryStore(); this.page = null; this.busy = null;
    this.input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: 'image/*,video/*', hidden: true, id: 'mem-files' });
    this.zipInput = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: '.zip,application/zip', hidden: true, id: 'mem-zip' });
    this.sheet = Object.assign(document.createElement('div'), { className: 'mem-overlay', hidden: true });
    this.viewer = Object.assign(document.createElement('div'), { className: 'mem-viewer', hidden: true });
    for (const el of [this.sheet, this.viewer]) { el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); }
    this.sheet.setAttribute('aria-label', '旅行回憶'); this.viewer.setAttribute('aria-label', '回憶瀏覽');
    document.body.append(this.input, this.zipInput, this.sheet, this.viewer);
    this.input.addEventListener('change', () => { const files = [...this.input.files]; this.input.value = ''; if (files.length) this.addFiles(files, this.target); });
    this.zipInput.addEventListener('change', () => { const files = [...this.zipInput.files]; this.zipInput.value = ''; if (files.length) this.restore(files); });
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-mem]'); if (b) this.command(b, e); else if (e.target === this.sheet) this.close(); });
    document.addEventListener('keydown', e => this.key(e));
    this.sheet.addEventListener('input', e => { if (e.target.matches('textarea')) this.keepDraft(); });
    this.sheet.addEventListener('submit', e => { e.preventDefault(); this.saveNote(e.target); });
    this.viewer.addEventListener('submit', e => { e.preventDefault(); this.saveDetails(e.target); });
    this.gestures();
    this.store.addEventListener('change', () => { if (this.page && !this.note) this.draw(); });
  }
  tour() { return tourStops(this.store.all()); }
  view(key) { return this.play(byDay(this.store.at(key)).flatMap(d => d.items)); }
  get open() { return !!(this.page || this.show || this.busy); }
  load() { return this.store.load().catch(() => {}); }

  // ---------------------------------------------------------------- pieces for other pages
  thumb(i, extra = '') {
    const src = this.store.thumb(i.id);
    return `<button class="mem-thumb ${i.kind} ${extra}" data-mem="view" data-id="${esc(i.id)}" aria-label="${i.kind === 'note' ? '日誌' : i.kind === 'video' ? '影片' : '照片'}：${esc(i.text || i.place)}">${src ? `<img src="${src}" alt="" decoding="async">` : `<span class="mem-blank">${i.kind === 'video' ? '🎬' : '🖼️'}</span>`}${i.kind === 'video' ? `<i>▶ ${clip(i.dur)}</i>` : ''}</button>`;
  }
  // On the card of a place in the 3D world.
  strip(key) {
    const items = this.store.at(key), media = items.filter(i => i.kind !== 'note'), notes = items.filter(i => i.kind === 'note'), k = esc(key);
    if (!items.length) return `<section class="mem-strip empty"><span class="mem-cam" aria-hidden="true">📸</span><div><b>留下這裡的回憶</b><small>照片、影片和心得，下次走到這裡就會出現</small></div><div class="mem-row"><button class="wbtn go" data-mem="add" data-key="${k}">＋ 照片／影片</button><button class="wbtn" data-mem="write" data-key="${k}">✏️ 寫心得</button></div></section>`;
    const note = notes.at(-1);
    return `<section class="mem-strip"><header><h3>📖 我們的回憶<small>${countText(items)}</small></h3><button class="wbtn go mem-play" data-mem="play" data-key="${k}">▶ 播放</button></header>
      ${media.length ? `<div class="mem-scroll">${media.slice(0, 12).map(i => this.thumb(i, 'pola')).join('')}${media.length > 12 ? `<button class="mem-more" data-mem="place" data-key="${k}">＋${media.length - 12}<small>看全部</small></button>` : ''}</div>` : ''}
      ${note ? `<button class="mem-quote" data-mem="place" data-key="${k}"><span>${note.mood || '✍️'}</span><p>${esc(note.text)}</p>${this.name(note.who) ? `<cite>${esc(this.name(note.who))}・${dayText(note.date)}</cite>` : `<cite>${dayText(note.date)}</cite>`}</button>` : ''}
      <div class="mem-row"><button class="wbtn" data-mem="add" data-key="${k}">＋ 照片／影片</button><button class="wbtn" data-mem="write" data-key="${k}">✏️ 寫心得</button><button class="wbtn" data-mem="place" data-key="${k}">看全部</button></div></section>`;
  }
  // One quiet line under an itinerary entry: what is there already, or an invitation once we have been there.
  row(key, been) {
    const items = this.store.at(key), k = esc(key); if (!items.length && !been) return '';
    const media = items.filter(i => i.kind !== 'note'), notes = items.length - media.length;
    if (!items.length) return `<button class="mem-invite" data-mem="place" data-key="${k}">📸 加照片／心得</button>`;
    return `<div class="mem-line">${media.slice(0, 4).map(i => this.thumb(i)).join('')}<button class="mem-invite" data-mem="place" data-key="${k}">${media.length > 4 ? `＋${media.length - 4} ` : ''}${notes ? `📖 ${notes} 篇日誌` : '📸 回憶'} ›</button></div>`;
  }
  entryCard() {
    const items = this.store.all(), media = items.filter(i => i.kind !== 'note').slice(-4);
    return `<section class="mem-entry"><button data-mem="album"><span class="mem-pile" aria-hidden="true">${media.length ? media.map(i => this.store.thumb(i.id) ? `<img src="${this.store.thumb(i.id)}" alt="">` : '<i>🎬</i>').join('') : '<i>📸</i><i>🎬</i><i>📖</i>'}</span><span><b>回憶相簿</b><small>${items.length ? countText(items) : '每個景點都能放照片、影片和心得'}</small></span><em aria-hidden="true">›</em></button></section>`;
  }
  name(id) { return this.ctx.team.find(m => m.id === id)?.name || ''; }

  // ---------------------------------------------------------------- pages (one place / the whole album)
  openPlace(key, write = false) { this.page = { key }; this.note = null; if (write) this.edit(); this.reveal(); }
  openAlbum() { this.page = { album: true }; this.note = null; this.zips = null; this.reveal(); }
  reveal() {
    this.back ||= document.activeElement;
    this.sheet.hidden = false; document.body.classList.add('mem-open'); this.ctx.onOpen?.(true);
    this.draw(); this.sheet.firstChild.classList.add('enter'); this.sheet.querySelector('.mem-body').scrollTop = 0;
    (this.note ? this.sheet.querySelector('textarea') : this.sheet.querySelector('[data-mem="close"]'))?.focus({ preventScroll: true });
  }
  close() {
    if (this.busy) return this.ctx.toast('還在存檔，請稍等一下');
    this.page = this.note = this.zips = null; this.sheet.hidden = true; this.sheet.innerHTML = ''; this.closed();
  }
  closed() { if (this.page || this.show) return; document.body.classList.remove('mem-open'); this.ctx.onOpen?.(false); this.back?.focus?.({ preventScroll: true }); this.back = null; }
  draw() {
    if (!this.page) return;
    const old = this.sheet.querySelector('.mem-body'), top = old?.scrollTop || 0;
    const { title, sub, color, body } = this.page.album ? this.albumPage() : this.placePage(this.page.key);
    this.sheet.innerHTML = `<div class="mem-sheet"><header class="mem-head" style="--c:${color}"><div><small>${esc(sub)}</small><h2>${esc(title)}</h2></div><button class="wbtn round" data-mem="close" aria-label="關閉">✕</button></header><div class="mem-body">${body}</div>${this.progressHtml()}</div>`;
    this.sheet.querySelector('.mem-body').scrollTop = top;
  }
  progressHtml() {
    if (!this.busy) return '';
    return `<div class="mem-progress" role="status"><span>${esc(this.busy.text)}</span><div><i style="width:${Math.round(this.busy.k * 100)}%"></i></div></div>`;
  }
  progress(text, k) {
    this.busy = text ? { text, k } : null;
    const el = this.sheet.querySelector('.mem-progress');
    if (el && text) { el.firstChild.textContent = text; el.querySelector('i').style.width = `${Math.round(k * 100)}%`; }
    else if (el) el.remove(); else if (text) this.sheet.querySelector('.mem-sheet')?.insertAdjacentHTML('beforeend', this.progressHtml());
  }
  placePage(key) {
    const items = this.store.at(key), info = this.ctx.info(key), k = esc(key);
    const days = byDay(items).map(d => `<section class="mem-day"><h3>${dayText(d.date)}</h3><div class="mem-grid">${d.items.filter(i => i.kind !== 'note').map(i => this.thumb(i)).join('')}</div>${d.items.filter(i => i.kind === 'note').map(i => this.noteCard(i)).join('')}</section>`).join('');
    const body = `<div class="mem-row big"><button class="wbtn go" data-mem="add" data-key="${k}">＋ 照片／影片</button>${this.note ? '' : `<button class="wbtn" data-mem="write" data-key="${k}">✏️ 寫心得</button>`}${items.length ? `<button class="wbtn" data-mem="play" data-key="${k}">▶ 播放</button>` : ''}</div>
      ${this.note ? this.noteForm() : ''}
      ${days || (this.note ? '' : `<div class="mem-empty"><div class="mem-pile big" aria-hidden="true"><i>📸</i><i>🎬</i><i>📖</i></div><b>這裡還是空白的一頁</b><p>一次可以選很多張照片和影片。以後在 3D 地圖走到這裡，就會看到它們。</p></div>`)}
      ${items.length ? `<p class="caption">點照片可以放大、加說明、改日期或刪除。照片會縮到 ${2048} 像素存在這支手機，原檔仍請留在手機相簿。</p>` : ''}`;
    return { title: info.zh, sub: `${info.cityName ? `${info.cityName}・` : ''}${items.length ? countText(items) : '我們的回憶'}`, color: info.color, body };
  }
  noteCard(i) {
    return `<article class="mem-note"><button class="mem-note-edit" data-mem="edit" data-id="${esc(i.id)}" aria-label="修改這篇日誌">✏️</button><span class="mem-mood">${i.mood || '✍️'}</span><p>${esc(i.text)}</p><footer>${this.name(i.who) ? `${esc(this.name(i.who))}・` : ''}${dayText(i.date)}</footer></article>`;
  }
  albumPage() {
    const items = this.store.all(), stops = tourStops(items), days = [...new Set(stops.map(s => s.date))], trip = this.ctx.days();
    const since = Number(local.get('spain-mem-backup')) || 0, fresh = items.filter(i => i.updated > since).length;
    const list = days.map(date => { const d = trip.find(x => x.date === date); return `<section class="mem-day"><h3>${d ? `DAY ${trip.indexOf(d) + 1}・` : ''}${dayText(date)}${d ? `<small>${esc(d.city)}</small>` : ''}</h3>${stops.filter(s => s.date === date).map(s => { const media = s.items.filter(i => i.kind !== 'note'), notes = s.items.filter(i => i.kind === 'note'); return `<article class="mem-place"><header><button data-mem="place" data-key="${esc(s.key)}"><b>${esc(this.ctx.info(s.key, s).zh)}</b> ›</button><button class="mem-walk" data-mem="walk" data-key="${esc(s.key)}">🚶 走過去看</button></header>${media.length ? `<div class="mem-scroll">${media.map(i => this.thumb(i)).join('')}</div>` : ''}${notes.map(n => `<p class="mem-line-note">${n.mood || '✍️'} ${esc(n.text)}</p>`).join('')}</article>`; }).join('')}</section>`; }).join('');
    const body = `${items.length ? `<div class="mem-row big"><button class="wbtn go" data-mem="tour">🎞️ 開始回憶之旅</button></div><p class="caption center">團隊會在 3D 地圖照時間順序走過每一站，邊走邊播放照片、影片和日誌。</p>` : `<div class="mem-empty"><div class="mem-pile big" aria-hidden="true"><i>📸</i><i>🎬</i><i>📖</i></div><b>相簿還是空的</b><p>在 3D 地圖點任何一個景點，或在「行程」頁找到去過的地方，就能加照片、影片和心得。</p></div>`}
      ${list}
      <section class="mem-backup"><h3>💾 備份與還原</h3><p>${items.length ? `目前 ${countText(items)}，共 ${sizeText(this.store.bytes())}，<b>只存在這支手機的 App 裡</b>。刪除 App 或換手機會不見，記得備份。` : '換手機，或想拿到團員的回憶，可以從備份檔還原。'}</p>
      ${items.length ? `<p class="caption">${since ? `上次備份：${new Date(since).toLocaleDateString('zh-TW')}${fresh ? `，之後又新增或修改 ${fresh} 筆` : '，都備份好了 ✅'}` : '還沒有備份過。'}</p>` : ''}
      ${this.zips ? this.zipHtml() : ''}
      <div class="mem-row">${items.length ? `<button class="wbtn ${fresh ? 'go' : ''}" data-mem="backup">製作備份檔</button>` : ''}<button class="wbtn" data-mem="restore">從備份檔還原</button></div>
      <p class="caption">備份檔是一般的 ZIP，電腦也能直接打開看。傳給團員按「從備份檔還原」，兩邊的回憶會合併，不會互相覆蓋。</p></section>`;
    return { title: '回憶相簿', sub: items.length ? countText(items) : '¡VAMOS! 西班牙大冒險', color: '#ffd23f', body };
  }
  zipHtml() {
    return `<div class="mem-zips">${this.zips.map((z, n) => `<div><span>📦 ${esc(z.name)}<small>${sizeText(z.file.size)}</small></span>${navigator.canShare?.({ files: [z.file] }) ? `<button class="wbtn go" data-mem="zip-share" data-n="${n}">存到檔案／傳送</button>` : ''}<a class="wbtn" href="${z.url}" download="${esc(z.name)}" data-mem="zip-save" data-n="${n}">下載</a></div>`).join('')}</div>`;
  }

  // ---------------------------------------------------------------- adding photos and videos
  dateFor(key) { const days = this.ctx.days().map(d => d.date); return (taken, sure) => pickDate(taken, this.ctx.visits(key), days, this.ctx.today(), sure); }
  async addFiles(files, key) {
    if (this.busy) return this.ctx.toast('上一批還在存，請稍等');
    if (!key) return;
    this.page = { key }; this.reveal();
    const info = this.ctx.info(key), pick = this.dateFor(key), out = { ok: 0, same: 0, bad: [] };
    for (const [n, file] of files.entries()) {
      this.progress(`正在存入 ${n + 1}／${files.length}…`, (n + .3) / files.length);
      try {
        const item = await this.store.addFile(file, { key, place: info.zh, city: info.city, who: this.ctx.who(), dateOf: (at, day, sure) => pick(day || this.ctx.dayOf(at, info.city), sure) });
        item ? out.ok++ : out.same++;
      } catch (error) { console.warn('[memories]', error); out.bad.push(error.message || '無法讀取'); if (/空間不足/.test(error.message)) break; }
    }
    this.progress(); this.draw();
    if (out.ok) { this.ctx.sfx.play('stamp'); navigator.vibrate?.(20); }
    this.ctx.toast([out.ok ? `📸 已存入 ${out.ok} 個檔案` : '', out.same ? `${out.same} 個已經在這裡了` : '', out.bad.length ? `${out.bad.length} 個沒存成功：${out.bad[0]}` : ''].filter(Boolean).join('；'));
  }

  // ---------------------------------------------------------------- journal
  draftKey(key) { return `spain-mem-draft:${key}`; }
  edit(id) {
    const i = id && this.store.items.get(id), key = this.page.key; let draft = null;
    if (!i) try { draft = JSON.parse(local.get(this.draftKey(key))); } catch {}
    this.note = i ? { id: i.id, text: i.text, mood: i.mood, date: i.date, who: i.who } : { text: '', mood: '', date: this.dateFor(key)(this.ctx.today(), false), who: this.ctx.who(), ...draft };
  }
  noteForm() {
    const n = this.note;
    return `<form class="mem-form"><div class="mem-chips" role="group" aria-label="心情">${MOODS.map(m => `<button type="button" class="${n.mood === m ? 'on' : ''}" data-mem="mood" data-v="${m}" aria-pressed="${n.mood === m}">${m}</button>`).join('')}</div>
      <textarea name="text" rows="5" maxlength="5000" placeholder="今天在這裡看到什麼、吃了什麼、誰做了什麼傻事？" aria-label="日誌內容">${esc(n.text)}</textarea>
      <div class="mem-chips names" role="group" aria-label="誰寫的">${this.ctx.team.map(m => `<button type="button" class="${n.who === m.id ? 'on' : ''}" data-mem="who" data-v="${m.id}" aria-pressed="${n.who === m.id}">${esc(m.name)}</button>`).join('')}</div>
      <label class="mem-date">日期 ${this.dateSelect(n.date)}</label>
      <div class="mem-row"><button class="wbtn go">儲存日誌</button><button type="button" class="wbtn" data-mem="cancel">取消</button>${n.id ? `<button type="button" class="wbtn danger" data-mem="remove" data-id="${esc(n.id)}">刪除</button>` : ''}</div></form>`;
  }
  dateSelect(value) {
    const days = this.ctx.days(), all = days.some(d => d.date === value) ? days : [{ date: value, city: '' }, ...days];
    return `<select name="date">${all.map(d => `<option value="${d.date}" ${d.date === value ? 'selected' : ''}>${dayText(d.date)} ${esc(d.city)}</option>`).join('')}</select>`;
  }
  pull() { const f = this.sheet.querySelector('.mem-form'); if (f && this.note) { this.note.text = f.text.value; this.note.date = f.date.value; } }
  keepDraft() { this.pull(); if (this.note && !this.note.id) local.set(this.draftKey(this.page.key), this.note.text.trim() ? JSON.stringify(this.note) : ''); }
  async saveNote(form) {
    this.pull(); const n = this.note, key = this.page.key, info = this.ctx.info(key);
    if (!n.text.trim()) { form.text.focus(); return this.ctx.toast('先寫幾個字吧'); }
    try {
      await this.store.saveNote({ ...n, text: n.text.trim(), key, place: info.zh, city: info.city });
      if (!n.id) local.set(this.draftKey(key), '');
      this.note = null; this.draw(); this.ctx.sfx.play('stamp'); this.ctx.toast('📖 日誌寫好了');
    } catch (error) { this.ctx.toast(`沒有存成功：${error.message}`); }
  }

  // ---------------------------------------------------------------- backup
  async backup() {
    if (this.busy) return;
    const parts = backupParts(this.store.all()), names = Object.fromEntries(this.ctx.team.map(m => [m.id, m.name])), day = this.ctx.today().replaceAll('-', ''), started = Date.now(); const zips = [];
    try {
      for (const [n, items] of parts.entries()) {
        const text = parts.length > 1 ? `正在製作備份 ${n + 1}／${parts.length}…` : '正在製作備份…'; this.progress(text, n / parts.length);
        const blob = await this.store.backup(items, names, k => this.progress(text, (n + k) / parts.length));
        const name = `spain-memories-${day}${parts.length > 1 ? `-${n + 1}` : ''}.zip`;
        zips.push({ name, file: new File([blob], name, { type: 'application/zip' }), url: URL.createObjectURL(blob) });
      }
      this.zips?.forEach(z => URL.revokeObjectURL(z.url)); this.zips = zips; this.zipAt = started; this.progress(); this.draw();
      this.sheet.querySelector('.mem-zips')?.scrollIntoView({ block: 'center' });
      this.ctx.toast('備份檔做好了，請按按鈕存起來');
    } catch (error) { this.progress(); this.draw(); this.ctx.toast(`備份沒有完成：${error.message}`); }
  }
  saved(n) { const z = this.zips?.[n]; if (!z) return; z.saved = true; if (this.zips.every(x => x.saved)) local.set('spain-mem-backup', String(this.zipAt)); }
  async restore(files) {
    if (this.busy) return;
    const sum = { added: 0, updated: 0, same: 0, failed: 0 };
    try {
      for (const [n, f] of files.entries()) { this.progress('正在還原…', n / files.length); const r = await this.store.restore(f, k => this.progress('正在還原…', (n + k) / files.length)); for (const k in sum) sum[k] += r[k]; }
      this.ctx.toast(`還原完成：新增 ${sum.added}、更新 ${sum.updated}、原本就有 ${sum.same}${sum.failed ? `、失敗 ${sum.failed}` : ''}`);
      if (sum.added) this.ctx.sfx.play('levelup');
    } catch (error) { this.ctx.toast(`還原沒有完成：${error.message}`); }
    this.progress(); this.draw();
  }

  // ---------------------------------------------------------------- full-screen viewer and slideshow
  // Resolves 'done' after the last slide of a slideshow, 'closed' when somebody closes it.
  play(items, { start = 0, auto = true, title = '' } = {}) {
    this.stop('closed');
    if (!items.length) return Promise.resolve('done');
    this.back ||= document.activeElement;
    this.show = { items, i: start, auto, title, urls: new Map(), token: 0 };
    this.viewer.innerHTML = `<div class="mv-bars" aria-hidden="true"></div><header><div><b></b><small></small></div><button data-mem="v-play" aria-label="播放或暫停"></button><button data-mem="v-close" aria-label="關閉">✕</button></header><div class="mv-stage"></div><button class="mv-nav prev" data-mem="v-prev" aria-label="上一張">‹</button><button class="mv-nav next" data-mem="v-next" aria-label="下一張">›</button><footer></footer>`;
    this.viewer.hidden = false; document.body.classList.add('mem-open'); this.ctx.onOpen?.(true);
    this.viewer.querySelector('[data-mem="v-close"]').focus({ preventScroll: true });
    return new Promise(resolve => { this.show.resolve = resolve; this.slide(start); });
  }
  stop(how) {
    const s = this.show; if (!s) return;
    this.show = null; clearTimeout(s.timer); s.video?.pause(); this.ctx.music.hush(false);
    this.viewer.hidden = true; this.viewer.innerHTML = ''; for (const u of s.urls.values()) URL.revokeObjectURL(u);
    this.closed(); s.resolve?.(how);
  }
  async url(s, i) {
    if (!i || i.kind === 'note') return '';
    if (!s.urls.has(i.id)) { const f = await this.store.file(i.id).catch(() => null); if (!f || s !== this.show) return ''; if (!s.urls.has(i.id)) s.urls.set(i.id, URL.createObjectURL(f)); }
    return s.urls.get(i.id);
  }
  async slide(n) {
    const s = this.show; if (!s) return;
    if (n >= s.items.length) { if (s.auto) return this.stop('done'); n = s.items.length - 1; }
    s.i = Math.max(0, n); const my = ++s.token, i = s.items[s.i]; clearTimeout(s.timer); s.editing = false; s.video?.pause(); s.video = null;
    for (const [id, u] of s.urls) if (!s.items.slice(Math.max(0, s.i - 1), s.i + 3).some(x => x.id === id)) { URL.revokeObjectURL(u); s.urls.delete(id); }
    const url = await this.url(s, i); if (my !== s.token || s !== this.show) return;
    const stage = this.viewer.querySelector('.mv-stage'), el = document.createElement('div'), thumb = this.store.thumb(i.id);
    el.className = `mv-slide ${i.kind}`;
    el.innerHTML = i.kind === 'note' ? `<article class="mem-note big"><span class="mem-mood">${i.mood || '✍️'}</span><p>${esc(i.text)}</p><footer>${this.name(i.who) ? `${esc(this.name(i.who))}・` : ''}${dayText(i.date)}・${esc(i.place)}</footer></article>`
      : `${thumb ? `<div class="mv-blur" style="background-image:url('${thumb}')"></div>` : ''}${!url ? '<p class="mv-lost">這個檔案讀不出來了</p>' : i.kind === 'photo' ? `<img src="${url}" alt="${esc(i.text || i.place)}" class="kb${s.i % 3}">` : `<video src="${url}" ${thumb ? `poster="${thumb}"` : ''} playsinline controls preload="auto"></video><button class="mv-unmute" data-mem="v-sound" hidden>🔇 點一下開聲音</button>`}`;
    const old = [...stage.children]; stage.append(el); requestAnimationFrame(() => el.classList.add('on')); setTimeout(() => old.forEach(o => o.remove()), 380);
    s.video = el.querySelector('video'); this.ctx.music.hush(!!s.video);
    if (s.video) {
      s.video.addEventListener('ended', () => { if (this.show === s && s.token === my && s.auto) this.slide(s.i + 1); });
      s.video.play().catch(() => { if (!s.video || s.token !== my) return; s.video.muted = true; el.querySelector('.mv-unmute').hidden = false; s.video.play().catch(() => {}); });
    }
    this.chrome(); this.schedule();
    this.url(s, s.items[s.i + 1]);
  }
  chrome() {
    const s = this.show, i = s.items[s.i], q = x => this.viewer.querySelector(x);
    this.viewer.classList.toggle('playing', s.auto);
    q('header b').textContent = s.title || i.place; q('header small').textContent = `${dayText(i.date)}・${s.i + 1}／${s.items.length}`;
    q('[data-mem="v-play"]').textContent = s.auto ? '⏸' : '▶'; q('.prev').hidden = s.i === 0; q('.next').hidden = !s.auto && s.i === s.items.length - 1;
    q('.mv-bars').innerHTML = s.items.length <= 40 ? s.items.map((_, n) => `<i class="${n < s.i ? 'full' : n === s.i ? 'now' : ''}" style="--t:${this.length(i)}ms"><b></b></i>`).join('') : '';
    const f = q(':scope>footer'); // a journal slide has a footer of its own
    if (i.kind === 'note') f.innerHTML = '';
    else f.innerHTML = `${i.text ? `<p>${esc(i.text)}</p>` : ''}<div class="mv-tools"><button data-mem="v-edit">✏️ ${i.text ? '改說明' : '加說明'}</button>${navigator.canShare ? '<button data-mem="v-share">⬆️ 分享</button>' : ''}<button data-mem="v-remove">🗑️ 刪除</button></div>`;
  }
  length(i) { return i.kind === 'note' ? noteTime(i) : i.kind === 'video' ? Math.max(2000, (i.dur || 20) * 1000) : 4500; }
  schedule() {
    const s = this.show; clearTimeout(s.timer); if (!s.auto || s.editing) return;
    const i = s.items[s.i], my = s.token;
    s.timer = setTimeout(() => { if (this.show === s && s.token === my) this.slide(s.i + 1); }, i.kind === 'video' && s.video ? this.length(i) + 20000 : i.kind === 'video' ? 1500 : this.length(i));
  }
  pause() { const s = this.show; if (!s?.auto) return; s.auto = false; clearTimeout(s.timer); this.chrome(); }
  editDetails() {
    const s = this.show, i = s.items[s.i]; this.pause(); s.editing = true; s.video?.pause();
    this.viewer.querySelector(':scope>footer').innerHTML = `<form class="mv-form"><input name="text" maxlength="200" placeholder="這張的說明" value="${esc(i.text)}" aria-label="說明"><label>日期 ${this.dateSelect(i.date)}</label><div class="mem-row"><button class="wbtn go">儲存</button><button type="button" class="wbtn" data-mem="v-cancel">取消</button></div></form>`;
    this.viewer.querySelector('input').focus();
  }
  async saveDetails(form) {
    const s = this.show, i = s.items[s.i];
    try { await this.store.update(i.id, { text: form.text.value.trim(), date: form.date.value }); s.items[s.i] = this.store.items.get(i.id); s.editing = false; this.chrome(); this.ctx.toast('已儲存'); }
    catch (error) { this.ctx.toast(`沒有存成功：${error.message}`); }
  }
  async removeItem(id) {
    const i = this.store.items.get(id); if (!i) return;
    if (!confirm(i.kind === 'note' ? '要刪除這篇日誌嗎？' : `要從 App 刪除這${i.kind === 'photo' ? '張照片' : '段影片'}嗎？手機相簿裡的原檔不受影響。`)) return;
    await this.store.remove(id); this.ctx.sfx.play('close');
    if (this.note?.id === id) { this.note = null; this.draw(); }
    const s = this.show; if (s) { s.items = s.items.filter(x => x.id !== id); s.items.length ? this.slide(Math.min(s.i, s.items.length - 1)) : this.stop('closed'); }
  }
  async shareItem() {
    const s = this.show, i = s.items[s.i], blob = await this.store.file(i.id); this.pause(); if (!blob) return;
    const file = new File([blob], `${i.place || 'spain'}-${i.date}.${i.kind === 'photo' ? 'jpg' : i.type === 'video/quicktime' ? 'mov' : 'mp4'}`, { type: i.type });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {}); else this.ctx.toast('這個瀏覽器不能直接分享檔案');
  }
  gestures() {
    let from = null;
    this.viewer.addEventListener('pointerdown', e => { from = e.target.closest('button,form,video') ? null : { x: e.clientX, y: e.clientY }; });
    this.viewer.addEventListener('pointerup', e => {
      if (!from || !this.show || this.show.editing) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y; from = null;
      if (dy > 90 && dy > Math.abs(dx) * 1.4) return this.stop('closed');
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) return this.slide(this.show.i + (dx < 0 ? 1 : -1));
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) this.slide(this.show.i + (e.clientX > innerWidth / 3 ? 1 : -1));
    });
  }
  key(e) {
    if (this.show) { if (e.key === 'Escape') this.stop('closed'); else if (!this.show.editing && e.key === 'ArrowRight') this.slide(this.show.i + 1); else if (!this.show.editing && e.key === 'ArrowLeft') this.slide(this.show.i - 1); }
    else if (this.page && e.key === 'Escape') this.close();
  }

  command(b, e) {
    const c = b.dataset.mem, key = b.dataset.key, s = this.show;
    e.stopPropagation?.();
    if (c === 'close') this.close();
    else if (c === 'add') { this.target = key; this.input.click(); }
    else if (c === 'place') { this.ctx.sfx.play('tap'); this.openPlace(key); }
    else if (c === 'write') { this.ctx.sfx.play('tap'); this.openPlace(key, true); }
    else if (c === 'edit') { this.edit(b.dataset.id); this.draw(); this.sheet.querySelector('.mem-form').scrollIntoView({ block: 'center' }); }
    else if (c === 'cancel') { this.note = null; this.draw(); }
    else if (c === 'mood') { this.pull(); this.note.mood = this.note.mood === b.dataset.v ? '' : b.dataset.v; this.draw(); this.keepDraft(); }
    else if (c === 'who') { this.pull(); this.note.who = b.dataset.v; this.ctx.setWho?.(b.dataset.v); this.draw(); this.keepDraft(); }
    else if (c === 'remove') this.removeItem(b.dataset.id);
    else if (c === 'album') { this.ctx.sfx.play('tap'); this.openAlbum(); }
    else if (c === 'view') { const own = this.store.items.get(b.dataset.id); if (!own) return; const items = byDay(this.store.at(own.key)).flatMap(d => d.items); this.play(items, { start: items.findIndex(i => i.id === own.id), auto: false }); }
    else if (c === 'play') this.view(key);
    else if (c === 'walk') { this.close(); this.ctx.walkTo(key); }
    else if (c === 'tour') { this.close(); this.ctx.tour(); }
    else if (c === 'backup') this.backup();
    else if (c === 'restore') { this.zipInput.click(); }
    else if (c === 'zip-save') this.saved(+b.dataset.n);
    else if (c === 'zip-share') navigator.share({ files: [this.zips[+b.dataset.n].file] }).then(() => { this.saved(+b.dataset.n); this.draw(); }).catch(() => {});
    else if (!s) return;
    else if (c === 'v-close') this.stop('closed');
    else if (c === 'v-prev') this.slide(s.i - 1);
    else if (c === 'v-next') this.slide(s.i + 1);
    else if (c === 'v-play') { if (s.auto) { this.pause(); s.video?.pause(); } else { s.auto = true; s.video ? s.video.play().catch(() => {}) : 0; this.chrome(); s.i === s.items.length - 1 && !s.video ? this.slide(0) : this.schedule(); } }
    else if (c === 'v-sound') { s.video.muted = false; b.hidden = true; }
    else if (c === 'v-edit') this.editDetails();
    else if (c === 'v-cancel') { s.editing = false; this.chrome(); }
    else if (c === 'v-remove') this.removeItem(s.items[s.i].id);
    else if (c === 'v-share') this.shareItem();
  }
}
