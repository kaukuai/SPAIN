// 「💰 CP值達人」tab of the wishlist: Spain-vs-Taiwan price gaps with product photos for shopping.
import { CP_ITEMS, CP_CATS, CP_TIPS, CP_RATE, cpCalc } from './cp-data.js';
import { CP_PHOTOS } from './cp-photos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nt = n => `NT$${Math.round(n).toLocaleString('en-US')}`;
const eur = ([a, b]) => `€${a}${b !== a ? `–${b}` : ''}`;
const twd = ([a, b]) => `NT$${a.toLocaleString('en-US')}–${b.toLocaleString('en-US')}`;
export const CP_GOAL = 20000; // "eat back the plane ticket"

export const cpRate = ui => { const r = Number(ui.cpRate); return r > 20 && r < 60 ? r : CP_RATE; };

export function cpFilter(items, state, ui) {
  const q = String(ui.cpq || '').trim().toLowerCase();
  let list = items.filter(i => (!ui.cpCat || ui.cpCat === 'all' || i.cat === ui.cpCat)
    && (!ui.cpBring || ui.cpBring === 'all' || (ui.cpBring === 'yes' ? i.bring === 'yes' : i.bring === 'no'))
    && (!ui.hideDone || !state.done[i.id])
    && (!q || `${i.no} ${i.zh} ${i.es} ${i.tip} ${i.where}`.toLowerCase().includes(q)));
  const rate = cpRate(ui);
  if ((ui.cpSort || 'ratio') === 'ratio') list = [...list].sort((a, b) => cpCalc(b, rate).ratio - cpCalc(a, rate).ratio);
  return list;
}

export function cpStats(state, rate = CP_RATE) {
  const done = CP_ITEMS.filter(i => state.done[i.id]);
  return { done: done.length, total: CP_ITEMS.length, saved: done.reduce((s, i) => s + cpCalc(i, rate).save, 0) };
}

function photo(i, big = false) {
  return `<img class="${big ? 'cp-photo' : 'cp-thumb'}" src="${esc(i.img)}" alt="${esc(i.zh)}｜${esc(i.es)}" loading="lazy" decoding="async" onerror="this.classList.add('missing')">`;
}

function card(i, state, rate) {
  const c = cpCalc(i, rate), done = !!state.done[i.id], credit = CP_PHOTOS[i.id];
  const hot = c.ratio >= 4 ? 'hot' : c.ratio >= 2.5 ? 'warm' : '';
  return `<article class="cp-card ${done ? 'done' : ''}" id="cp-${esc(i.id)}">
    <details><summary>${photo(i)}<span class="cp-main"><span class="cp-top"><span class="cp-no">${i.no}</span><b>${esc(i.zh)}</b></span><span class="cp-es" lang="es">${esc(i.es)}</span>
      <span class="cp-price"><span class="cp-eu">${eur(i.eur)}</span><span class="cp-vs">台灣 ${twd(i.twd)}${i.est ? '*' : ''}</span></span>
      <span class="cp-tags"><span class="cp-ratio ${hot}">×${c.ratio} 價差</span><span class="cp-bring ${i.bring}">${i.bring === 'yes' ? '🧳 可帶回' : '🍴 當地吃'}</span></span></span></summary>
      <div class="cp-body">
        <figure>${photo(i, true)}${credit ? `<figcaption>圖：${esc(credit.by)}・${esc(credit.license)}${credit.page ? ` <a href="${esc(credit.page)}" target="_blank" rel="noopener noreferrer">來源 ↗</a>` : ''}${credit.note ? `・${esc(credit.note)}` : ''}</figcaption>` : ''}</figure>
        <div class="cp-show"><small>拿給店員看</small><b lang="es">${esc(i.es)}</b><span lang="es">¿Tiene…? ／ ¿Dónde está…?</span></div>
        <dl class="cp-dl"><dt>規格</dt><dd>${esc(i.spec)}</dd><dt>去哪買</dt><dd>${esc(i.where)}</dd><dt>西班牙</dt><dd>${eur(i.eur)}（約 ${nt(c.es)}）</dd><dt>台灣</dt><dd>${twd(i.twd)}${i.est ? '（進口通路估計）' : ''}</dd><dt>現賺</dt><dd><b>約 ${nt(c.save)}</b>／份</dd><dt>帶回台灣</dt><dd>${esc(i.bringLabel)}</dd></dl>
        <p class="cp-tip">💡 ${esc(i.tip)}</p>
      </div></details>
    <button class="cp-check" data-action="wish-toggle" data-id="${esc(i.id)}" aria-pressed="${done}" aria-label="${done ? '取消完成' : '完成'}：${esc(i.zh)}">${done ? '<span class="stamp">¡HECHO!</span>' : (i.bring === 'yes' && i.cat !== 'eats' ? '買到' : '吃到')}</button>
  </article>`;
}

export function cpPage(state, ui) {
  const rate = cpRate(ui), s = cpStats(state, rate), list = cpFilter(CP_ITEMS, state, ui);
  const pct = Math.min(100, Math.round((s.saved / CP_GOAL) * 100));
  const chip = (key, val, label) => `<button class="${(ui[key] || 'all') === val ? 'on' : ''}" data-action="cp-set" data-key="${key}" data-val="${val}">${label}</button>`;
  return `<section class="cp-hero">
      <div class="cp-hero-top"><div><p class="eyebrow">CP值達人</p><h2>把機票錢吃回來！</h2></div><div class="cp-count"><b>${s.done}</b>/${s.total}</div></div>
      <div class="cp-meter"><div class="cp-meter-top"><span>已現賺 <b>${nt(s.saved)}</b></span><span>目標 ${nt(CP_GOAL)}</span></div><div class="xp-bar"><i style="width:${pct}%"></i></div></div>
      <label class="cp-rate">⚙️ 匯率 1 € = <input id="cp-rate" type="number" inputmode="decimal" step="0.1" min="20" max="60" value="${rate}"> 元</label>
      <p class="caption">勾選「吃到／買到」就算現賺：台灣均價 − 西班牙均價。#1–30 來自團員價差表；#31 起為補充研究，標 * 的台灣價為進口通路估計。</p>
    </section>
    <div class="wish-tools">
      <label class="wish-search">🔍<input id="cp-search" type="search" placeholder="搜尋：火腿、Rioja、turrón、伴手禮…" value="${esc(ui.cpq || '')}" aria-label="搜尋 CP 值清單"></label>
      <div class="wish-cities cats">${chip('cpCat', 'all', '全部')}${CP_CATS.map(([k, l]) => chip('cpCat', k, l)).join('')}</div>
      <div class="wish-view">${chip('cpBring', 'all', '全部')}${chip('cpBring', 'yes', '🧳 可帶回台灣')}${chip('cpBring', 'no', '🍴 當地吃爆')}</div>
      <div class="wish-view"><button class="${ui.hideDone ? 'on' : ''}" data-action="wish-hide" aria-pressed="${!!ui.hideDone}">${ui.hideDone ? '☑' : '☐'} 隱藏已完成</button>${chip('cpSort', 'ratio', '↓ 價差最大')}${chip('cpSort', 'no', '# 編號')}</div>
    </div>
    <p class="wish-count">顯示 ${list.length} 項・點一下看大圖與「拿給店員看」</p>
    <div class="cp-list">${list.map(i => card(i, state, rate)).join('') || '<p class="caption">沒有符合的品項，換個分類看看。</p>'}</div>
    <section class="cp-tipbox"><h3>💡 狂吃 & 海關防雷懶人包</h3>${CP_TIPS.map(([t, d]) => `<details><summary>${esc(t)}</summary><p>${esc(d)}</p></details>`).join('')}</section>`;
}
