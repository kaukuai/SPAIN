// The search sheet: one box over everything, open from every page and from the 3D map.
// Typing only redraws the results, never the box itself, so 注音 input is not interrupted.
import { buildIndex, search, highlight, weekday, cleanQuery, flat, KINDS } from './search.js';
import { CITY_NAMES, searchUrl } from './navigation.js';
import { LODGING } from './lodging-data.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RECENT = 'spain-find-recent', MORE = 6;
const md = date => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;
const dayText = date => `${md(date)}（${weekday(date)}）`;
const loadRecent = () => { try { const v = JSON.parse(localStorage.getItem(RECENT) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 6) : []; } catch { return []; } };

export class Finder {
  // ctx: source() → {key:[…], days, tickets, hotels, wishes, phrases}, done(), today(), now(), color(cityId), onOpen(open), go(stop), map(key), canMap(key)
  constructor(ctx) {
    this.ctx = ctx; this.stops = []; this.result = null;
    this.root = Object.assign(document.createElement('div'), { className: 'fd-sheet', hidden: true });
    this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-modal', 'true'); this.root.setAttribute('aria-label', '搜尋行程、想買的東西與成就');
    this.root.innerHTML = `<div class="fd-box"><form class="fd-bar" role="search" action="#"><label class="fd-field"><span aria-hidden="true">🔍</span><input type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="60" placeholder="地點、想買的、想吃的…" aria-label="搜尋地點、想買的東西、想吃的或日期"><button type="button" class="fd-clear" data-find="clear" aria-label="清除" hidden>✕</button></label><button type="button" class="fd-close" data-find="close">關閉</button></form><div class="fd-body"></div></div>`;
    this.pill = Object.assign(document.createElement('button'), { className: 'fd-back', hidden: true, type: 'button' }); this.pill.dataset.find = 'open';
    document.body.append(this.root, this.pill);
    this.input = this.root.querySelector('input'); this.body = this.root.querySelector('.fd-body'); this.clear = this.root.querySelector('.fd-clear');
    this.input.addEventListener('input', () => this.draw(true));
    this.root.querySelector('form').addEventListener('submit', e => { e.preventDefault(); this.keep(); this.input.blur(); });
    this.body.addEventListener('scroll', () => { if (document.activeElement === this.input && this.body.scrollTop > 30) this.input.blur(); }, { passive: true }); // reading: put the keyboard away
    this.root.addEventListener('click', e => { if (e.target === this.root) this.close(); });
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-find]'); if (b) this.command(b); else if (e.target.closest?.('.fd-sheet [data-action="event-tickets"]')) { this.keep(); this.close(); this.offerBack(); } });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !this.root.hidden && !e.isComposing) { e.preventDefault(); this.close(); }
      else if (e.key === '/' && this.root.hidden && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !document.querySelector('dialog[open]') && !document.body.matches('.mem-open,.fin-open')) { e.preventDefault(); this.open(); }
    });
    for (const n of ['resize', 'scroll']) window.visualViewport?.addEventListener(n, () => this.fit());
  }
  get isOpen() { return !this.root.hidden; }

  // Must run inside the tap itself: iPhones only bring up the keyboard then.
  open(query) {
    if (query !== undefined) this.input.value = query;
    this.from = document.activeElement; this.pill.hidden = true; this.root.hidden = false;
    document.body.classList.add('find-open'); document.querySelector('#app').inert = true;
    this.fit(); this.draw(query !== undefined); this.input.focus({ preventScroll: true }); if (this.input.value) this.input.select();
    this.ctx.onOpen?.(true);
  }
  close() {
    if (this.root.hidden) return;
    this.root.hidden = true; this.input.blur(); document.body.classList.remove('find-open'); document.querySelector('#app').inert = false;
    this.ctx.onOpen?.(false);
    (this.from?.isConnected && this.from !== document.body ? this.from : document.querySelector('[data-action="find"]'))?.focus?.({ preventScroll: true });
  }
  // Leave the way back to the results on screen after jumping to a day.
  leave() { this.pill.hidden = true; }
  offerBack() { this.pill.innerHTML = `🔍 <span>回「${esc(cleanQuery(this.input.value).slice(0, 10))}」的結果</span>`; this.pill.hidden = false; }
  // The keyboard covers the lower half of the screen: use only what is left above it.
  fit() {
    if (this.root.hidden) return;
    const v = window.visualViewport; if (!v) return;
    this.root.style.height = `${Math.round(v.height)}px`; this.root.style.top = `${Math.round(v.offsetTop)}px`;
  }
  keep() {
    const q = cleanQuery(this.input.value); if (flat(q).length < 2 || !this.result?.hit) return;
    try { localStorage.setItem(RECENT, JSON.stringify([q, ...loadRecent().filter(x => x !== q)].slice(0, 6))); } catch {}
  }
  command(b) {
    const w = b.dataset.find;
    if (w === 'open') this.open();
    else if (w === 'close') this.close();
    else if (w === 'clear') { this.input.value = ''; this.draw(true); this.input.focus({ preventScroll: true }); }
    else if (w === 'ask') { this.input.value = b.dataset.q; this.draw(true); this.keep(); this.input.blur(); }
    else if (w === 'recent-clear') { try { localStorage.removeItem(RECENT); } catch {} this.draw(); }
    else if (w === 'go') {
      const s = this.stops[Number(b.dataset.i)]; if (!s) return;
      this.keep(); this.close(); this.ctx.go(s);
      this.offerBack();
    } else if (w === 'map') { this.keep(); this.close(); this.ctx.map(b.dataset.key); }
  }

  index() {
    const src = this.ctx.source();
    if (!this.ix || src.key.some((k, i) => k !== this.key[i])) { this.key = src.key; this.ix = buildIndex(src); }
    return this.ix;
  }
  refresh() { if (this.isOpen) this.draw(); }
  draw(top = false) {
    const ix = this.index(), now = this.ctx.now();
    const r = this.result = search(ix, this.input.value, { today: this.ctx.today(), now: Number(now), done: this.ctx.done() });
    const opened = [...this.body.querySelectorAll('details[open]')].map(d => d.dataset.k), at = this.body.scrollTop;
    this.stops = []; this.days = ix.days; this.terms = r.terms || [];
    this.clear.hidden = !this.input.value;
    this.body.innerHTML = r.empty ? this.start() : 'planNext' in r ? this.found(r) : this.nothing(r);
    if (top) this.body.scrollTop = 0; else { for (const d of this.body.querySelectorAll('details')) if (opened.includes(d.dataset.k)) d.open = true; this.body.scrollTop = at; }
  }

  // ---------- pieces ----------
  mark(text) {
    let out = '', at = 0;
    for (const [a, b] of highlight(text, this.terms)) { out += `${esc(text.slice(at, a))}<mark>${esc(text.slice(a, b))}</mark>`; at = b; }
    return out + esc(text.slice(at));
  }
  when(date) {
    const n = Math.round((Date.parse(date) - Date.parse(this.ctx.today())) / 864e5);
    return n === 0 ? '今天' : n === 1 ? '明天' : n === 2 ? '後天' : n === -1 ? '昨天' : n > 0 ? `${n} 天後` : '過了';
  }
  row(s, sub) {
    const i = this.stops.push(s) - 1, name = s.kind === 'lodging' && LODGING[s.city] ? s.title.replace(/^住宿｜/, '🏨 ') : s.title;
    return `<div class="fd-row"><button class="fd-go" data-find="go" data-i="${i}"><time>${s.optional ? '有空' : esc(s.time)}</time><span><b>${this.mark(name)}</b>${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true">›</i></button>${s.key && !s.minor && this.ctx.canMap(s.key) ? `<button class="fd-3d" data-find="map" data-key="${esc(s.key)}" aria-label="在 3D 地圖走去${esc(name.split(/[（(｜]/)[0])}">🗺️</button>` : ''}</div>`;
  }
  // Rows under a heading per day. items: [stop, html]
  dayList(items) {
    const by = new Map(); for (const [s, sub] of items) { if (!by.has(s.date)) by.set(s.date, []); by.get(s.date).push([s, sub]); }
    return [...by].map(([date, list]) => {
      const day = this.days.find(d => d.date === date), rel = this.when(date), late = date < this.ctx.today();
      return `<article class="fd-day ${late ? 'late' : ''} ${rel === '今天' ? 'today' : ''}" style="--c:${this.ctx.color(list[0][0].city) || '#ffd23f'}"><header><b>${dayText(date)}</b><span>D${this.days.indexOf(day) + 1} · ${esc(CITY_NAMES[list[0][0].city] || day.city)}</span><em>${rel}</em></header>${list.map(([s, sub]) => this.row(s, sub)).join('')}</article>`;
    }).join('');
  }
  // First what is still to come, then the days that are over; long lists fold.
  timeline(next, past, key, name = '已經過的日子') {
    let out = this.dayList(next.slice(0, MORE));
    if (next.length > MORE) out += `<details class="fd-more" data-k="${key}-next"><summary>還有 ${next.length - MORE} 個</summary>${this.dayList(next.slice(MORE))}</details>`;
    if (past.length) out += next.length ? `<details class="fd-more" data-k="${key}-past"><summary>${name} ${past.length} 個</summary>${this.dayList(past)}</details>` : this.dayList(past.slice(0, MORE)) + (past.length > MORE ? `<details class="fd-more" data-k="${key}-past"><summary>還有 ${past.length - MORE} 個</summary>${this.dayList(past.slice(MORE))}</details>` : '');
    return out;
  }
  reason(r) {
    const eat = r.eat.map(([zh, es]) => `${this.mark(zh.length > 26 ? zh.slice(0, 26) + '…' : zh)}${es ? ` <span lang="es">${esc(es)}</span>` : ''}`), out = [];
    if (eat.length) out.push(`🍽️ ${eat.join('、')}`);
    if (r.kinds.length) out.push(`${KINDS[r.kinds[0]].icon} ${r.note ? esc(r.note) : r.kinds.map(k => KINDS[k].name).join('、')}`);
    if (!out.length && r.wish.length) out.push(`🏆 ${this.mark(r.wish[0])}`);
    return out.join('<br>');
  }
  goal(g) {
    const { w, item } = g, done = !!this.ctx.done()[w.id], today = this.ctx.today();
    const stop = w.place && (this.ix.stops.find(s => !s.minor && s.date >= today && s.keys.includes(w.place)) || this.ix.stops.filter(s => !s.minor && s.keys.includes(w.place)).at(-1));
    const what = item ? `💰 CP 值 #${item.no}` : w.quest ? '📍 地點成就' : w.no ? `100 件事 #${w.no}` : w.type === 'buy' ? '🎁 伴手禮' : '⭐ 願望';
    const price = item ? ` · €${item.eur.join('–')}${item.bringLabel ? ` · ${esc(item.bringLabel)}` : ''}` : '';
    const chip = stop ? `<button class="fd-chip" data-find="go" data-i="${this.stops.push(stop) - 1}">${stop.date < today ? `${md(stop.date)} 去過` : `${dayText(stop.date)}${stop.optional ? '有空可去' : '會去'}`} ›</button>` : '';
    const note = item ? `<small>${esc(item.es)}</small><small>🛒 ${esc(item.where)}</small>` : w.note && !w.quest ? `<small class="fd-hint">${this.mark(w.note)}</small>` : '';
    return `<div class="fd-goal ${done ? 'done' : ''}"><span class="fd-emoji" aria-hidden="true">${esc(w.emoji)}</span><div class="fd-what"><b>${this.mark(w.title)}</b><small>${what}${price} · +${esc(w.points)} XP</small>${note}${chip}</div><button class="fd-check" data-action="wish-toggle" data-id="${esc(w.id)}" aria-pressed="${done}" aria-label="${done ? '取消完成' : '完成'}：${esc(w.title)}">${done ? '<span class="stamp">¡HECHO!</span>' : item?.cat === 'eats' ? '吃到' : w.type === 'buy' ? '買到' : '完成'}</button></div>`;
  }
  chips(list) { return `<div class="fd-chips">${list.map(q => `<button data-find="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`; }

  // ---------- pages ----------
  start() {
    const recent = loadRecent(), today = this.ctx.today(), on = this.days.some(d => d.date === today), eve = today >= '2026-12-29' && today <= '2026-12-31';
    return `${recent.length ? `<section class="fd-sec"><h3>最近搜尋 <button class="text-button" data-find="recent-clear">清除</button></h3>${this.chips(recent)}</section>` : ''}
      <section class="fd-sec"><h3>📅 找哪一天去</h3>${this.chips([...(on ? ['今天', '明天', '今天晚餐'] : ['12/31', '1/1 晚餐']), '家樂福', '聖家堂', '市場', '高第'])}</section>
      <section class="fd-sec"><h3>🛍️ 找在哪天買、哪天吃</h3>${this.chips([...(eve ? ['跨年葡萄'] : []), '橄欖油', '火腿', '杏仁糖', '伴手禮', '藥妝', '感冒藥', '海鮮飯', '起司蛋糕'])}</section>
      <p class="fd-note">打錯一兩個字、用西班牙文或只打一半都找得到。沒有網路也能搜尋。</p>`;
  }
  nothing(r) {
    const q = r.query;
    return `<section class="fd-empty"><p class="fd-big" aria-hidden="true">🔎</p><h3>行程和成就裡沒有「${esc(q)}」</h3>${r.suggest.length ? `<p>你是不是要找：</p>${this.chips(r.suggest)}` : '<p>換短一點的字試試，例如「起司」、「皮件」，或直接打日期「1/2」。</p>'}<a class="fd-near" href="${esc(searchUrl(q))}" target="_blank" rel="noopener noreferrer">在 Google 地圖找「${esc(q)}」 ↗</a></section>`;
  }
  found(r) {
    const out = [], today = this.ctx.today(), sub = s => [s.note && s.note !== s.time ? esc(s.note) : '', esc(s.label)].filter(Boolean).join(' · ');
    if (r.corrected) out.push(`<p class="fd-note fix">沒有「${esc(r.query)}」，先找「<b>${esc(r.corrected)}</b>」給你看。${r.suggest.length ? ' 也可能是：' : ''}</p>${r.suggest.length ? this.chips(r.suggest) : ''}`);
    const plan = r.planNext.length + r.planPast.length, buy = r.buyNext.length + r.buyPast.length, only = !r.words.length, oneDay = only && r.dates?.length === 1;
    if (plan) out.push(`<section class="fd-sec"><h3>📅 ${oneDay ? '這天的行程' : '行程裡有'} <small>${new Set([...r.planNext, ...r.planPast].map(s => s.date)).size} 天</small></h3>${oneDay ? this.dayList([...r.planPast, ...r.planNext].sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index).map(s => [s, sub(s)])) : this.timeline(r.planNext.map(s => [s, sub(s)]), r.planPast.map(s => [s, sub(s)]), 'plan')}</section>`);
    if (buy || r.kinds.length || r.things.length) {
      const eats = [...r.buyNext, ...r.buyPast].some(x => !x.stop.shop?.kinds.includes('super') && (x.eat.length || !x.kinds.length)), sells = r.kinds.length > 0, shops = r.kinds.map(k => KINDS[k].name);
      const title = !buy ? '🧭 去哪裡找' : r.asked.length && plan ? '🛒 其他可以買東西的日子' : eats && sells ? '🛍️ 哪天可能買得到、吃得到' : eats ? '🍽️ 哪天吃得到' : '🛍️ 哪天可能買得到';
      const goods = r.things.slice(0, 3).map(t => `<div class="fd-thing"><span aria-hidden="true">${t.emoji}</span><div><b>${this.mark(t.zh)}</b><small lang="es">${esc(t.es)}</small>${t.tip ? `<p>${esc(t.tip)}</p>` : ''}</div></div>`).join('');
      const rows = x => [x.stop, this.reason(x)];
      const none = !r.buyNext.length && sells && !r.over ? `<p class="fd-note">接下來的行程沒有排到${esc(shops.slice(0, 2).join('或'))}，用下面的按鈕找離你最近的。</p>` : '';
      const shut = sells && !r.over && r.shut.length ? `<p class="fd-note">🕐 ${r.shut.map(x => `${md(x.date)} ${x.name}多數商店不開`).join('、')}${r.shut.some(x => x.date === '2027-01-01') && today <= '2026-12-31' ? '，12/31 也會提早打烊' : ''}，要買請排開。</p>` : '';
      const near = sells && !r.over ? `<div class="fd-links">${r.kinds.slice(0, 4).map(k => `<a class="fd-near" href="${esc(searchUrl(KINDS[k].maps))}" target="_blank" rel="noopener noreferrer">${KINDS[k].icon} 附近的${esc(KINDS[k].name)} ↗</a>`).join('')}</div>` : '';
      out.push(`<section class="fd-sec"><h3>${title}</h3>${goods}${r.relaxed ? '<p class="fd-note">你指定的日期或城市沒有排到，這些是其他日子：</p>' : ''}${this.timeline(r.buyNext.map(rows), r.buyPast.map(rows), 'buy')}${none}${shut}${near}</section>`);
    }
    if (r.wishes.length) {
      const open = r.wishes.filter(g => !this.ctx.done()[g.w.id]).length, shop = r.asked.length ? KINDS[r.asked[0]].name : '';
      out.push(`<section class="fd-sec"><h3>🏆 可以解的成就${shop && r.wishes.filter(g => g.rank === 3).length * 2 > r.wishes.length ? `（${esc(shop)}買得到的）` : ''} <small>${open ? `${open} 個還沒完成` : '全部完成'}</small></h3><div class="fd-goals">${r.wishes.slice(0, MORE).map(g => this.goal(g)).join('')}</div>${r.wishes.length > MORE ? `<details class="fd-more" data-k="wish"><summary>還有 ${r.wishes.length - MORE} 個</summary><div class="fd-goals">${r.wishes.slice(MORE).map(g => this.goal(g)).join('')}</div></details>` : ''}</section>`);
    }
    if (r.tickets.length) out.push(`<section class="fd-sec"><h3>🎫 票券</h3>${r.tickets.slice(0, 6).map(t => `<div class="fd-row"><button class="fd-go" data-action="event-tickets" data-ids="${esc(t.id)}"><time>${t.date ? md(t.date) : '航程'}</time><span><b>${this.mark(t.title)}</b><small>${esc(t.time || '')}</small></span><i aria-hidden="true">›</i></button></div>`).join('')}</section>`);
    if (r.talk.length) out.push(`<section class="fd-sec"><h3>🗣️ 西班牙文怎麼說</h3>${r.talk.slice(0, 4).map(t => `<div class="fd-thing"><button class="fd-say" data-action="speak" data-text="${esc(t.es)}" aria-label="念出來：${esc(t.zh)}">🔊</button><div><b lang="es">${esc(t.es)}</b><small>${this.mark(t.zh)}</small></div></div>`).join('')}</section>`);
    if (r.mention.length) {
      const list = r.mention.slice(0, 14).sort((a, b) => (a.stop.date < today) - (b.stop.date < today)).map(m => [m.stop, m.text ? this.mark(this.clip(m.text)) : sub(m.stop)]);
      out.push(plan + buy + r.wishes.length ? `<details class="fd-more" data-k="more"><summary>也有提到的行程 ${r.mention.length} 個</summary>${this.dayList(list)}</details>` : `<section class="fd-sec"><h3>📝 這些行程的說明有提到</h3>${this.dayList(list)}</section>${r.suggest.length ? `<p class="fd-note">也可能你要找的是：</p>${this.chips(r.suggest)}` : ''}`);
    }
    return out.join('');
  }
  clip(text) {
    const m = highlight(text, this.terms)[0]; if (!m || text.length <= 46) return text.slice(0, 46) + (text.length > 46 ? '…' : '');
    const from = Math.max(0, Math.min(m[0] - 14, text.length - 44));
    return `${from ? '…' : ''}${text.slice(from, from + 44)}${from + 44 < text.length ? '…' : ''}`;
  }
}
