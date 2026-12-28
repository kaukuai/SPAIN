import { clock } from './time.js';

export const cities = [
  { id:'madrid', name:'馬德里', english:'MADRID', nights:2 },
  { id:'sevilla', name:'塞維亞', english:'SEVILLA', nights:2 },
  { id:'granada', name:'格拉納達', english:'GRANADA', nights:1 },
  { id:'barcelona', name:'巴塞隆納', english:'BARCELONA', nights:5 },
];

// Chinese may break between any two characters, so a title could end one line on 「塞」 and start the next on 「維亞」.
// phrases() cuts a title into pieces that belong together; keepPhrases() lets the browser break only between them.
const NAMES = /塞維[利]?亞|格拉納達|巴塞隆納|巴塞羅納|馬德里|西班牙|聖家堂|奎爾(?:宮|公園|紡織村)?|畢卡索|阿爾罕布拉宮?|納斯里德宮?|佛朗明哥|提森|普拉多|蒙特惠克|蘭布拉|安達魯西亞|瓜達幾維|聖米格爾|阿穆德納|波蓋利亞|主教座堂|主廣場|平安夜|高第|高鐵|米飯|料理|現做的|預案|抬頭|寬簷帽|入夜|輕食|伊比利/g;
const words = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
const phraseCache = new Map();
export function phrases(text) {
  if (phraseCache.has(text)) return phraseCache.get(text);
  const parts = [], cut = t => { if (t) parts.push(...(words ? [...words.segment(t)].map(x => x.segment) : [t])); };
  let at = 0; for (const m of text.matchAll(NAMES)) { cut(text.slice(at, m.index)); parts.push(m[0]); at = m.index + m[0].length; } cut(text.slice(at));
  const out = [];
  for (const p of parts) {
    const last = out[out.length - 1] || '', lead = /^(和|與|及|或|若|在|到|把|從|逛|進|看|吃|喝|買|去|走|坐|搭|拍|住|轉|沿)$/.test(last) && p.length < 7;
    // Closing marks and particles stay with what comes before them, opening brackets with what comes after.
    if (out.length && (lead || /^[\s，。、！？；：,.!?;:）)」』》〉】…・·％%–—\-~／/｜|→]/.test(p) || /[（(「『《〈【¡¿–—\-~／/]$/.test(last) || /^(的|了|們|個|章|色|晚|站|號)$/.test(p) || /\d[:：.]$/.test(last) && /^\d/.test(p)) && (last + p).length < (/^[，。、！？；：）」』》〉】)]/.test(p) ? 20 : 13)) out[out.length - 1] = last + p;
    else out.push(p);
  }
  if (phraseCache.size > 900) phraseCache.clear();
  phraseCache.set(text, out); return out;
}
export function keepPhrases(root, selector = 'h1,h2,h3,.wrow-main b,.qr-main b,.mem-entry small,.hero>p,.gacha strong,.arrival-card p,.ww-item b') {
  if (!words || !root) return;
  for (const el of root.querySelectorAll(selector)) for (const node of [...el.childNodes]) {
    if (node.nodeType !== 3 || node.data.trim().length < 6 || !/[\u3400-\u9fff]/.test(node.data)) continue;
    const span = document.createElement('x-ph'); // its own tag, so no rule written for a <span> can touch it
    phrases(node.data).forEach((p, i) => { if (i) span.append(document.createElement('wbr')); span.append(p); });
    node.replaceWith(span);
  }
}

export function eventKind(event) {
  if (event.lodgingAction) return 'lodging';
  if (['早餐','午餐','晚餐','甜點','條件甜點','餐飲散步','酒吧'].includes(event.category)) return 'dining';
  return 'activity';
}

export function activityTitle(event, day, hotels = []) {
  if (!event.lodgingAction) return event.displayTitle || event.title;
  const city = cities.find(c => c.id === event.cityId);
  const hotel = hotels.find(h => city && h.city.includes(city.name));
  const name = hotel?.name || day?.hotel;
  return `住宿｜${name ? name + '・' : ''}${event.lodgingAction}`;
}

export function eventClock(event, end = false) {
  return clock(new Date(end ? event.end : event.start), end ? event.endTimezone || event.timezone || 'Europe/Madrid' : event.timezone || 'Europe/Madrid');
}

export function cityHighlights(trip, cityId) {
  return trip.days.map(day => {
    const stops = [];
    const seen = new Map();
    for (const event of [...day.events].sort((a,b) => Date.parse(a.start)-Date.parse(b.start))) {
      const candidates=event.mealOptions?.length ? event.mealOptions.map(option=>({...event,...option,id:event.id+'-'+option.id,sourceEventId:event.id,end:option.end||event.end,ticketIds:option.reservation?[option.reservation.id]:[],mealOptions:undefined})) : [event];
      for (const candidate of candidates) {
        if (candidate.venue?.cityId !== cityId || eventKind(candidate) === 'lodging') continue;
        const key = candidate.venue.nameZh + '|' + candidate.venue.nameEn;
        const prior = seen.get(key);
        if (prior) { prior.end = candidate.end; continue; }
        const stop = { ...candidate, overviewTitle:`${candidate.venue.nameZh}（${candidate.venue.nameEn}）` };
        stops.push(stop); seen.set(key,stop);
      }
    }
    const optional = (day.optionalStops || []).filter(stop => stop.venue?.cityId === cityId);
    const positions=new Map(day.events.map((e,index)=>[e.id,index]));
    const entries=[...stops.map(stop=>({kind:'scheduled',stop,rank:2*(positions.get(stop.sourceEventId||stop.id)??Infinity)})),...optional.map(stop=>({kind:'optional',stop,rank:stop.beforeEventId&&positions.has(stop.beforeEventId)?2*positions.get(stop.beforeEventId)-1:stop.afterEventId&&positions.has(stop.afterEventId)?2*positions.get(stop.afterEventId)+1:Infinity}))].sort((a,b)=>a.rank-b.rank);
    return { date:day.date, stops, optional, entries };
  }).filter(day => day.stops.length || day.optional.length);
}

export function calendarText(reminder, created = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reminder.date)) throw new Error('提醒日期格式不完整');
  const escape=text=>String(text||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const fold=line=>{let out='',bytes=0;for(const char of line){const size=new TextEncoder().encode(char).length;if(bytes+size>75){out+='\r\n ';bytes=1;}out+=char;bytes+=size;}return out;};
  const date=reminder.date.replaceAll('-','');
  const end=new Date(reminder.date+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+1);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Spain Pocket Trip//Calendar//ZH-TW','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${escape(reminder.id)}@spain-pocket-trip.local`,`DTSTAMP:${created.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')}`,`DTSTART;VALUE=DATE:${date}`,`DTEND;VALUE=DATE:${end.toISOString().slice(0,10).replaceAll('-','')}`,`SUMMARY:${escape(reminder.title)}`,`DESCRIPTION:${escape(reminder.note)}`,'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
