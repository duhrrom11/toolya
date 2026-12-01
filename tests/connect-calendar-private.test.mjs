import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarEventsForDay} from '../shared/toolya/calendar-recurrence.mjs';
import {projectWishOccasions,readWishOccasions} from '../shared/toolya/connect-calendar-wishes.mjs';
import {readEstateCalendar,ESTATE_CALENDAR_PREFIX} from '../shared/toolya/connect-calendar-estate.mjs';
import {estateText} from '../shared/toolya/i18n/estate-copy.mjs';
const uid='owner-a',id='12345678-1234-4234-8234-123456789abc';
test('annual leap day matches original tool and does not invent earlier years',()=>{
 const [event]=projectWishOccasions([{id,user_id:uid,title:'Geburtstag',occasion_date:'2024-02-29',repeats_yearly:true}],uid);
 assert.equal(event.titleEn,'Occasion · Geburtstag');
 for(const [date,count] of [['2023-02-28',0],['2024-02-29',1],['2025-02-28',1],['2028-02-28',0],['2028-02-29',1],['2100-02-28',1],['2025-03-01',0]])assert.equal(calendarEventsForDay([event],date).length,count,date);
});
test('one-off and day interval projections retain rules and never mutate',()=>{
 const e={id:'a',date:'2026-03-22',repeatDays:7,action:()=>{}};
 assert.equal(calendarEventsForDay([e],'2026-03-29')[0].action,null);
 assert.equal(calendarEventsForDay([e],'2026-04-05').length,1);
 assert.equal(calendarEventsForDay([{...e,repeatDays:undefined}],'2026-03-29').length,0);
 assert.equal(calendarEventsForDay([e],'2026-02-30').length,0);
 assert.equal(e.date,'2026-03-22');
});
test('wish rows from other accounts and invalid dates are excluded',()=>{
 const base={id,user_id:uid,title:'Private',occasion_date:'2026-12-01'};
 assert.equal(projectWishOccasions([base,{...base,user_id:'other'},{...base,occasion_date:'2026-02-30'}],uid).length,1);
});
test('wish reads fail closed if account switches during request',async()=>{
 let calls=0;
 const client={auth:{getUser:async()=>({data:{user:{id:++calls===1?uid:'other'}}})},from:()=>({select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[]})})};
 await assert.rejects(readWishOccasions(client,uid),/Account changed/);
});
test('estate sharing is absent by default, account scoped and revocable',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)||null};
 assert.deepEqual(readEstateCalendar(storage,uid),[]);
 map.set(ESTATE_CALENDAR_PREFIX+uid,JSON.stringify({version:1,enabled:true,reviewDate:'2027-01-01',secret:'must not appear'}));
 const [event]=readEstateCalendar(storage,uid);
 assert.equal(event.date,'2027-01-01');assert.equal(event.titleEn,'Review estate details');
 assert.ok(!JSON.stringify(event).includes('secret'));
 assert.deepEqual(readEstateCalendar(storage,'other'),[]);
 map.delete(ESTATE_CALENDAR_PREFIX+uid);
 assert.deepEqual(readEstateCalendar(storage,uid),[]);
});
test('estate consent is reversible in both languages',()=>{
 assert.equal(estateText('Überprüfungstermin freigeben','en'),'Share review date');
 assert.equal(estateText('Revoke calendar sharing','de'),'Kalenderfreigabe widerrufen');
});
