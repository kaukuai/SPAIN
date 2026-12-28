import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { currentTrip, reservationsForEvent } from '../app/updates.js';
import { cityHighlights, calendarText } from '../app/presentation.js';
import { currentAndNext } from '../app/time.js';

const trip=JSON.parse(readFileSync(new URL('../app/data/share.json',import.meta.url)));
const day=date=>trip.days.find(d=>d.date===date);

test('Two confirmed New Year lunches occupy one choice block, never two current activities',()=>{
  const lunch=day('2027-01-01').events.find(e=>e.mealOptions?.length);
  assert.equal(lunch.mealOptions.length,2);
  assert.deepEqual(reservationsForEvent(lunch).map(b=>[b.title.match(/Margherita|El Furacu Restaurant/)[0],b.time]),[['Margherita','13:45'],['El Furacu Restaurant','14:00']]);
  const current=currentAndNext(day('2027-01-01').events,new Date('2027-01-01T14:00:00+01:00')).current;
  assert.equal(current.id,lunch.id);
  assert.match(current.title,/擇一/);
  // booking sheet 2026-12-08: the 7 Portes table is at 19:00 (earlier notes said 18:30)
  assert.equal(day('2027-01-01').events.find(e=>e.reservation?.id==='R7PORTES').start,'2027-01-01T19:00:00+01:00');
  assert.equal(day('2027-01-01').events.find(e=>e.id==='166eff210f86').start,'2027-01-01T11:30:00+01:00');
  assert.ok(!JSON.stringify(day('2027-01-01')).match(/Ugot|Mussol/));
});

test('Untimed visits stay next to the correct meal or attraction in the city overview',()=>{
  const overview=cityHighlights(trip,'barcelona');
  const entries=date=>overview.find(d=>d.date===date).entries;
  const names=date=>entries(date).map(e=>e.stop.title);
  const jan1=names('2027-01-01');
  assert.ok(jan1.findIndex(s=>s.includes('Mauri'))<jan1.findIndex(s=>s.includes('已購米拉')));
  const lunchIndices=entries('2027-01-01').map((e,i)=>e.stop.reservation?.id==='RMARGHERITA'||e.stop.reservation?.id==='RFURACU'?i:-1).filter(i=>i>=0);
  assert.equal(lunchIndices.length,2);
  assert.ok(lunchIndices[0]<lunchIndices[1]);
  assert.equal(jan1.findIndex(s=>s.includes('Sartoria')),-1,'Sartoria moved to a booked 12/31 lunch');
  const dec31=names('2026-12-31');
  assert.ok(dec31.findIndex(s=>s.includes('Sartoria'))<dec31.findIndex(s=>s.includes('Bodega Quimet')),'13:30 pizza, then an after-lunch vermut');
  const route=['Vermuteria Puigmartí','La Vermuteria del Tano','Puertecillo Sagrada Familia'].map(name=>dec31.findIndex(s=>s.includes(name)));
  assert.ok(route[0]<route[1]&&route[1]<route[2]);
  assert.ok(route[0]>dec31.findIndex(s=>s.includes('Bodega Quimet')),'vermouth bars come after lunch and Quimet');
  const jan2=names('2027-01-02');
  assert.ok(jan2.findIndex(s=>s.includes('Galisteo'))<jan2.findIndex(s=>s.includes('地下教堂')));
  for(const date of ['2026-12-29','2026-12-30','2027-01-01']) {
    const bar=day(date).optionalStops.find(s=>s.visitGroup==='paradiso-once');
    assert.ok(bar&&!bar.start&&!bar.end);
  }
});

test('Restaurant updates preserve a device PDF while adding both alternatives and the new dinner',()=>{
  const privateTrip=structuredClone(trip);
  privateTrip.version='2026-10-19-v1';
  privateTrip.tickets=[{id:'RMARGHERITA',files:[{assetId:'local-confirmation'}]}];
  const merged=currentTrip(trip,privateTrip);
  assert.deepEqual(merged.tickets.find(t=>t.id==='RMARGHERITA').files,[{assetId:'local-confirmation'}]);
  assert.equal(merged.tickets.find(t=>t.id==='RFURACU').time,'14:00');
  assert.equal(merged.tickets.find(t=>t.id==='R7PORTES').time,'19:00');
  const lunch=merged.days.find(d=>d.date==='2027-01-01').events.find(e=>e.mealOptions?.length);
  assert.deepEqual(lunch.ticketIds,['RMARGHERITA','RFURACU']);
  assert.equal(merged.planningReminders[0].id,'choose-newyear-lunch');
  assert.equal(privateTrip.tickets.length,1);
});

test('A dated reminder is an importable all-day event, and the bought Palau Güell ticket no longer has one',()=>{
  assert.ok(!trip.planningReminders.some(r=>r.id==='palau-picasso-booking'));
  const reminder={id:'x',title:'試訂奎爾宮 1/2 門票（西班牙版官網）',note:'奎爾宮門票約在一週前開放、需用西班牙版官網購買，訂不到再隔天重試。',date:'2026-12-26',mapUrl:'https://inici.palauguell.cat/en/'};
  const ics=calendarText({...reminder,note:reminder.note+'\n備註,分號;反斜線\\'},new Date('2026-10-21T01:00:00Z'));
  const unfolded=ics.replace(/\r\n /g,'');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.match(unfolded,/DTSTART;VALUE=DATE:20261226\r\n/);
  assert.match(unfolded,/DTEND;VALUE=DATE:20261227\r\n/);
  assert.match(unfolded,/DTSTAMP:20261021T010000Z/);
  assert.ok(unfolded.includes('\\n備註\\,分號\\;反斜線\\\\'));
  assert.ok(ics.split('\r\n').every(line=>new TextEncoder().encode(line).length<=75));
  assert.throws(()=>calendarText({...reminder,date:'invalid'}));
});

test('Christmas Eve: DCorazón 20:30 dinner, then the Almudena midnight mass and back after 01:15',()=>{
  const ev=day('2026-12-24').events;
  const dinner=ev.find(e=>e.venue?.nameEn==='DCorazón');
  assert.equal(dinner.start,'2026-12-24T20:30:00+01:00');
  assert.equal(dinner.reservation.time,'20:30');
  assert.equal(dinner.mapUrl,'https://maps.app.goo.gl/edZ5MMKaLS1QNKBo9');
  const mass=ev.find(e=>e.venue?.nameEn==='Catedral de la Almudena');
  assert.ok(ev.indexOf(dinner)<ev.indexOf(mass));
  assert.match(mass.title,/Misa del Gallo/);
  assert.equal(mass.end,'2026-12-25T01:15:00+01:00');
  assert.ok(!ev.some(e=>/晚餐未安排/.test(e.title)));
  const all=trip.days.flatMap(d=>d.events);
  assert.equal(currentAndNext(all,new Date('2026-12-25T00:30:00+01:00')).current.id,mass.id,'past midnight the mass is still the current activity');
  assert.match(day('2026-12-24').title,/子夜彌撒/);
});

test('Booking confirmations: check-in windows are on the lodging steps, without private details',()=>{
  const ev=Object.fromEntries(trip.days.flatMap(d=>d.events).map(e=>[e.id,e]));
  const tip=id=>ev[id].activity.tips.find(t=>t.startsWith('🏨'));
  assert.match(tip('7e3a31eba804'),/15:00 起才能入住/,'Barcelona arrival 14:15 is before check-in');
  assert.match(tip('e88e0422f2b6'),/10:00/,'Granada desk opens at 10:00, we leave 07:25');
  assert.match(tip('b996636e0765'),/00:00/);
  assert.match(ev['281b57de2fec'].activity.tips[0],/Vueling/,'existing tips are kept');
  const r=trip.planningReminders.find(r=>r.id==='lodging-checkin-times');
  assert.ok(r);
  assert.ok(!/\d{4}\.\d{3}\.\d{3}|911 21 24 41|628 25 94 07|636 40 00 61|932 68 28 68|Arenal 8|Princep Jordi|Párraga|Ruiz de Alda/.test(JSON.stringify(trip)),'no booking numbers, phones or addresses on the public site');
});

test('Flight labels and transfer notes match the ticketed departure times',()=>{
  const all=trip.days.flatMap(d=>d.events);
  const hm=iso=>iso.slice(11,16);
  for(const e of all.filter(x=>x.isFlight&&x.displayTime)){
    const [dep,arr]=e.displayTime.split('→');
    assert.ok(dep.includes(hm(e.start)),`${e.number} label ${e.displayTime} vs start ${e.start}`);
    assert.ok(arr.includes(hm(e.end)),`${e.number} label ${e.displayTime} vs end ${e.end}`);
  }
  const ev=id=>all.find(e=>e.id===id);
  assert.match(ev('journey-outbound-transfer').activity.description,/01:00 續飛/);
  assert.match(ev('journey-return-transfer').activity.description,/12:10 續飛/);
  assert.equal(ev('journey-outbound-transfer').end,ev('journey-mu709').start);
  assert.equal(ev('journey-return-transfer').end,ev('journey-mu5007').start);
});
