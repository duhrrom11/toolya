import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCalendarHistory,storedDay,addMonths} from '../shared/toolya/connect-calendar-history.mjs';
import {projectWgCalendar} from '../shared/toolya/connect-wg-lists.mjs';
test('calendar dates are strict and warranty months clamp to month end',()=>{
 assert.equal(storedDay('29.2.2024'),'2024-02-29');
 assert.equal(storedDay('31.2.2024'),null);
 assert.equal(addMonths('2024-01-31',1),'2024-02-29');
 assert.equal(addMonths('2025-01-31',1),'2025-02-28');
});
test('budget history and deadlines retain user text and never mutate source',()=>{
 const snapshot={entries:[{id:1,title:'Mein Gerät',date:'2024-01-31',warrantyMonths:1,returnDays:14}],goals:[],budgets:{}};
 const before=JSON.stringify(snapshot),events=projectCalendarHistory('budget',snapshot);
 assert.deepEqual(events.map(x=>x.date),['2024-01-31','2024-02-14','2024-02-29']);
 assert.equal(events[0].done,true);
 assert.equal(events[2].titleEn,'Warranty expiry · Mein Gerät');
 assert.equal(JSON.stringify(snapshot),before);
});
test('watering history deduplicates dates and feeding remains conditional',()=>{
 const snapshot={plants:[{id:1,name:'Rose',lastWatered:'2026-11-20',waterHistory:['2026-11-20','2026-11-13'],lastFertilized:'2026-11-01',carePlan:{feedDays:30}}],inventory:[],seeds:[],beetSlots:[]};
 const events=projectCalendarHistory('plants',snapshot);
 assert.equal(events.filter(x=>x.titleEn.startsWith('Watered')).length,2);
 assert.equal(events.find(x=>x.titleEn.startsWith('Feed if')).date,'2026-12-01');
});
test('vehicle deadlines are not duplicated by history projection',()=>{
 const events=projectCalendarHistory('car',{cars:[{id:1,name:'Car'}],tires:[],events:[{id:1,carId:1,type:'Inspektion',date:'2026-12-01'},{id:2,carId:1,type:'Reparatur',date:'2026-01-01'}]});
 assert.equal(events.length,1);assert.equal(events[0].titleEn,'Repair · Car');
});
test('WG events stay read-only and use authorized group IDs',()=>{
 const row={id:'12345678-1234-4234-8234-123456789abc',payload:{events:[{id:1,title:'Meeting',date:'2026-12-01'},{id:2,title:'Invalid',date:'2026-02-30'}]}};
 const events=projectWgCalendar(row);assert.equal(events.length,1);assert.equal(events[0].calendarOnly,true);assert.equal(events[0].readonly,true);
});

test('WG contract deadlines remain read-only and preserve event time',()=>{
 const row={id:'12345678-1234-4234-8234-123456789abc',payload:{events:[{id:1,title:'Meeting',date:'2026-12-01',timeStart:'09:30'}],contracts:[{id:1,name:'Internet',noticeDate:'2027-01-31'}]}};
 const events=projectWgCalendar(row);assert.equal(events.length,2);assert.equal(events[0].time,'09:30');assert.equal(events[1].display.kind,'wg-contract');assert.ok(events.every(e=>e.readonly));
});
test('plant recurrence is projected, not saved',()=>{
 const snapshot={plants:[{id:1,name:'Rose',lastWatered:'2026-11-20',interval:7,waterHistory:['2026-11-20'],lastFertilized:'2026-11-01',carePlan:{feedDays:30}}],inventory:[],seeds:[],beetSlots:[]};
 const before=JSON.stringify(snapshot),events=projectCalendarHistory('plants',snapshot);
 const water=events.find(e=>e.titleEn.startsWith('Watering (forecast)'));assert.equal(water.date,'2026-12-04');assert.equal(water.repeatDays,7);assert.equal(events.find(e=>e.titleEn.startsWith('Feed if')).repeatDays,30);assert.equal(JSON.stringify(snapshot),before);
});
