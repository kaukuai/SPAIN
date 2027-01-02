import { dateInZone, clock, currentAndNext, shortDate, minutesUntil, tripPhase } from './time.js';
import { read, saveSetting, importPack, clearPrivate, isOlderVersion } from './storage.js';
import { currentTrip, validPublicTrip } from './updates.js';
import { cities, eventKind, activityTitle as titleFor, eventClock, cityHighlights, calendarText, keepPhrases } from './presentation.js';
import { DailyMap } from './daily-map.js';
import { venueKey } from './map-data.js';
import { places, transportStops } from './map-places.js';
import { emptyWishState, validWishData, allWishes, wishPage, wishesForPlace, wishCard, wishRow, openWishCount, pickGacha, dailyPicks, makeCustom, score, levelFor } from './wishlist.js';
import { sfx, music } from './world/sfx.js';
import { TeamSync } from './sync.js';
import { LODGING, lodgingKey } from './lodging-data.js';
import { guideFor, guideQuests } from './place-guide.js';
import { cpWishes } from './cp-data.js';
import { locate, eventCity, bookingStatus, bookingOverview, cancelInfo, deadlineLabel, hotelLink, directionsFor, CITY_NAMES } from './navigation.js';
import { PARTY } from './world/team.js';
import { MemoryUI } from './memory-ui.js';
import { Finder } from './search-ui.js';
import { FinaleUI } from './finale-ui.js';
import { emptyToolsState, toolsPage, makeExpense, settleText, fetchToolWeather, fetchRate, PHRASES } from './tools.js';

const APP_BUILD = '__BUILD_ID__';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const paths = {
  now:'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M5.6 18.4l2.1-2.1m8.6-8.6 2.1-2.1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  plan:'M8 3v4m8-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1m3 9h3m3 0h2m-8 3h3',
  ticket:'M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V7m12 1v2m0 3v2m0 2v1',
  trip:'M4 9h16v11H4V9m4 0V5h8v4m-8 4v4m8-4v4',
  map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5m6-2v16m6-14v16',
  arrow:'M5 12h14m-6-6 6 6-6 6',
  download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  check:'m5 12 4 4L19 6',
  chevron:'m9 5 7 7-7 7',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0m-5 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 4h.01',
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-3a8 8 0 0 1 16 0v3',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  world:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18m4-13-2.5 5.5L8 16l2.5-5.5L16 8',
  tools:'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6',
  wish:'m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3',
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || paths.pin}"/></svg>`;
const safeUrl = value => { try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
const extLink = (url, label, cls = 'button secondary') => safeUrl(url) ? `<a class="${cls}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${label}</a>` : '';
const money = n => Number(n).toLocaleString('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const activityTitle = e => titleFor(e, data().days.find(d => d.date === e.date), data().hotels);
const state = { tab:'world', lodging:{}, tools:emptyToolsState(), toolsLive:{}, wish:{base:null,state:emptyWishState(),ui:loadWishUi()}, date:null, city:null, search:'', filter:'all', mode:'share', privateTrip:null, share:null, preview:null, done:new Set(), offlineReady:false, installing:null, busy:false, syncing:false, syncMessage:'尚未檢查', checkedAt:null, siteVersion:null, swReg:null, shellUpdate:false };
let viewerUrl, toastTimer, lastRefresh;
let viewCache;
let dayMap;
let world, worldLoading;
function loadWishUi() { const ui={tab:'list',city:'all',cat:'all',view:'rows',hideDone:false,q:''}; try{Object.assign(ui,JSON.parse(localStorage.getItem('spain-wish-ui')||'{}'));}catch{} if(!['list','cp','stamps','badges'].includes(ui.tab))ui.tab='list'; return ui; }
function saveWishUi() { const {tab,city,cat,view,hideDone,cpCat,cpBring,cpSort,cpRate}=state.wish.ui; try{localStorage.setItem('spain-wish-ui',JSON.stringify({tab,city,cat,view,hideDone,cpCat,cpBring,cpSort,cpRate}));}catch{} }
const CITY_IDS=[['馬德','madrid'],['塞維','sevilla'],['格拉','granada'],['巴塞','barcelona']];
const cityIdFromText=(text,last=false)=>{const hits=CITY_IDS.filter(([k])=>String(text).includes(k)).sort((a,b)=>String(text).indexOf(a[0])-String(text).indexOf(b[0]));return (last?hits.at(-1):hits[0])?.[1]||null;};
// The city the team is in right now (during the trip) or on the day being viewed.
function currentCityId(day=selectedDay()) {
  const t=now(), today=dateInZone(t);
  if(day?.date===today){const {current,next}=currentAndNext(events(),t);const e=current||next;const i=e?day.events.findIndex(x=>x.id===e.id):-1;const c=i>=0?eventCity(day,i):e?.venue?.cityId;if(CITY_NAMES[c])return c;}
  return cityIdFromText(day?.city)||cityIdFromText(day?.city,true);
}
function wishPicksHtml(day, title) {
  const city=currentCityId(day); if(!city||!state.wish.base) return '';
  const picks=dailyPicks(wishItems(),state.wish.state,city,day.date,3); if(!picks.length) return '';
  const name={madrid:'馬德里',sevilla:'塞維亞',granada:'格拉納達',barcelona:'巴塞隆納'}[city];
  return `<section class="wish-picks"><div class="section-heading"><h2>${esc(title.replace('{city}',name))}</h2><button class="text-button" data-action="wish-open" data-city="${city}">看全部 →</button></div><div class="wrows">${picks.map(i=>wishRow(i,state.wish.state)).join('')}</div></section>`;
}
const TABS=['world','now','plan','wish','tools','tickets','trip'];
const data = () => {
  if (state.mode !== 'private' || !state.privateTrip) return state.share;
  if (!viewCache || viewCache.publicTrip !== state.share || viewCache.privateTrip !== state.privateTrip) viewCache = {publicTrip:state.share,privateTrip:state.privateTrip,value:currentTrip(state.share,state.privateTrip)};
  return viewCache.value;
};
const now = () => state.preview ? new Date(state.preview) : new Date();
const privateMode = () => state.mode === 'private' && !!state.privateTrip;
const events = () => {
  const d = data();
  const flights = d.flights || [];
  const scheduled = d.days.flatMap(day => day.events);
  return [...scheduled, ...flights.filter(f => !scheduled.some(e => e.start === f.start && (e.number === f.number || e.title.includes(f.number))))];
};
const selectedDay = () => data().days.find(d => d.date === state.date) || data().days[0];
const badge = (e) => e.status ? `<span class="badge ${['neutral','warning','confirmed','conditional'].includes(e.statusKind) ? e.statusKind : 'neutral'}">${esc(e.status)}</span>` : '';

function toast(text) {
  $('#toast').textContent = text; $('#toast').classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4200);
}
function timeLabel(e) { return e.displayTime || `${eventClock(e)}–${eventClock(e,true)}`; }
function ticketAction(e) {
  return privateMode() && e.ticketIds?.length ? `<button class="button secondary" data-action="event-tickets" data-ids="${esc(e.ticketIds.join(','))}">${icon('ticket')}票券</button>` : '';
}
// ---- navigation: every entry gets a way to its place (venue, hotel, next stop or airport)
// Our hotels are built in (lodging-data.js); an imported companion pack can add the street address.
function hotelsByCity() {
  const out={};
  for (const [id,name] of Object.entries(CITY_NAMES)) {
    const h=(state.privateTrip?.hotels||[]).find(x=>String(x.city||'').includes(name));
    if (LODGING[id]) out[id]={...LODGING[id],address:h?.address||''};
    else if (h) out[id]={name:h.name,address:h.address,url:h.mapUrl||''};
  }
  return out;
}
function whereIs(e) {
  const days=data().days;
  const day=days.find(d=>d.date===e.date&&d.events.some(x=>x.id===e.id))||days.find(d=>d.events.some(x=>x.id===e.id||x.id===e.sourceEventId));
  if(!day) return e.mapUrl?{kind:'place',pin:e.mapUrl,dir:directionsFor(e.mapUrl)}:{kind:'none'};
  if(e.mapUrl&&!day.events.some(x=>x.id===e.id)) return {kind:'place',pin:e.mapUrl,dir:directionsFor(e.mapUrl)};
  return locate(day,day.events.findIndex(x=>x.id===(day.events.some(y=>y.id===e.id)?e.id:e.sourceEventId)),hotelsByCity());
}
const navLink=(url,label,cls='button primary nav-go')=>safeUrl(url)?`<a class="${cls}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${label}</a>`:'';
function navButtons(e) {
  const r=whereIs(e);
  if(r.kind==='hotel') return `${navLink(r.dir,'🏨 導航回住宿')}<button class="button secondary" data-action="driver-card" data-city="${r.city}">🚕 給司機看</button>`;
  if(r.kind==='hotel-missing') return `<button class="button secondary" data-action="lodging-setup" data-city="${r.city||''}">🏨 設定${esc(CITY_NAMES[r.city]||'')}住宿位置</button>`;
  if(r.kind==='choice') return r.options.map(o=>navLink(o.dir,`🧭 ${esc(o.name)}`)).join('');
  if(['place','airport','route'].includes(r.kind)) return `${navLink(r.dir,r.kind==='route'?`🧭 導航到${esc(String(r.name||'下一站').split(/[（(｜]/)[0])}`:r.kind==='airport'?'✈️ 導航到機場':'🧭 導航路線')}${navLink(r.pin,'地圖位置 ↗','inline-link')}`;
  return '';
}
function navChip(e) {
  const r=whereIs(e);
  if(r.kind==='hotel-missing') return `<button class="nav-chip" data-action="lodging-setup" data-city="${r.city||''}" aria-label="設定住宿位置">🏨</button>`;
  const url=r.kind==='choice'?null:r.dir; if(!safeUrl(url)) return '';
  return `<a class="nav-chip" href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer" aria-label="導航">${r.kind==='hotel'?'🏨':r.kind==='airport'?'✈️':'🧭'}</a>`;
}
function bookingBadge(e) {
  const b=bookingStatus(e); if(!b) return '';
  const c=cancelInfo(e);
  return `<span class="book book-${b.kind}">${b.icon} ${esc(b.label)}</span>${c?.fee?`<span class="book book-fee" title="${esc(c.rule)}">💳 違約金 €${c.fee}</span>`:''}`;
}
// When the free-cancel window closes, relative to now.
function deadlineState(iso) {
  if(!iso) return '';
  const ms=Date.parse(iso)-Number(now());
  if(ms<=0) return '<b class="dl-past">已過免費取消期限</b>';
  const h=ms/36e5; return h<48?`<b class="dl-soon">剩 ${Math.max(1,Math.round(h))} 小時</b>`:`還有 ${Math.round(h/24)} 天`;
}
function reservationBlock(e) {
  const c=cancelInfo(e); if(!c) return '';
  const tel=c.phone?`<a href="tel:${esc(c.phone.replace(/\s/g,''))}">${esc(c.phone)}</a>`:'';
  const mail=c.email?`<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`:'';
  const head=c.cardPending?'<p class="resv-warn">💳 <b>訂位尚未完成：</b>確認信提示要補填信用卡，補卡後才算訂到。</p>':'';
  const fee=c.fee?`<p class="resv-fee">⚠️ <b>違約金 €${c.fee}</b>${c.deadline?`：<b>${esc(deadlineLabel(c.deadline))}</b> 前可免費取消（${deadlineState(c.deadline)}）`:''}</p>`:'<p class="resv-free">✅ 可免費取消</p>';
  return `<div class="activity-block resv-block"><h4>訂位資訊</h4>${head}${fee}<dl class="resv-dl">${c.time?`<dt>時間</dt><dd>${esc(c.time)}・四位</dd>`:''}${c.platform?`<dt>訂位管道</dt><dd>${esc(c.platform)}（編號見確認信）</dd>`:''}${c.prepaid?`<dt>預付</dt><dd>${esc(c.prepaid)}</dd>`:''}<dt>取消規定</dt><dd>${esc(c.rule)}</dd>${c.hold?`<dt>注意</dt><dd>${esc(c.hold)}</dd>`:''}${c.extra?`<dt>座位</dt><dd>${esc(c.extra)}</dd>`:''}${c.address?`<dt>地址</dt><dd>${esc(c.address)}</dd>`:''}${tel||mail?`<dt>聯絡</dt><dd>${[tel,mail].filter(Boolean).join('<br>')}</dd>`:''}</dl></div>`;
}
function eventActions(e) {
  return `<div class="actions">${navButtons(e)}${e.ticketPlan?extLink(e.ticketPlan.url,'購票／官方資訊 ↗'):''}${ticketAction(e)}${memoryButton(memoryKey(e))}</div>`;
}
// Must-eat dishes / sight introduction and the achievements that can be stamped here.
const PLACEHOLDER_TRY=/目前未確認|尚未核實固定|未指定必點|未指定固定必點|依當日菜單現場選擇|未核實店家|依當日出爐|尚未核實固定必點/;
// Photos, videos and journal notes are filed under the same place keys as the 3D world.
function memoryKey(e){ return placeKeyOf(e)||(e?.lodgingAction&&e.cityId?lodgingKey(e.cityId):null)||transportStops[e?.id]?.[0]?.key||null; }
function memoryButton(key){ return key?`<button class="button secondary" data-mem="place" data-key="${esc(key)}">📸 回憶</button>`:''; }
function placeKeyOf(e){ return e?.venue&&!e.mealOptions?.length?venueKey(e.venue):null; }
function questRow(i){
  const d=!!state.wish.state.done[i.id];
  return `<div class="quest-row ${d?'done':''}" id="quest-${esc(i.id)}"><span class="qr-emoji">${esc(i.emoji)}</span><div class="qr-main"><b>${esc(i.title)}</b><small>${i.no?`100 件事 #${i.no}`:'📍 地點成就'} · +${esc(i.points)} XP</small></div><button class="qr-check" data-action="wish-toggle" data-id="${esc(i.id)}" aria-pressed="${d}" aria-label="${d?'取消完成':'完成'}：${esc(i.title)}">${d?'<span class="stamp">¡HECHO!</span>':'完成'}</button></div>`;
}
function questsHtml(key){
  const items=key?wishesForPlace(wishItems(),key):[]; if(!items.length) return '';
  const done=items.filter(i=>state.wish.state.done[i.id]).length;
  return `<div class="guide-quests"><h4>🏆 在這裡可以完成的成就 <small>${done}/${items.length}</small></h4>${items.map(questRow).join('')}<p class="caption">完成就按「完成」蓋章，團隊同步後大家都看得到。</p></div>`;
}
function guideHtml(key, withQuests=true){
  const g=key&&guideFor(key);
  const li=(arr,pre='')=>arr?.length?`<ul class="guide-list">${arr.map(t=>`<li>${pre}${esc(t)}</li>`).join('')}</ul>`:'';
  let body='';
  if(g?.kind==='food'){
    const src=(g.src||[]).map((u,i)=>extLink(u,`來源${i+1} ↗`,'inline-link')).join(' ');
    body=`<div class="guide guide-food"><h4>🍽️ 必點必吃 <small>網路評論整理</small></h4><p class="guide-intro">${esc(g.intro)}</p><ol class="must-eat">${g.eat.map(([zh,es,why])=>`<li><b>${esc(zh)}</b><span class="es" lang="es">${esc(es)}</span>${why?`<small>${esc(why)}</small>`:''}</li>`).join('')}</ol>${li(g.tips,'💡 ')}<p class="guide-src">${g.thin?'這家網路資料較少，部分是同類店家的通用點法。':'整理自網路評論與美食指南。'}菜單、價格以現場為準；西文菜名可以直接指給店員看。${src}</p></div>`;
  } else if(g?.kind==='sight'){
    body=`<div class="guide guide-sight"><h4>📖 景點介紹</h4><p class="guide-intro">${esc(g.intro)}</p>${g.see?.length?`<h5>👀 不要錯過</h5>${li(g.see)}`:''}${g.facts?.length?`<h5>💡 小知識</h5>${li(g.facts)}`:''}</div>`;
  }
  return body+(withQuests?questsHtml(key):'');
}
function guideSummary(e){
  const g=guideFor(placeKeyOf(e)); const open=placeKeyOf(e)?wishesForPlace(wishItems(),placeKeyOf(e)).filter(i=>!state.wish.state.done[i.id]).length:0;
  const what=g?.kind==='food'?'必點美食':g?.kind==='sight'?'景點介紹':'活動資訊';
  return `${what}${open?'、成就':''}、提醒與連結`;
}
function questChip(e){
  const key=placeKeyOf(e); if(!key) return '';
  const items=wishesForPlace(wishItems(),key); if(!items.length) return '';
  const open=items.filter(i=>!state.wish.state.done[i.id]).length;
  return `<span class="quest-chip ${open?'':'all-done'}" title="這裡可以完成的成就">🏆 ${open?`${open} 個成就`:'成就全完成'}</span>`;
}
function activityDetails(e) {
  const info=e.activity||{};
  const key=placeKeyOf(e), g=guideFor(key);
  const mustTry=g?.kind==='food'?(info.mustTry||[]).filter(x=>!PLACEHOLDER_TRY.test(x)):info.mustTry;
  const list=(items,label)=>items?.length?`<div class="activity-block"><h4>${label}</h4><ul>${items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul></div>`:'';
  const choices=e.mealOptions?.length?`<div class="meal-options"><h4>已訂午餐・兩間擇一</h4>${e.mealOptions.map(option=>`<article class="meal-option"><h4>${esc(option.title)}</h4><p>${esc(option.displayTime)}</p>${badge(option)}${bookingBadge({...option,category:e.category})}${activityDetails(option)}<div class="actions">${navLink(directionsFor(option.mapUrl),'🧭 導航到這間')}${navLink(option.mapUrl,'地圖位置 ↗','inline-link')}${memoryButton(venueKey(option.venue))}</div></article>`).join('')}</div>`:'';
  return `<div class="activity-details">${info.description?`<div class="activity-block"><h4>活動資訊</h4><p>${esc(info.description)}</p></div>`:''}${reservationBlock(e)}${choices}${guideHtml(key)}${list(info.highlights,'參觀重點')}${list(mustTry,g?.kind==='food'?'我們這餐的計畫':'必點／推薦')}${info.openingHours?`<div class="activity-block"><h4>營業資訊</h4><p>${esc(info.openingHours)}</p></div>`:''}${list(info.tips,'注意事項')}${info.photoTip?`<div class="activity-block"><h4>拍照提示</h4><p>${esc(info.photoTip)}</p></div>`:''}</div>`;
}
function optionalStops(day, stops=(day.optionalStops||[]).filter(stop=>!stop.beforeEventId&&!stop.afterEventId), anchored=false) {
  if(!stops.length)return '';
  return `<aside class="optional-stops ${anchored?'anchored-stops':''}" aria-label="無固定時間的備選地點"><h3>${anchored?'順路備選・不指定時間':'附近備選・有空再去'}</h3><p class="caption">沒有安排固定時間，順路、有空再選。</p>${stops.map(stop=>`<article class="optional-stop" ${stop.id?`id="stop-${esc(stop.id)}"`:''} data-key="${esc(placeKeyOf(stop)||'')}"><span class="optional-label">彈性地點</span><h3>${esc(stop.displayTitle||stop.title)}</h3>${badge(stop)}<p>${esc(stop.description||stop.note)}</p>${stop.openingHours?`<p class="optional-hours">營業：${esc(stop.openingHours)}</p>`:''}<details><summary>${guideFor(placeKeyOf(stop))?.kind==='food'?'🍽️ 必點美食、':''}店家資訊與注意事項</summary>${activityDetails({venue:stop.venue,activity:{mustTry:stop.mustTry||[],tips:stop.note?[stop.note]:[]}})}${navLink(directionsFor(stop.mapUrl),'🧭 導航到這裡')}${navLink(stop.mapUrl,'地圖位置 ↗','inline-link')}${stop.reminderId?`<button class="file-button" data-action="calendar" data-id="${esc(stop.reminderId)}">下載訂位提醒</button>`:''}</details></article>`).join('')}</aside>`;
}
function anchoredStops(day,event,before) {
  return optionalStops(day,(day.optionalStops||[]).filter(stop=>(before?stop.beforeEventId:stop.afterEventId)===event.id),true);
}
const CITY_COLORS=[['馬德','#ffd23f','🏰'],['塞維','#ff9a3c','💃'],['格拉','#e8574a','🕌'],['巴塞','#3fa7ff','🦎'],['台灣','#ff5a5f','🇹🇼'],['上海','#ff5a5f','✈️']];
const cityColor=text=>(CITY_COLORS.find(([k])=>String(text).includes(k))||[,'#9d70e0'])[1];
const cityEmoji=text=>(CITY_COLORS.find(([k])=>String(text).includes(k))||[,,'📍'])[2];
function cityEntry(entry) {
  const e=entry.stop;
  if(entry.kind==='optional')return `<details class="city-stop optional"><summary><span class="city-stop-meta">有空再去・無固定時間</span><strong>${esc(e.displayTitle||e.title)}</strong></summary>${badge(e)}<p class="caption">${esc(e.description||e.note)}</p>${e.openingHours?`<p class="caption">${esc(e.openingHours)}</p>`:''}${activityDetails({venue:e.venue,activity:{mustTry:e.mustTry||[],tips:e.note?[e.note]:[]}})}<div class="actions">${navLink(directionsFor(e.mapUrl),'🧭 導航到這裡')}${navLink(e.mapUrl,'地圖位置 ↗','inline-link')}</div></details>`;
  return `<details class="city-stop kind-${eventKind(e)}"><summary><span class="city-stop-meta">${esc(timeLabel(e))} · ${esc(e.category)}${e.conditional?' · 彈性':''}</span><strong>${esc(e.overviewTitle)}</strong>${bookingBadge(e)}</summary>${badge(e)}${activityDetails(e)}${eventActions(e)}</details>`;
}
function citySection() {
  const city=cities.find(c=>c.id===state.city);
  return `<div class="section-heading"><h2>四座城市，一路向東</h2><span>點選查看景點與餐廳</span></div><div class="cities">${cities.map((c,i)=>`<button class="city-tile ${state.city===c.id?'selected':''}" style="--c:${cityColor(c.name)}" data-action="city" data-city="${c.id}" aria-expanded="${state.city===c.id}" aria-controls="city-overview"><span>0${i+1} / ${c.nights} 晚</span><i class="city-emoji" aria-hidden="true">${cityEmoji(c.name)}</i><strong>${c.name}</strong><small>${c.english} ${icon('chevron')}</small></button>`).join('')}</div>
  <section id="city-overview" class="city-overview" aria-label="城市景點與餐廳" ${city?'':'hidden'}>${city?`<div class="section-heading"><h2>${city.name}・景點與餐廳</h2><button class="text-button" data-action="city" data-city="${city.id}">收起</button></div><p class="caption">依到訪日期、時間排列；點開可看介紹與推薦。</p>${cityHighlights(data(),city.id).map(day=>`<section class="city-day"><div class="section-heading"><h3>${shortDate(day.date)}</h3><button class="text-button" data-action="day" data-date="${day.date}">當日完整行程 →</button></div>${day.entries.map(cityEntry).join('')}</section>`).join('')}`:''}</section>`;
}
function planningReminders() {
  const reminders=data().planningReminders||[];
  if(!reminders.length)return '';
  return `<section class="settings-card planning-reminders"><h2>新增訂位與行前提醒</h2>${reminders.map(reminder=>`<article><h3>${esc(reminder.title)}</h3><p>${esc(reminder.note)}</p>${reminder.calendar?`<button class="file-button" data-action="calendar" data-id="${esc(reminder.id)}">下載訂位提醒</button>`:''}${extLink(reminder.mapUrl,'查看店家位置 ↗','inline-link')}</article>`).join('')}</section>`;
}
function header() {
  return `<header class="header"><a class="wordmark" href="#world" aria-label="回到冒險地圖"><span class="brand-mark">ES<span>26</span></span><span>西班牙大冒險<span class="brand-sub">HOLYMAN 西班牙團</span></span></a><span class="header-side"><button class="header-find" data-action="find" aria-label="搜尋行程、想買的東西與成就">${icon('search')}</button><button class="mode-pill" data-action="tab" data-tab="trip" aria-label="${privateMode() ? '同行完整版' : '分享行程版'}">${icon('user')}<span>${privateMode() ? '同行完整版' : '分享行程版'}</span></button></span></header>
  ${state.preview ? `<div class="preview-banner">時間預覽 · ${shortDate(dateInZone(now()))} ${clock(now())} 西班牙 <button data-action="live">回到實際時間</button></div>` : ''}`;
}
function navigation() {
  return `<nav class="bottom-nav" aria-label="主要導覽">${[['world','冒險','world'],['now','現在','now'],['plan','行程','plan'],['wish','願望','wish'],['tools','工具','tools'],['tickets','票夾','ticket'],['trip','旅程','trip']].map(([key,label,i]) => `<button data-action="tab" data-tab="${key}" class="nav-item ${state.tab === key ? 'active' : ''}" ${state.tab === key ? 'aria-current="page"' : ''}>${icon(i)}<span>${label}</span></button>`).join('')}</nav>`;
}
function dayPicker() {
  return `<div class="day-picker" aria-label="選擇日期">${data().days.map((d,i) => `<button data-action="day" data-date="${d.date}" class="day-chip ${state.date === d.date ? 'selected' : ''}" style="--c:${cityColor(d.city.split('→').pop())}" aria-pressed="${state.date === d.date}"><small>D${i+1}</small><strong>${shortDate(d.date)}</strong><span>${esc(d.city.split(/→|／/)[0])}</span></button>`).join('')}</div>`;
}
function eventCard(e, label, prominent = false) {
  if (!e) return '';
  const limit=prominent?56:48;
  const brief=e.note?.length>limit?e.note.slice(0,limit)+'…':e.note;
  return `<article class="${prominent ? 'focus-card' : 'next-card'} kind-${eventKind(e)}"><div class="eyebrow">${esc(label)}<span>${esc(timeLabel(e))}</span></div><h2>${esc(activityTitle(e))}</h2>${badge(e)}${bookingBadge(e)}${brief ? `<p class="event-note">${esc(brief)}</p>` : ''}<details class="full-note"><summary>活動資訊與完整提醒</summary>${activityDetails(e)}${e.note?`<p>${esc(e.note)}</p>`:''}</details>${eventActions(e)}${prominent && e.id ? `<button class="text-button done-button" data-action="done" data-id="${esc(e.id)}">${icon('check')}${state.done.has(e.id) ? '已標記完成 · 再按取消' : '標記這一站已完成'}</button>` : ''}</article>`;
}
function beforeTripHome() {
  const first = data().days.find(d=>d.date==='2026-12-24') || data().days[0];
  const start = [...events()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))[0];
  const departure = new Date(start.start);
  const departureZone=start.timezone||'Asia/Taipei';
  const daysLeft = Math.max(0, Math.round((Date.parse(dateInZone(departure,departureZone))-Date.parse(dateInZone(now(),departureZone))) / 86400000));
  return `<section class="hero"><div class="eyebrow">¡HOLA, ESPAÑA! <span>冬日慢遊</span></div><h1>下一站，<br>西班牙<span class="sun-dot"></span></h1><p>從馬德里的聖誕燈飾，走到巴塞隆納的新年。</p><div class="hero-bottom"><div><strong>${daysLeft}</strong><span>天後出發</span></div><span class="trip-stamp">12.23 — 01.04<br><small>西班牙 11 天・4 座城市</small></span></div><div class="hero-party" aria-hidden="true">${PARTY.map(m=>`<span class="wt-face ${m.id}" style="--skin:${m.skin};--hair:${m.hair}"><i></i><b>${esc(m.name)}</b></span>`).join('')}</div><ol class="hero-route" aria-label="城市路線">${[['馬德里','#ffd23f'],['塞維亞','#ff9a3c'],['格拉納達','#e8574a'],['巴塞隆納','#3fa7ff']].map(([n,c])=>`<li style="--c:${c}">${n}</li>`).join('')}</ol></section>
  <div class="section-heading"><h2>先看看抵達日</h2><span>12/24 · 馬德里</span></div>
  <button class="arrival-card" data-action="day" data-date="${first.date}"><div class="arrival-icon">${icon('pin')}</div><div><strong>市場午餐、聖誕市集</strong><p>寄物後到聖米格爾市場，下午輕鬆逛。</p></div>${icon('chevron')}</button>
  ${wishPicksHtml(first,'🌟 抵達{city}後可以先試試')}
  ${privateMode() ? pendingSection() : `<section class="import-prompt"><h3>我們四個人的旅行工具</h3><p>同行者匯入旅行資料包，就能查看票券、住宿與離線地圖。</p><button class="button primary" data-action="import">${icon('download')}匯入同行資料包</button></section>`}
  ${citySection()}`;
}
function pendingSection() {
  const limit=state.tab==='trip'?data().todos.length:4;
  return `<div class="section-heading"><h2>出發前，還有這幾件</h2><span>待處理</span></div><div class="todo-list">${data().todos.slice(0,limit).map(t => `<article><span class="todo-dot"></span><div><strong>${esc(t.title)}</strong><p>${esc(t.note)}</p>${extLink(t.url, '開啟相關連結 ↗', 'inline-link')}${t.assetId?`<button class="file-button" data-action="asset" data-id="${esc(t.assetId)}">下載訂位提醒</button><p class="caption">${esc(t.reminderNote)}</p>`:''}</div></article>`).join('')}</div>`;
}
function home() {
  const t = now(); const {current,next} = currentAndNext(events(),t);
  const phase = tripPhase(data().days,t);
  const onFlight = current?.isFlight;
  const departed = privateMode() && data().flights.length && Number(t) >= Date.parse(data().flights[0].start);
  if (phase === 'before' && !onFlight && !departed) return beforeTripHome();
  if (phase === 'after' && !onFlight && !next) return `<section class="hero compact"><div class="eyebrow">HASTA LA PRÓXIMA</div><h1>旅程收進口袋，<br>回憶留在身邊。</h1><p>隨時回看走過的行程與每一站。</p></section>${finale.card()}${memories.entryCard()}<div class="actions"><button class="button primary" data-mem="tour">🎞️ 在 3D 地圖重走一遍</button><button class="button secondary" data-action="tab" data-tab="plan">回顧行程</button></div>`;
  const day = data().days.find(d => d.date === (current?.date || dateInZone(t)));
  return `<div class="page-heading"><div><p class="eyebrow">${day ? `D${data().days.indexOf(day)+1} · ${esc(day.city)}` : '移動日 · 航空行程'}</p><h1>把此刻，交給旅程。</h1></div><span class="date-label">${shortDate(dateInZone(t))}</span></div>
  <div class="clock-strip"><span>西班牙 <b>${clock(t)}</b></span><span>台灣 <b>${clock(t,'Asia/Taipei')}</b></span><span class="online-dot ${navigator.onLine?'':'offline'}">${navigator.onLine?'已連線':'離線中'}</span></div>
  ${quickNav(current,next)}
  ${current ? eventCard(current,current.conditional ? '此刻的彈性安排' : '現在的行程',true) : `<section class="breather"><span>${icon('now')}</span><h2>${next ? '慢一點也沒關係' : '今天可以好好休息了'}</h2><p>${next ? `下一段在 ${shortDate(dateInZone(new Date(next.start)))} ${clock(new Date(next.start))} 開始。` : '當天排定的活動已結束。'}</p></section>`}
  ${next ? eventCard(next,`接下來${minutesUntil(next.start,t)<120 ? ' · '+minutesUntil(next.start,t)+' 分鐘後':''}`) : ''}
  ${dateInZone(t)==='2026-12-26' && privateMode() ? '<aside class="notice">21:39 到站後先入住，再赴 22:30 晚餐。只有 51 分鐘，需預辦入住與接車；22:40 僅為保留截止。</aside>' : ''}
  ${finalDays(t)?finale.card():''}${memories.entryCard()}
  <button class="button wide secondary" data-action="today">查看當天全部行程 ${icon('arrow')}</button>${day?wishPicksHtml(day,'🌟 不知道做什麼？在{city}可以順便'):''}${citySection()}`;
}
function memoryRow(e,t) {
  const been=Date.parse(e.start)<=Number(t);
  if(e.mealOptions?.length) return e.mealOptions.map(o=>memories.row(venueKey(o.venue),false)).join('');
  const key=memoryKey(e); return key?memories.row(key,been&&!e.isFlight&&!!placeKeyOf(e)):'';
}
function itinerary() {
  const day=selectedDay();const t=now();
  return `<div class="page-heading"><div><p class="eyebrow">ONE DAY AT A TIME</p><h1>每天，都有好風景。</h1></div></div><button class="find-field" data-action="find">${icon('search')}<span>找地點、想買的東西、想吃的…</span></button>${dayPicker()}
  <div class="day-heading"><div><p>D${data().days.indexOf(day)+1} · ${esc(day.city)}</p><h2>${esc(day.title)}</h2></div>${privateMode() && day.mapAsset ? `<button class="icon-button" data-action="asset" data-id="${day.mapAsset}" aria-label="開啟當日離線路線圖">${icon('map')}</button>`:''}</div>
  ${tonightHotel(day)}
  <div id="daily-map-slot"></div>
  <p class="caption">${day.timezone==='Asia/Taipei'?'本日顯示台灣／上海當地時間':'西班牙行程顯示當地時間；跨國航班依起降機場時間'} · 導航需連線</p><div class="timeline-legend"><span class="legend-dining">餐廳／餐飲</span><span class="legend-lodging">住宿／返回飯店</span></div>
  ${day.offlineMapNeedsUpdate?'<p class="caption map-update-note">本日路線已調整，請匯入新版同行包以更新離線路線圖；景點導航已使用最新行程。</p>':''}
  <div class="timeline">${day.events.map(e => {
    const active=Date.parse(e.start)<=Number(t)&&Number(t)<Date.parse(e.end); const done=state.done.has(e.id);
    const zoneLabel=z=>z==='Asia/Taipei'?'台灣':z==='Asia/Shanghai'?'上海':'西班牙';
    return `${anchoredStops(day,e,true)}<article class="timeline-event kind-${eventKind(e)} ${active?'current':''} ${done?'completed':''}" id="event-${esc(e.id)}"><div class="time-rail"><strong>${eventClock(e)}</strong>${e.timezone?`<span class="rail-zone">${zoneLabel(e.timezone)}</span>`:''}<small>${e.end.slice(0,10)!==e.start.slice(0,10)?shortDate(e.end.slice(0,10))+' ':''}${eventClock(e,true)}</small>${e.isFlight?`<span class="rail-zone">${zoneLabel(e.endTimezone||e.timezone)}</span>`:''}<span class="timeline-dot"></span></div><div class="event-content"><div class="event-meta"><span>${e.lodgingAction?'住宿':esc(e.category)}</span>${active?'<span class="live-label">此刻</span>':''}${done?'<span>已標記完成</span>':''}${bookingBadge(e)}${questChip(e)}${navChip(e)}</div><h3>${esc(activityTitle(e))}</h3>${badge(e)}${memoryRow(e,t)}<details><summary>${guideSummary(e)}</summary>${activityDetails(e)}${e.note?`<div class="activity-block private-note"><h4>同行提醒</h4><p>${esc(e.note)}</p></div>`:''}${e.transport?`<p class="caption">${esc(e.transport)}</p>`:''}${eventActions(e)}${extLink(e.infoUrl,'官方資訊 ↗','inline-link')}<button class="text-button" data-action="done" data-id="${esc(e.id)}">${done?'取消完成標記':'標記完成'}</button></details></div></article>${anchoredStops(day,e,false)}`;
  }).join('')}${optionalStops(day)}</div>${wishPicksHtml(day,'🌟 這天在{city}還可以')}`;
}
function tickets() {
  if (!privateMode()) return `<div class="page-heading"><div><p class="eyebrow">YOUR TRAVEL WALLET</p><h1>票券，都放在這裡。</h1></div></div><section class="empty-state"><span class="empty-icon">🎫</span><h2>同行者專屬的票夾</h2><p>匯入同行資料包，票券附件就會儲存在這台手機，離線也能開啟。</p><button class="button primary" data-action="import">匯入同行資料包 ${icon('download')}</button><small>分享網址只會顯示行程版。</small></section>`;
  const query=state.search.toLowerCase();
  const ticketReview=data().ticketReview;
  const filtered=data().tickets.filter(t => (state.filter==='all'||(state.filter==='pending'?t.statusKind==='warning':t.statusKind==='confirmed')) && `${t.title} ${t.date} ${t.status} ${t.id}`.toLowerCase().includes(query));
  return `<div class="page-heading"><div><p class="eyebrow">READY AT THE GATE</p><h1>出示票券，就出發。</h1></div><span class="count-bubble">${data().tickets.length}</span></div>
  ${ticketReview?.status==='pending'?`<aside class="notice ticket-review"><p>雲端票券有更新通知，尚待重新核對。離線附件目前沿用 ${esc(ticketReview.last_verified)} 核對版本。</p>${extLink(ticketReview.folderUrl,'開啟雲端票券資料夾 ↗','inline-link')}</aside>`:''}
  ${ticketReview?.status==='import_required'?'<aside class="notice ticket-review"><p>雲端票券已重新核對，這台手機仍使用舊同行附件。請到「旅程」匯入新版同行包，取得高鐵原票及加購文件。</p><button class="text-button" data-action="tab" data-tab="trip">前往匯入新版資料 →</button></aside>':''}
  <label class="search-field">${icon('search')}<input id="ticket-search" type="search" placeholder="搜尋景點、日期或車票" value="${esc(state.search)}" aria-label="搜尋票券"></label>
  <div class="filters">${[['all','全部'],['confirmed','已確認'],['pending','待處理']].map(([key,title])=>`<button data-action="filter" data-filter="${key}" class="${state.filter===key?'selected':''}" aria-pressed="${state.filter===key}">${title}</button>`).join('')}</div>
  <p class="caption">「開啟附件」可離線使用；Drive 與官方網站需連線。</p><div class="ticket-grid">${filtered.map(t=>`<article class="ticket-card"><div class="ticket-top"><span>${esc(t.date ? shortDate(t.date):'航程')}</span>${badge(t)}</div><h2>${esc(t.title)}</h2><p class="ticket-time">${esc(t.time)}</p>${t.report?`<p class="caption">報到／到站：${esc(t.report)}</p>`:''}${t.id==='K17'?(t.price?`<div class="price-note">先前提供總額 <strong>€${esc(t.price.user_reported_total_eur)}</strong><small>票面合計€${esc(t.price.face_total_eur)}，差€${esc(t.price.price_difference_eur)}待核對；原票已取得。</small></div>`:'<div class="price-note">四人合計 <strong>€100.75</strong><small>使用者確認已購 · 原票待補</small></div>'):''}<div class="ticket-cut"></div><details ${t.statusKind==='warning'?'open':''}><summary>注意事項與附件${t.files.length?' · '+t.files.length+' 份':''}</summary><p>${esc(t.note)}</p>${t.files.length?`<ul class="file-list">${t.files.map(f=>`<li><span>${esc(f.label)}</span><div>${f.assetId?`<button class="file-button" data-action="asset" data-id="${f.assetId}">開啟附件</button>`:''}${extLink(f.url,'Drive ↗','inline-link')}</div></li>`).join('')}</ul>`:'<p class="caption">目前沒有可出示的原始附件。</p>'}${extLink(t.url,t.statusKind==='warning'?'查看訂位／購票入口 ↗':'開啟來源 ↗','inline-link')}</details></article>`).join('')||'<div class="empty-state"><p>沒有符合的票券，試試其他關鍵字。</p></div>'}</div>`;
}
const LODGING_DATES={madrid:'12/24–12/26',sevilla:'12/26–12/28',granada:'12/28–12/29',barcelona:'12/29–1/3'};
function tonightHotel(day) {
  const ev=[...day.events].reverse().find(e=>e.lodgingAction&&LODGING[e.cityId]); if(!ev) return '';
  const h=hotelsByCity()[ev.cityId], link=hotelLink(h);
  return `<div class="tonight"><span>🏨 ${/退房|領回/.test(ev.lodgingAction)&&!day.events.some(e=>e.lodgingAction&&/入住|返回|休息/.test(e.lodgingAction)&&Date.parse(e.start)>Date.parse(ev.start))?'今天退房':'今晚住'}</span><b>${esc(h.name)}</b>${navLink(link.dir,'🧭','nav-chip')}<button class="nav-chip" data-action="driver-card" data-city="${ev.cityId}" aria-label="給司機看">🚕</button></div>`;
}
function lodgingCard() {
  const hotels=hotelsByCity();
  return `<section class="settings-card lodging-card" id="lodging"><h2>🏨 我們的住宿</h2><p>行程裡所有「回住宿／入住／公寓」都已連到這些住宿，每天的地圖和冒險地圖上也有 🏨 標記。</p>
    ${Object.entries(CITY_NAMES).map(([id,name])=>{const h=hotels[id],link=hotelLink(h);if(!link)return '';
      return `<article class="lodging-city" id="lodging-${id}"><div class="lodging-head"><b>${name}</b><small>${esc(h.nights||LODGING_DATES[id])}</small></div><h3>${esc(h.name)}</h3>${h.address?`<p class="caption">${esc(h.address)}</p>`:''}<div class="actions">${navLink(link.dir,'🧭 導航到住宿')}<button class="button secondary" data-action="driver-card" data-city="${id}">🚕 給司機看</button>${navLink(link.pin,'Google 地圖 ↗','inline-link')}</div></article>`;}).join('')}
    <p class="caption">住宿連結由團員提供；網址分享給朋友時，朋友也看得到住宿位置。</p></section>`;
}
// Big one-tap buttons for the moments you just need to get somewhere.
function quickNav(current,next) {
  const target=[next,current].find(e=>e&&['place','airport','route','hotel','choice'].includes(whereIs(e).kind));
  const city=currentCityId(data().days.find(d=>d.date===dateInZone(now()))||selectedDay()), hotel=hotelLink(hotelsByCity()[city]);
  const r=target&&whereIs(target);
  const go=r?(r.kind==='choice'?r.options.map(o=>navLink(o.dir,`🧭 ${esc(o.name)}`,'quick-btn')).join(''):navLink(r.dir,`🧭 下一站<small>${esc(String(r.name||activityTitle(target)).split(/[（(｜]/)[0])}</small>`,'quick-btn')):'';
  const home=hotel?`${navLink(hotel.dir,`🏨 回住宿<small>${esc(CITY_NAMES[city]||'')}</small>`,'quick-btn')}<button class="quick-btn" data-action="driver-card" data-city="${city}">🚕 給司機看<small>住宿地址</small></button>`:(city?`<button class="quick-btn" data-action="lodging-setup" data-city="${city}">🏨 設定住宿<small>${esc(CITY_NAMES[city]||'')}</small></button>`:'');
  return go||home?`<div class="quick-nav">${go}${home}</div>`:'';
}
function bookingCard() {
  const list=bookingOverview(data());
  const groups=[['card','💳 待補信用卡（訂位未完成）'],['todo','⚠️ 尚未訂位，記得處理'],['unconfirmed','❔ 未確認訂位'],['walkin','🚶 不能訂位，現場排隊'],['booked','✅ 已訂位'],['open','🙂 免訂位・直接去']];
  const risky=list.filter(x=>x.cancel?.fee).sort((a,b)=>String(a.cancel.deadline).localeCompare(String(b.cancel.deadline)));
  const counts=Object.fromEntries(groups.map(([k])=>[k,list.filter(x=>x.kind===k).length]));
  return `<section class="settings-card booking-card"><h2>🍽️ 餐廳訂位總覽</h2>${risky.length?`<div class="resv-risk"><h3>⚠️ 行程有變動時，先處理這幾間</h3><p class="caption">有綁卡或違約金，超過期限取消或沒出現會被扣款。</p><ul>${risky.map(x=>`<li><button class="text-button" data-action="day" data-date="${x.date}"><b>${esc(x.en||x.name)}</b><i>${esc(shortDate(x.date))} ${esc(x.time)}</i></button><span>💳 €${x.cancel.fee}${x.cancel.cardPending?'・待補卡':''}${x.cancel.prepaid?(x.cancel.prepaid.includes('預授權')?'・已預授權':'・已綁卡'):''}</span><small>${x.cancel.deadline?`${esc(deadlineLabel(x.cancel.deadline))} 前免費取消・${deadlineState(x.cancel.deadline)}`:esc(x.cancel.rule)}</small></li>`).join('')}</ul></div>`:''}<div class="book-summary">${groups.slice(0,5).map(([k,l])=>`<span class="book book-${k}">${l.split(' ')[0]} ${counts[k]}</span>`).join('')}</div>
    ${groups.filter(([k])=>counts[k]).map(([k,l])=>`<details ${k==='todo'||k==='unconfirmed'||k==='card'?'open':''}><summary>${l}（${counts[k]}）</summary><ul class="book-list">${list.filter(x=>x.kind===k).map(x=>`<li><button class="text-button" data-action="day" data-date="${x.date}">${x.date.slice(5).replace('-','/')} ${esc(x.time)}</button><span><b>${esc(x.en)}</b><small>${esc(x.name)}・${esc(x.category)}</small></span>${navLink(directionsFor(x.mapUrl||''),'🧭','nav-chip')}</li>`).join('')}</ul></details>`).join('')}
    <p class="caption">依行程備註判斷；實際訂位以餐廳確認信為準。</p></section>`;
}
function updatesPanel() {
  const versions = `<p class="caption">行程版本：${esc(data().version)}${state.privateTrip?`<br>同行附件版本：${esc(state.privateTrip.version)}`:''}${state.siteVersion?.sourceCommit?`<br>網站部署：${esc(state.siteVersion.sourceCommit.slice(0,7))}`:''}</p>`;
  return `<section class="settings-card update-settings"><h2>行程更新</h2><p id="sync-status" role="status">${esc(state.syncMessage)}</p><button class="button primary" data-action="sync" ${state.syncing?'disabled':''}>${state.syncing?'正在檢查…':'檢查並更新行程'}</button>${state.shellUpdate?'<button class="button secondary" data-action="apply-shell">開啟新版畫面</button>':''}${versions}${data().hasNewerItinerary?'<p class="notice">行程已套用網站最新版。票券與私人提醒仍保留原同行包；匯入新版可更新附件及離線路線圖。</p>':''}<p class="caption">連網後會自動檢查公開行程，票券附件繼續保存在這台手機。</p></section>`;
}
function journey() {
  const d=data(); const updated=d.version.replace(/^(\d{4})-(\d{2})-(\d{2})/,'$1/$2/$3');
  return `<div class="page-heading"><div><p class="eyebrow">ALL THE LITTLE DETAILS</p><h1>旅程的安心小事。</h1></div></div>
  ${finale.card()}${memories.entryCard()}${lodgingCard()}${bookingCard()}${updatesPanel()}${planningReminders()}
  <section class="settings-card"><div class="section-heading"><h2>${privateMode()?'同行完整版':'分享行程版'}</h2><span class="badge confirmed">${esc(updated)}</span></div><p>${privateMode()?'你的行程、票券與路線圖已儲存在這台裝置。':'這個版本可分享給親友，瀏覽每日行程與景點導航。'}</p><div class="actions"><button class="button primary" data-action="import">${icon('download')}${state.privateTrip?'匯入新版資料':'匯入同行資料包'}</button>${state.privateTrip?`<button class="button secondary" data-action="mode">切換${privateMode()?'分享行程':'同行完整'}版</button>`:''}</div><p class="caption">同行資料包只在這台裝置讀取，不會上傳。更新時請四位同行者各自匯入最新版。</p></section>
  <section class="settings-card"><h2>帶著旅程離線出發</h2><div class="storage-state"><span class="status-dot ${state.offlineReady?'ready':''}"></span>${state.offlineReady?'行程頁面已可離線開啟':'正在準備離線頁面'}</div><p>${state.privateTrip?'已匯入的附件與路線圖可離線查看。':'先匯入同行資料包，才能離線查看票券附件。'}地圖即時導航與外部網站仍需網路。</p><button class="button secondary" data-action="persist">保留這台手機的離線資料</button><p class="caption">清除瀏覽器資料會移除離線內容；出發前請開飛航模式測試一次。</p></section>
  <section class="settings-card"><h2>加到手機主畫面</h2><p>iPhone：用 Safari 開啟，按分享 → 加入主畫面。Android：用 Chrome 選單 → 安裝應用程式／加到主畫面。</p>${state.installing?'<button class="button primary" data-action="install">安裝到主畫面</button>':''}<p class="caption">正式安裝與離線功能需透過 HTTPS 網址開啟。</p></section>
  ${privateMode()?`<section class="settings-card"><h2>住宿，隨時找得到</h2>${d.hotels.map(h=>`<article class="hotel-row"><span>${esc(h.city)} · ${esc(h.dates)}</span><h3>${esc(h.name)}</h3><p>${esc(h.address)}</p>${extLink(h.mapUrl,'開啟住宿導航 ↗','inline-link')}<details><summary>入住提醒</summary><p>${esc(h.note)}</p></details></article>`).join('')}</section><section class="settings-card"><h2>費用概覽</h2>${d.budget.core===null?'<p>預算待重新核對，請先參考 Excel 的歷史預算頁。</p>':`<div class="budget-number">NT$${money(d.budget.core)}<span>／人</span></div><p>核心規劃預算，含國內航班、不含國際機票。規劃匯率 €1＝NT$40。</p>${d.budget.allIn===null?'':`<p class="caption">含國際機票：NT$${money(d.budget.allIn)}／人。</p>`}`} ${d.budget.note?`<p class="caption">${esc(d.budget.note)}</p>`:''}</section>${pendingSection()}`:''}
  <section class="settings-card"><h2>看看旅途中會怎麼用</h2><p>選一個西班牙當地時間，試看「現在」與「下一步」。</p><div class="preview-presets"><button class="button secondary" data-action="preview" data-time="2026-12-24T11:35:00+01:00">12/24 市場午餐</button><button class="button secondary" data-action="preview" data-time="2026-12-26T21:39:00+01:00">12/26 高鐵抵達</button></div><label class="field-label" for="preview-time">自訂西班牙時間</label><input id="preview-time" type="datetime-local" min="2026-12-23T00:00" max="2027-01-05T23:59" value="2026-12-26T18:15"><button class="text-button" data-action="custom-preview">開啟時間預覽 →</button></section>
  <section class="settings-card"><h2>把旅程分享給親友</h2><p>分享這個網站網址，親友看到的是行程版。票券附件保留在各自匯入資料包的手機上。</p><button class="button secondary" data-action="share">分享行程網址 ${icon('arrow')}</button><p class="caption">請把同行資料包交給同行者；它包含實際票券。</p></section>
  ${state.privateTrip?'<button class="text-button danger" data-action="clear">移除此裝置的同行資料</button>':''}<footer class="app-footer">西班牙大冒險 · holyman 西班牙團<br><small>行程依匯入版本顯示，航班、訂位與開放情況仍以現場及供應商確認為準。</small></footer>`;
}
// Re-renders happen on timers, sync and visibility changes; keep what the traveller was
// doing (expanded details, half-typed forms, focus) instead of resetting the page.
const uiKey=d=>`${d.closest('[id]')?.id||''}|${d.className}|${d.querySelector('summary')?.textContent.trim()||''}`;
const fieldKey=el=>`${Object.keys(el.closest('form')?.dataset||{}).join()}|${el.name||el.id}|${['checkbox','radio'].includes(el.type)?el.value:''}`;
function captureUi() {
  const root=$('#main'); if(!root||state.tab==='world') return null;
  const active=document.activeElement&&root.contains(document.activeElement)?document.activeElement:null;
  return { tab:state.tab, open:[...root.querySelectorAll('details[open]')].map(uiKey),
    fields:[...root.querySelectorAll('form input,form select,form textarea')].map(el=>[fieldKey(el),['checkbox','radio'].includes(el.type)?el.checked:el.value]),
    active:active?(active.closest('form')?fieldKey(active):active.id?`#${active.id}`:null):null, sel:active&&'selectionStart'in active?[active.selectionStart,active.selectionEnd]:null };
}
function restoreUi(ui) {
  const root=$('#main'); if(!ui||!root||ui.tab!==state.tab) return;
  const open=new Set(ui.open);
  for(const d of root.querySelectorAll('details')) if(open.has(uiKey(d))) d.open=true;
  const values=new Map(ui.fields);
  for(const el of root.querySelectorAll('form input,form select,form textarea')){const k=fieldKey(el);if(!values.has(k))continue;const v=values.get(k);if(['checkbox','radio'].includes(el.type))el.checked=v;else el.value=v;}
  if(ui.active){const el=ui.active.startsWith('#')?document.getElementById(ui.active.slice(1)):[...root.querySelectorAll('form input,form select,form textarea')].find(x=>fieldKey(x)===ui.active);if(el){el.focus({preventScroll:true});try{if(ui.sel)el.setSelectionRange(...ui.sel);}catch{}}}
}
function render() {
  if (!data()) return;
  // The 3D world keeps its own state; only the navigation needs refreshing.
  if (state.tab==='world' && world?.root?.isConnected && $('#world-slot')?.contains(world.root)) {
    const nav=document.createElement('div');nav.innerHTML=navigation();$('.bottom-nav')?.replaceWith(nav.firstElementChild);
    world.refresh();return;
  }
  const scroll = window.scrollY;
  const ui=captureUi();
  const updateBanner=data().hasNewerItinerary?'<div class="data-update-banner">已顯示最新行程；同行附件可另匯入新版。<button data-action="tab" data-tab="trip">查看更新</button></div>':'';
  document.body.classList.toggle('is-world',state.tab==='world');
  if (state.tab==='world') $('#app').innerHTML = `<main id="main" class="world-main" tabindex="-1"><h1 class="sr-only">西班牙冒險地圖</h1><div id="world-slot" class="world-slot"></div></main>${navigation()}`;
  else $('#app').innerHTML = `${header()}${updateBanner}<main id="main" class="main" tabindex="-1">${({now:home,plan:itinerary,tickets,trip:journey,wish:wishes,tools})[state.tab]()}</main>${navigation()}`;
  if (state.tab==='world') mountWorld(); else { world?.detach(); keepPhrases($('#main')); }
  if (state.tab==='plan') {
    dayMap ||= new DailyMap();
    dayMap.mount($('#daily-map-slot'),selectedDay());
  } else dayMap?.detach();
  if (state.tab==='plan') $('.day-chip.selected')?.scrollIntoView({block:'nearest',inline:'center'});
  // Rows of chips scroll sideways: bring the chosen one into view instead of leaving it cut off at the edge.
  for (const on of document.querySelectorAll('.wish-tabs .on,.wish-cities .on,.filters .selected')) { const row=on.parentElement; row.scrollLeft=on.offsetLeft-row.offsetLeft-(row.clientWidth-on.offsetWidth)/2; }
  restoreUi(ui);
  window.scrollTo(0,scroll);
}
const teamSync=new TeamSync({
  getState:()=>({wish:state.wish.state,tools:state.tools,lodging:state.lodging}),
  onChange:async()=>{await saveWishes();await saveTools();await saveSetting('lodging',state.lodging).catch(()=>{});render();world?.refreshCard();},
  onStatus:()=>{const el=$('#team-sync-status');if(el)el.textContent=syncStatusText();},
});
function syncStatusText() {
  if(!teamSync.enabled)return '尚未連線，資料只存在這支手機。';
  if(teamSync.status==='ok')return `✅ 已同步 ${new Date(teamSync.lastAt).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})}`;
  if(teamSync.status==='idle')return '連線中…';
  return `⚠️ ${teamSync.message}`;
}
function syncCard() {
  const who=teamSync.who;
  return teamSync.enabled
    ?`<section class="settings-card sync-card"><h2>👥 團隊同步${teamSync.status==='ok'?'：已連線':''}</h2><p>蓋章、投票、自己新增的願望和分帳紀錄，會自動同步給 holyman、勳、ㄓㄒ、33。</p><p class="sync-status" id="team-sync-status">${esc(syncStatusText())}</p>
      <label class="field-label">我是誰（之後可顯示誰蓋的章）<select data-sync-who><option value="">未選擇</option>${PARTY.map(m=>`<option value="${m.id}" ${who===m.id?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label>
      <div class="actions"><button class="button primary" data-action="sync-now">立即同步</button><button class="button secondary" data-action="wish-export">複製我新增的願望</button><button class="button secondary" data-action="sync-off">在這支手機停用同步</button></div></section>`
    :`<section class="settings-card sync-card"><h2>👥 團隊同步</h2><p>輸入團隊通關碼後，四個人的蓋章、投票、自己新增的願望和分帳就會共用。只看行程的朋友不需要輸入。</p>
      <form data-sync-form class="sync-form"><input name="code" type="password" autocomplete="off" required placeholder="團隊通關碼"><button class="button primary" type="submit">連線</button></form><p class="sync-status" id="team-sync-status">${esc(syncStatusText())}</p>
      <div class="actions"><button class="button secondary" data-action="wish-export">複製我新增的願望</button><button class="button secondary" data-action="wish-reset">重設這台裝置的進度</button></div></section>`;
}
function tools() { if(state.tools.tab==='weather') loadToolWeather(); return toolsPage(state.tools,state.toolsLive)+(state.tools.tab==='split'?syncCard():''); }
function saveTools() { return saveSetting('toolsState',state.tools).catch(()=>{}); }
async function loadToolWeather() {
  if(state.toolsLive.weatherLoading||state.toolsLive.weather||Date.now()-(state.toolsLive.weatherFailedAt||0)<60000) return;
  state.toolsLive.weatherLoading=true;
  try { state.toolsLive.weather=await fetchToolWeather(dateInZone(now())); } catch { state.toolsLive.weatherFailedAt=Date.now(); } finally { state.toolsLive.weatherLoading=false; }
  if(state.tab==='tools'&&state.toolsLive.weather) render();
}
const PLACE_QUESTS=guideQuests(), CP_WISHES=cpWishes();
function wishBase() { return {...(state.wish.base||{}),items:[...(state.wish.base?.items||[]),...PLACE_QUESTS,...CP_WISHES]}; }
function wishItems() { return allWishes(wishBase(),state.wish.state); }
function wishes() { let passport=[];try{passport=JSON.parse(localStorage.getItem('spain-passport')||'[]');}catch{} return wishPage(wishBase(),state.wish.state,{...state.wish.ui,passport,todayCity:currentCityId(),syncCard:syncCard()}); }
function saveWishes() { return saveSetting('wishState',state.wish.state).catch(()=>toast('願望進度暫時無法儲存在這台裝置')); }
const WEEKDAY=['日','一','二','三','四','五','六'];
function dayLabel(day) { const d=new Date(day.date+'T12:00:00Z'), i=data().days.indexOf(day); return `D${i+1} · ${d.getUTCMonth()+1}/${d.getUTCDate()}（${WEEKDAY[d.getUTCDay()]}）`; }
// Info card for a building in the 3D world: every itinerary visit plus related wishes.
function placeCard(key, opts={}) {
  if (key.endsWith('|hotel')) {
    const city=key.split('|')[0], h=hotelsByCity()[city], link=hotelLink(h);
    const days=data().days.filter(d=>d.events.some(e=>e.lodgingAction&&e.cityId===city));
    return `<p class="wc-desc">這是我們在${esc(CITY_NAMES[city])}的住宿（${esc(h?.nights||'')}）。</p><div class="actions">${link?navLink(link.dir,'🧭 導航到住宿'):''}<button class="button secondary" data-action="driver-card" data-city="${city}">🚕 給司機看</button>${link?navLink(link.pin,'Google 地圖 ↗','inline-link'):''}</div>${days.map(d=>`<section class="wc-visit"><div class="wc-when"><span>${esc(dayLabel(d))}</span><button class="text-button" data-action="day" data-date="${d.date}">看當天行程 →</button></div>${d.events.filter(e=>e.lodgingAction&&e.cityId===city).map(e=>`<div class="wc-time">${esc(timeLabel(e))} · ${esc(e.lodgingAction)}</div>`).join('')}</section>`).join('')}`;
  }
  const visits=[];
  for (const day of data().days) {
    for (const e of day.events) {
      const options=e.mealOptions?.length?e.mealOptions.map(o=>({...e,...o,mealOptions:undefined})):[e];
      for (const c of options) if(venueKey(c.venue)===key||(transportStops[e.id]||[]).some(s=>s.key===key)) visits.push({day,e:c});
    }
    for (const stop of day.optionalStops||[]) if(venueKey(stop.venue)===key) visits.push({day,e:stop,optional:true});
  }
  const place=places[key];
  const intro=(place?.title?`<p class="caption">${esc(place.note||'')}</p>`:'')+guideHtml(key,false);
  const byDay=new Map();
  for (const v of visits) { if(!byDay.has(v.day.date)) byDay.set(v.day.date,[]); byDay.get(v.day.date).push(v); }
  const visitHtml=[...byDay.values()].map(list=>{
    const day=list[0].day;
    return `<section class="wc-visit"><div class="wc-when"><span>${esc(dayLabel(day))}</span><button class="text-button" data-action="day" data-date="${day.date}">看當天行程 →</button></div>${list.map(({e,optional})=>`<article class="wc-event"><div class="wc-time">${optional?'有空再去・無固定時間':esc(timeLabel(e))}${e.category?` · ${esc(e.category)}`:''}</div><h3>${esc(optional?(e.displayTitle||e.title):activityTitle(e))}</h3>${badge(e)}${optional?'':bookingBadge(e)}${optional?activityDetails({activity:{description:e.description,mustTry:e.mustTry||[],tips:e.note?[e.note]:[],openingHours:e.openingHours}}):activityDetails(e)}<div class="actions">${(navButtons(e)||navLink(directionsFor(place?.mapUrl||''),'🧭 導航路線'))}${e.ticketPlan?extLink(e.ticketPlan.url,'購票／官方資訊 ↗'):''}${optional?'':ticketAction(e)}</div></article>`).join('')}</section>`;
  }).join('');
  const related=wishesForPlace(wishItems(),key);
  const souvenir=key.endsWith('|souvenir');
  const wishHtml=related.length?`<section class="wc-wishes"><h3>${souvenir?'🎁 這座城市的伴手禮清單':'🏆 願望與地點成就'}</h3>${related.map(i=>wishCard(i,state.wish.state,true)).join('')}<button class="text-button" data-action="tab" data-tab="wish">打開願望清單 →</button></section>`:'';
  const none=!visits.length&&!souvenir?`<p class="caption">${opts.decor?'這是城市地標，不在行程時間軸上，順路經過可以看看。':'這站不在目前的公開行程時間軸上，可當作順路參考。'}</p>${extLink(place?.mapUrl||`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((opts.en||key.split('|')[1])+' '+key.split('|')[0])}`,`${icon('map')}Google 地圖`)}`:'';
  const lead=souvenir?'<p class="caption">把在這裡想買的東西一樣一樣蓋章完成吧！清單可以在「願望」頁新增。</p>':'';
  return `${lead}${intro}${wishHtml}${visitHtml}${none}`;
}
// ---- memories: what each place is called, when we were there, and how to get back to it in the 3D world
function placeVisits(key) {
  const hit=v=>v&&venueKey(v)===key;
  return data().days.filter(d=>d.events.some(e=>hit(e.venue)||(e.mealOptions||[]).some(o=>hit(o.venue))||(transportStops[e.id]||[]).some(s=>s.key===key)||(e.lodgingAction&&e.cityId&&lodgingKey(e.cityId)===key))||(d.optionalStops||[]).some(s=>hit(s.venue))).map(d=>d.date);
}
function placeInfo(key, saved) {
  const [city,rest]=key.split('|');
  let zh=world?.names?.get(key)?.zh;
  if(!zh&&key.endsWith('|hotel')) zh=`🏨 ${LODGING[city]?.name||'住宿'}`;
  if(!zh) for(const d of data().days){const v=[...d.events.flatMap(e=>[e.venue,...(e.mealOptions||[]).map(o=>o.venue)]),...(d.optionalStops||[]).map(s=>s.venue)].find(v=>v&&venueKey(v)===key);if(v){zh=v.nameZh.split(/[・／]/)[0].trim();break;}}
  zh||=places[key]?.title?.replace(/（.*?）/,'')||saved?.place||memories.store.at(key)[0]?.place||rest;
  return { zh, city, cityName:CITY_NAMES[city]||'', color:CITY_NAMES[city]?cityColor(CITY_NAMES[city]):'#ffd23f' };
}
const memories=new MemoryUI({
  days:()=>data().days, visits:placeVisits, info:placeInfo, team:PARTY, sfx, music, toast,
  today:()=>dateInZone(now()), dayOf:(ms,city)=>dateInZone(new Date(ms),['tpe','sha'].includes(city)?'Asia/Taipei':undefined),
  who:()=>{try{return localStorage.getItem('spain-mem-who')||teamSync.who||'';}catch{return '';}}, setWho:id=>{try{localStorage.setItem('spain-mem-who',id);}catch{}},
  onOpen:open=>{if(world)world.paused=open;},
  walkTo:key=>{tab('world');mountWorld().then(()=>world?.focusPlace(key));},
  tour:()=>{tab('world');mountWorld().then(()=>world?.startTour());},
});
let memoryTimer;
memories.store.addEventListener('change',()=>{clearTimeout(memoryTimer);memoryTimer=setTimeout(()=>{world?.updateMemories();if(state.tab==='world')world?.refreshCard();else if(['now','plan','trip'].includes(state.tab))render();},200);});
// ---- the end of the trip: results, rewards, and the recap film
const finalDays=t=>Date.parse(data().days.at(-1).date)-Date.parse(dateInZone(t))<=2*864e5;
const finale=new FinaleUI({
  days:()=>data().days, now, wishes:()=>({base:wishBase(),state:state.wish.state}), memories, team:PARTY, sfx, music, toast,
  onOpen:open=>{if(world)world.paused=open;},
  claimed:()=>{world?.syncFinale();if(state.tab!=='world')render();},
  showTrophy:()=>{tab('world');mountWorld().then(()=>world?.showTrophy());},
});
// The chest comes up once when the plane home has left, but never on top of something else.
function greetFinale() {
  if(state.preview||!data()||!state.wish.base||document.hidden||state.busy||finale.open||memories.open||finder.isOpen||$('#viewer').open||document.querySelector('dialog[open]')) return;
  const typing=document.activeElement?.matches?.('input,textarea,select'); if(!typing) finale.greet();
}
// ---- search: one box over every day, everything on the lists, and what goes with it
const finder=new Finder({
  source:()=>{const d=data(),w=state.wish.state;return {key:[d,state.wish.base,w.custom?.length,w.hidden?.length],days:d.days,tickets:privateMode()?d.tickets:[],hotels:d.hotels,wishes:wishItems(),phrases:PHRASES};},
  done:()=>state.wish.state.done, today:()=>dateInZone(now()), now, color:id=>CITY_NAMES[id]?cityColor(CITY_NAMES[id]):'',
  onOpen:open=>{if(world)world.paused=open;if(open)sfx.play('tap');},
  canMap:key=>!!places[key], map:key=>{tab('world');mountWorld().then(()=>world?.focusPlace(key));}, go:goToStop,
});
// Open the day and stop at that entry, lit up for a moment.
function goToStop(s) {
  state.date=s.date; saveSetting('selectedDate',s.date).catch(()=>{}); tab('plan');
  const find=()=>(s.id&&document.getElementById(s.id))||(s.key&&document.querySelector(`#main [data-key="${CSS.escape(s.key)}"]`));
  const show=()=>{const el=find();el?.scrollIntoView({block:'start',behavior:'instant'});return el;};
  const el=show(); if(!el) return;
  el.classList.add('found'); el.setAttribute('tabindex','-1'); el.focus({preventScroll:true}); setTimeout(()=>find()?.classList.remove('found'),2600);
  const y=scrollY; setTimeout(()=>{if(Math.abs(scrollY-y)<2)show();},450); // the day's map above may still have grown
}
function setWorldDate(date) { state.date=date; saveSetting('selectedDate',date).catch(()=>{}); world?.refresh(); }
async function mountWorld() {
  const slot=$('#world-slot');
  if (world) return world.mount(slot);
  slot.innerHTML='<div class="world-loading"><div class="world-spinner"></div><p>正在搭建西班牙小鎮…</p></div>';
  try {
    worldLoading ||= import('./world/world.js');
    const { TravelWorld }=await worldLoading;
    world ||= new TravelWorld({
      bookingFor:key=>{const rank={booked:0,todo:1,unconfirmed:2,walkin:3};const hits=bookingOverview(data()).filter(x=>x.key===key&&x.kind in rank).sort((x,y)=>rank[x.kind]-rank[y.kind]);return hits[0]||null;},
      dailyWishes:(date,city)=>dailyPicks(wishItems(),state.wish.state,city,date,3), wishDone:id=>!!state.wish.state.done[id], toggleWish:id=>toggleWish(id), cityOf:day=>currentCityId(day),
      getTrip:()=>data(), getDate:()=>selectedDay().date, setDate:setWorldDate, today:()=>dateInZone(now()), now,
      placeCard, memories, finale, wishCount:key=>openWishCount(wishItems(),state.wish.state,key), toast,
    });
    if(state.tab==='world') world.mount($('#world-slot'));
  } catch(error) { console.error(error); if($('#world-slot')) $('#world-slot').innerHTML=`<div class="world-fallback"><h2>3D 地圖暫時無法載入</h2><p>${esc(error.message)}</p><button class="button primary" data-action="tab" data-tab="now">改看行程首頁</button></div>`; }
}
function confetti(origin) {
  const box=origin?.getBoundingClientRect?.()||{left:innerWidth/2,top:innerHeight/2,width:0,height:0};
  const layer=document.createElement('div'); layer.className='confetti';
  layer.style.left=`${box.left+box.width/2}px`; layer.style.top=`${box.top+box.height/2}px`;
  layer.innerHTML=Array.from({length:18},(_,i)=>`<i style="--a:${i*20}deg;--d:${50+(i*37%45)}px;--c:${['#ff6b6b','#ffd23f','#3fc5ff','#6be675','#ff9de2','#9d70e0'][i%6]}"></i>`).join('');
  document.body.append(layer); setTimeout(()=>layer.remove(),900);
}
async function toggleWish(id, button) {
  const st=state.wish.state, items=wishItems(), item=items.find(i=>i.id===id);
  if(!item) return;
  const before=levelFor(score(items,st).xp).level;
  if(st.done[id]) { delete st.done[id]; sfx.play('close'); teamSync.change(`done:${id}`,0); }
  else {
    st.done[id]=Date.now(); teamSync.change(`done:${id}`,st.done[id]); sfx.play('stamp'); setTimeout(()=>sfx.play('coin'),180); confetti(button);
    const after=levelFor(score(items,st).xp);
    toast(after.level>before?`🎉 升級！旅行團 Lv.${after.level}「${after.title}」`:`🏵️ 蓋章完成：${item.title}　+${item.points||10} XP`);
    if(after.level>before) setTimeout(()=>sfx.play('levelup'),400);
  }
  await saveWishes(); render(); world?.refreshCard(); finder.refresh();
  if(!st.done[id]) return;
  requestAnimationFrame(()=>document.querySelectorAll(`[data-action="wish-toggle"][data-id="${CSS.escape(id)}"]`).forEach(b=>b.closest('.wish,.wrow,.fd-goal')?.classList.add('just-done')));
}
async function loadWishBase() {
  try {
    const saved=await read('settings','wishBase').catch(()=>null);
    if(validWishData(saved)&&!state.wish.base) state.wish.base=saved;
    const response=await fetchFresh('./data/wishlist.json');
    if(response.ok){const fresh=await response.json();if(validWishData(fresh)){state.wish.base=fresh;saveSetting('wishBase',fresh).catch(()=>{});}}
  } catch {}
  if(state.tab==='wish'||state.tab==='world') render();
}
function tab(name) { finder.leave(); state.tab=name; state.search=''; state.filter='all'; render();window.scrollTo(0,0);history.replaceState(null,'',`#${name}`); }
// Full-screen card to show a taxi driver where we are staying.
function driverCard(city) {
  const h=hotelsByCity()[city], link=hotelLink(h);
  if(!link) return toast('請先在「旅程」頁填寫住宿');
  $('#viewer-title').textContent=`${CITY_NAMES[city]||''}住宿・給司機看`;
  $('#viewer-body').innerHTML=`<div class="driver-card"><p class="driver-es">Por favor, lléveme a este alojamiento:</p><p class="driver-zh">請載我們到這間住宿</p>${h.name?`<p class="driver-addr">${esc(h.name)}</p>`:''}${h.address?`<p class="driver-sub">${esc(h.address)}</p>`:`<p class="driver-sub">${esc(h.city||CITY_NAMES[city]||'')}, España</p>`}<div class="actions">${navLink(link.dir,'🧭 開啟導航')}${navLink(link.pin,'在地圖上看 ↗','button secondary')}</div><p class="caption">${esc(CITY_NAMES[city]||'')} · ${LODGING_DATES[city]||''}</p></div>`;
  $('#viewer').showModal();
}
async function openAsset(id) {
  const a=await read('assets',id);
  if (!a) return toast('找不到此附件，請重新匯入同行資料包。');
  if (viewerUrl) URL.revokeObjectURL(viewerUrl);
  viewerUrl=URL.createObjectURL(a.blob);
  $('#viewer-title').textContent=a.name;
  const fileLink=`<a class="button primary" href="${viewerUrl}" download="${esc(a.name)}" target="_blank" rel="noopener">下載／另開附件 ${icon('download')}</a>`;
  $('#viewer-body').innerHTML=a.type.startsWith('image/')?`<div class="image-view"><img src="${viewerUrl}" alt="${esc(a.name)}"></div>${fileLink}`:a.type==='application/pdf'?`<p class="caption">若手機沒有顯示預覽，請下載／另開附件。</p>${fileLink}<iframe src="${viewerUrl}" title="${esc(a.name)}"></iframe>`:`<div class="empty-state"><p>這份附件會交由手機支援的應用程式開啟。</p>${fileLink}</div>`;
  $('#viewer').showModal();
}
async function action(button) {
  const a=button.dataset.action;
  if (a==='tab') tab(button.dataset.tab);
  else if (a==='find') finder.open();
  else if (a==='city') {state.city=state.city===button.dataset.city?null:button.dataset.city;render();}
  else if (a==='day') {state.date=button.dataset.date;saveSetting('selectedDate',state.date).catch(()=>{});tab('plan');}
  else if (a==='today') {const current=currentAndNext(events(),now()).current;state.date=current?.date || (data().days.some(d=>d.date===dateInZone(now()))?dateInZone(now()):data().days[0].date);tab('plan');}
  else if (a==='event-tickets') {state.search=button.dataset.ids.split(',')[0];state.filter='all';state.tab='tickets';render();window.scrollTo(0,0);}
  else if (a==='filter') {state.filter=button.dataset.filter;render();}
  else if (a==='preview') {state.preview=button.dataset.time;tab('now');}
  else if (a==='custom-preview') {const v=$('#preview-time').value;if(!$('#preview-time').checkValidity()||!v)return toast('請選擇旅程期間的有效時間');state.preview=`${v}:00+01:00`;tab('now');}
  else if (a==='live') {state.preview=null;render();toast('已回到裝置實際時間');}
  else if (a==='import') {if(state.busy)return toast('正在匯入，請稍候');$('#pack-input').click();}
  else if (a==='asset') await openAsset(button.dataset.id);
  else if (a==='calendar') {
    const reminder=(data().planningReminders||[]).find(r=>r.id===button.dataset.id);
    if(!reminder?.date)return toast('找不到這筆訂位提醒');
    const url=URL.createObjectURL(new Blob([calendarText(reminder)],{type:'text/calendar;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`Spain_Reminder_${reminder.date.replaceAll('-','')}.ics`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
    toast('下載後匯入手機行事曆，並自行設定通知');
  }
  else if (a==='mode') {if(privateMode()&&!state.share)return toast('目前沒有可用的分享行程，請連線後再試');state.mode=privateMode()?'share':'private';await saveSetting('mode',state.mode);render();toast(privateMode()?'已切換同行完整版':'已切換分享行程版');}
  else if (a==='sync') {await refreshPublicData(true);await state.swReg?.update().catch(()=>{});}
  else if (a==='apply-shell') {if(state.busy)return toast('資料匯入完成後再更新畫面');location.reload();}
  else if (a==='done') {const id=button.dataset.id;state.done.has(id)?state.done.delete(id):state.done.add(id);await saveSetting('done',[...state.done]);render();toast('已更新這台裝置的完成標記');}
  else if (a==='persist') {const result=await navigator.storage?.persist?.();toast(result?'已取得較穩定的離線儲存權限':'瀏覽器未提供保留權限；目前資料仍可離線使用，請保留原資料包');}
  else if (a==='install'&&state.installing) {await state.installing.prompt();state.installing=null;render();}
  else if (a==='clear') {if(confirm('要移除這台裝置的同行行程與票券嗎？原始資料包不會刪除。')) {await clearPrivate();state.privateTrip=null;state.mode='share';render();toast('已移除同行資料，現在是分享行程版');}}
  else if (a==='tool-tab') {state.tools.tab=button.dataset.tab;sfx.play('tap');saveTools();render();}
  else if (a==='tool-eur') {state.tools.eur=Number(button.dataset.v);saveTools();render();}
  else if (a==='tool-rate') {try{state.tools.rate=await fetchRate();state.tools.rateAt=Date.now();saveTools();render();toast(`已更新匯率：1 歐元 ≈ ${state.tools.rate} 台幣`);}catch{toast('目前無法取得匯率，可手動輸入銀行匯率');}}
  else if (a==='split-del') {teamSync.change(`exp:${button.dataset.id}`,null);state.tools.expenses=state.tools.expenses.filter(e=>e.id!==button.dataset.id);await saveTools();render();}
  else if (a==='split-clear') {if(!confirm(teamSync.enabled?'要清空全團的分帳紀錄嗎？其他團員的手機也會一起清空。':'要清空這台手機的所有分帳紀錄嗎？'))return;for(const e of state.tools.expenses)teamSync.change(`exp:${e.id}`,null);state.tools.expenses=[];await saveTools();render();}
  else if (a==='split-copy') {const text=settleText(state.tools);try{await navigator.clipboard.writeText(text);toast('已複製結算，可以貼到群組');}catch{prompt('複製以下內容：',text);}}
  else if (a==='pack') {state.tools.packed[button.dataset.id]=button.checked;sfx.play(button.checked?'coin':'tap');await saveTools();render();}
  else if (a==='speak') {
    if(!('speechSynthesis'in window))return toast('這個瀏覽器不支援語音朗讀');
    const u=new SpeechSynthesisUtterance(button.dataset.text);u.lang='es-ES';u.rate=.9;
    const v=speechSynthesis.getVoices().find(v=>v.lang?.startsWith('es-ES'))||speechSynthesis.getVoices().find(v=>v.lang?.startsWith('es'));if(v)u.voice=v;
    speechSynthesis.cancel();speechSynthesis.speak(u);
  }
  else if (a==='sync-now') {toast('同步中…');const ok=await teamSync.sync();toast(ok?'已和團員同步':teamSync.message);}
  else if (a==='sync-off') {if(!confirm('要在這支手機停用同步嗎？已同步的資料會保留在手機上。'))return;teamSync.disconnect();render();}
  else if (a==='lodging-setup') {tab('trip');requestAnimationFrame(()=>{const el=document.getElementById(`lodging-${button.dataset.city}`)||document.getElementById('lodging');if(el){el.open=true;el.scrollIntoView({block:'start'});el.querySelector('input')?.focus({preventScroll:true});}});}
  else if (a==='driver-card') driverCard(button.dataset.city);
  else if (a==='wish-toggle') await toggleWish(button.dataset.id,button);
  else if (a==='wish-vote') {const v=state.wish.state.votes, id=button.dataset.id, m=button.dataset.member; v[id]=(v[id]||[]).includes(m)?v[id].filter(x=>x!==m):[...(v[id]||[]),m]; teamSync.change(`vote:${id}`,v[id]); sfx.play('tap'); await saveWishes(); render();}
  else if (a==='wish-tab') {state.wish.ui.tab=button.dataset.tab;state.wish.ui.gachaPick=null;sfx.play('tap');saveWishUi();render();}
  else if (a==='wish-city') {state.wish.ui.city=button.dataset.city;sfx.play('tap');saveWishUi();render();}
  else if (a==='cp-set') {state.wish.ui[button.dataset.key]=button.dataset.val;sfx.play('tap');saveWishUi();render();}
  else if (a==='wish-cat') {state.wish.ui.cat=button.dataset.cat;sfx.play('tap');saveWishUi();render();}
  else if (a==='wish-hide') {state.wish.ui.hideDone=!state.wish.ui.hideDone;sfx.play('tap');saveWishUi();render();}
  else if (a==='wish-view') {state.wish.ui.view=button.dataset.view;sfx.play('tap');saveWishUi();render();}
  else if (a==='wish-open') {Object.assign(state.wish.ui,{tab:'list',city:button.dataset.city||'all',cat:'all',q:''});saveWishUi();tab('wish');}
  else if (a==='wish-map') {tab('world');mountWorld().then(()=>world?.focusPlace(button.dataset.place));}
  else if (a==='wish-gacha') {
    const city=currentCityId()||'all';
    state.wish.ui.gachaSpin=true;state.wish.ui.gachaPick=null;sfx.play('gacha');render();
    setTimeout(()=>{state.wish.ui.gachaSpin=false;state.wish.ui.gachaPick=pickGacha(wishItems(),state.wish.state,city);if(!state.wish.ui.gachaPick)toast('所有願望都完成了！太厲害了 🎉');render();},900);
  }
  else if (a==='wish-delete') {if(!confirm('要刪除這個自己新增的願望嗎？'))return;const st=state.wish.state;st.custom=st.custom.filter(i=>i.id!==button.dataset.id);delete st.done[button.dataset.id];teamSync.change(`custom:${button.dataset.id}`,null);await saveWishes();render();}
  else if (a==='wish-export') {
    const mine=state.wish.state.custom||[];
    if(!mine.length)return toast('這台裝置還沒有自己新增的願望');
    const text=mine.map(({custom,...i})=>JSON.stringify(i)).join(',\n');
    try{await navigator.clipboard.writeText(text);toast(`已複製 ${mine.length} 個願望，貼進 wishlist.json 的 items 即可共享`);}catch{prompt('複製以下內容：',text);}
  }
  else if (a==='wish-reset') {if(!confirm(teamSync.enabled?'要清除這台裝置的願望進度嗎？已連線團隊同步，下次同步會從團員資料重新載回。':'要清除這台裝置的蓋章、投票與自己新增的願望嗎？'))return;state.wish.state=emptyWishState();teamSync.meta={};teamSync.saveMeta();await saveWishes();render();toast('已重設願望進度');}
  else if (a==='share') {
    const url=new URL('./',location.href).href;
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return toast('目前是本機預覽；正式上線後即可分享手機網址。');
    if(navigator.share) await navigator.share({title:'我們的西班牙冬日旅程',url});
    else if(navigator.clipboard) {await navigator.clipboard.writeText(url);toast('已複製分享行程網址');}
  }
}
document.addEventListener('click', e => {const b=e.target.closest('[data-action]');if(b) action(b).catch(error=>{if(error.name!=='AbortError')toast(error.message||'操作未完成，請再試一次');});});
document.addEventListener('submit', async e => {
  const syncForm=e.target.closest('[data-sync-form]');
  if(syncForm){e.preventDefault();const code=new FormData(syncForm).get('code')||'';if(!String(code).trim())return;toast('連線中…');const ok=await teamSync.connect(String(code));render();toast(ok?'🎉 已連線！現在和團員共用願望與分帳':teamSync.message);return;}
  const split=e.target.closest('[data-split-form]');
  if(split){e.preventDefault();try{const fd=new FormData(split);const item=makeExpense({title:fd.get('title'),amount:fd.get('amount'),payer:fd.get('payer'),split:fd.getAll('split')});state.tools.expenses.push(item);teamSync.change(`exp:${item.id}`,item);await saveTools();sfx.play('coin');render();toast(`已記帳：${item.title} €${item.amount.toFixed(2)}`);}catch(error){toast(error.message);}return;}
  const form=e.target.closest('[data-wish-form]'); if(!form) return;
  e.preventDefault();
  try { const item=makeCustom(Object.fromEntries(new FormData(form))); state.wish.state.custom.push(item); teamSync.change(`custom:${item.id}`,item); await saveWishes(); sfx.play('coin'); state.wish.ui.tab=item.type; render(); toast(`已加入願望：${item.title}`); }
  catch(error) { toast(error.message); }
});
document.addEventListener('change', e => { if(e.target.matches?.('[data-sync-who]')) { teamSync.setWho(e.target.value); toast('已記住你是誰'); } if(e.target.id==='cp-rate'){const r=Number(e.target.value);if(r>20&&r<60){state.wish.ui.cpRate=r;saveWishUi();render();toast(`匯率已改為 1€ = ${r} 元`);}else toast('匯率請輸入 20–60 之間');} });
document.addEventListener('input', e => {
  if(e.target.id==='wish-search'){state.wish.ui.q=e.target.value;render();return;}
  if(e.target.id==='cp-search'){state.wish.ui.cpq=e.target.value;render();return;}
  const tool=e.target.dataset?.toolInput;
  if(tool){const v=Number(e.target.value);if(Number.isFinite(v)&&v>=0){state.tools[tool]=tool==='rate'?(v||null):v;if(tool==='rate')state.tools.rateAt=null;saveTools();const out=$('.money-out strong');if(out)out.textContent=`NT$ ${Math.round((Number(state.tools.eur)||0)*(state.tools.rate||35)).toLocaleString('zh-TW')}`;}return;}
  if(e.target.id==='ticket-search') {state.search=e.target.value;const pos=e.target.selectionStart;render();$('#ticket-search').focus();try{$('#ticket-search').setSelectionRange(pos,pos);}catch{}}
});
$('#close-viewer').addEventListener('click',()=>$('#viewer').close());
$('#viewer').addEventListener('close',()=>{if(viewerUrl)URL.revokeObjectURL(viewerUrl);viewerUrl=null;$('#viewer-body').replaceChildren();});
$('#pack-input').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;
  if(f.size>60*1024*1024){toast('資料包過大，請使用目前提供的旅行資料包');e.target.value='';return;}
  toast('正在匯入行程與離線附件，請稍候…');state.busy=true;
  try {
    const pack=JSON.parse(await f.text());
    if(state.privateTrip && isOlderVersion(pack.trip?.version,state.privateTrip.version) && !confirm('這份資料包比目前版本舊，仍要匯入嗎？'))return;
    state.privateTrip=await importPack(pack);state.mode='private';await saveSetting('mode','private');
    state.date=state.privateTrip.days.some(d=>d.date===state.date)?state.date:state.privateTrip.days[0].date;
    render();toast(`匯入完成：${state.privateTrip.days.length} 天行程與 ${pack.assets.length} 份離線附件／地圖`);
  }catch(error){toast(`匯入失敗：${error.message}。原資料仍保留。`);}finally{state.busy=false;e.target.value='';}
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();state.installing=e;if(state.tab==='trip')render();});
window.addEventListener('online',()=>{render();toast('已恢復連線，正在檢查行程更新');refreshPublicData();});
window.addEventListener('offline',()=>{render();toast('目前離線，已儲存的行程與附件仍可查看');});
window.addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(TABS.includes(h)){finder.leave();state.tab=h;render();window.scrollTo(0,0);}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){teamSync.sync();render();refreshPublicData();state.swReg?.update().catch(()=>{});}});
async function fetchFresh(path) {
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
  try {return await fetch(path,{cache:'no-store',signal:controller.signal});} finally {clearTimeout(timeout);}
}
async function refreshPublicData(manual=false) {
  if(state.syncing||state.busy)return;
  state.syncing=true;
  const before=`${state.share?.version}|${data()?.version}|${state.date}`;
  if(manual){state.syncMessage='正在檢查網站最新行程…';render();}
  try {
    const response=await fetchFresh('./data/share.json');
    if(!response.ok)throw new Error('網站資料暫時無法取得');
    const fresh=await response.json();if(!validPublicTrip(fresh))throw new Error('網站行程格式不完整');
    const cached=response.headers.get('X-Spain-Offline')==='1';
    if(!state.share||!isOlderVersion(fresh.version,state.share.version)) {
      state.share=fresh;await saveSetting('publicTrip',fresh).catch(()=>{});
      state.syncMessage=cached?'目前使用已儲存的行程，連線後會再檢查。':`行程已是最新：${fresh.version}`;
    } else state.syncMessage=`網站目前提供${fresh.version}，這台手機已保留較新的${state.share.version}；請核對Vercel部署。`;
    if(!cached)state.checkedAt=new Date().toISOString();
    try {
      const versionResponse=await fetchFresh('./version.json');
      if(versionResponse.ok&&versionResponse.headers.get('X-Spain-Offline')!=='1')state.siteVersion=await versionResponse.json();
    }catch{}
    if(state.date&&!data()?.days.some(d=>d.date===state.date))state.date=data()?.days[0]?.date;
    if(manual)toast(state.syncMessage);
    return true;
  }catch(error){state.syncMessage='目前無法取得網站更新，繼續使用已儲存行程。';if(manual)toast(state.syncMessage);return false;}
  finally{state.syncing=false;if(data()&&(manual||state.tab==='trip'||before!==`${state.share?.version}|${data()?.version}|${state.date}`))render();}
}
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',event=>{
  if(event.data?.type!=='APP_VERSION')return;
  event.source?.postMessage({type:'CLIENT_VERSION',build:APP_BUILD});
  if(event.data.build===APP_BUILD)return;
  state.shellUpdate=true;
  const typing=document.activeElement?.matches?.('input,textarea,select');
  if(!state.busy&&!$('#viewer').open&&!typing&&!memories.open&&!finale.open&&state.tab!=='world')location.reload();else{if(data()&&state.tab!=='world')render();toast('新版畫面已下載，到「旅程」頁按「開啟新版畫面」即可更新');}
});
async function boot() {
  try {
    try {const [p,mode,done,publicTrip,date,wishState,toolsState,lodging]=await Promise.all([read('settings','privateTrip'),read('settings','mode'),read('settings','done'),read('settings','publicTrip'),read('settings','selectedDate'),read('settings','wishState'),read('settings','toolsState'),read('settings','lodging')]);if(wishState&&typeof wishState==='object')state.wish.state={...emptyWishState(),...wishState};if(toolsState&&typeof toolsState==='object')state.tools={...emptyToolsState(),...toolsState};if(lodging&&typeof lodging==='object')state.lodging=lodging;state.privateTrip=p||null;state.mode=p?(mode||'private'):'share';state.done=new Set(done||[]);state.share=validPublicTrip(publicTrip)?publicTrip:null;state.date=date||null;}catch{toast('瀏覽器儲存無法使用，目前可瀏覽分享行程版。');}
    if(data())render();
    Promise.all([memories.load(),loadWishBase()]).then(()=>setTimeout(greetFinale,2600));
    setInterval(greetFinale,30000);
    setTimeout(()=>teamSync.sync(),1500);
    setInterval(()=>{if(document.visibilityState==='visible')teamSync.sync();},45000);
    await refreshPublicData();
    if(!data())throw new Error('行程資料尚未載入');
    const today=dateInZone(now());state.date=data().days.some(d=>d.date===today)?today:data().days[0].date;
    const savedDate=await read('settings','selectedDate').catch(()=>null);if(data().days.some(d=>d.date===savedDate))state.date=savedDate;
    const hash=location.hash.slice(1);if(TABS.includes(hash))state.tab=hash;
    render();
    if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{state.swReg=reg;return navigator.serviceWorker.ready;}).then(()=>{state.offlineReady=true;if(state.tab==='trip')render();}).catch(()=>toast('離線頁面尚未準備完成，請確認使用 HTTPS 網址。'));
    setInterval(()=>{const key=clock(now())+dateInZone(now());if(key!==lastRefresh&&!state.preview&&!state.busy&&state.tab==='now')render();lastRefresh=key;},15000);
    setInterval(()=>{if(document.visibilityState==='visible'&&navigator.onLine)refreshPublicData();},60000);
  }catch(error){$('#app').innerHTML=`<main class="empty-state"><h1>還沒能打開旅程</h1><p>${esc(error.message)}</p><p>第一次使用請保持連線，完成開啟後即可離線查看。</p><button class="button primary" onclick="location.reload()">重新開啟</button></main>`;}
}
boot();
