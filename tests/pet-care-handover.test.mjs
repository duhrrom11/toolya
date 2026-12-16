import {test} from 'node:test';
import assert from 'node:assert/strict';
import {careShifts,careDiary,carePlan,careHtml} from '../tools/pet-health/care-handover.mjs';
const source={pets:[{id:1,name:'<Cat>',chip:'PRIVATE-CHIP'},{id:2,name:'Other pet'}],events:[
 {petId:1,id:10,date:'2026-12-10',type:'Tagebuch',title:'PRIVATE TITLE',photo:'PRIVATE PHOTO',cost:230},
 {petId:1,id:11,date:'2026-12-10',type:'Medikament',title:'PRIVATE DRUG'},
 {petId:2,id:12,date:'2026-12-10',type:'Tagebuch',title:'PRIVATE OTHER'},
 {petId:1,id:13,date:'2026-12-28',type:'Tagebuch',title:'FUTURE'},
],meds:[{petId:1,title:'PRIVATE MEDS'}]};
test('only journal titles for the selected pet are offered for reference; none is included in the exported routine',()=>{
 const diary=careDiary(source,1,'2026-12-17');
 assert.deepEqual(diary,{name:'<Cat>',notes:[{id:10,date:'2026-12-10',title:'PRIVATE TITLE'}]});
 const plan=carePlan(diary,'2026-12-18','2026-12-20',new Set(['water','food','medication']),10,'Usual bowl <blue>');
 const html=careHtml(plan,true);
 assert.match(html,/&lt;Cat&gt;/);assert.match(html,/Usual bowl &lt;blue&gt;/);
 assert.equal((html.match(/<section>/g)||[]).length,3);
 assert.doesNotMatch(html,/PRIVATE|OTHER|FUTURE|<Cat>/);
});
test('rejects invalid date ranges and empty routines; removes a note with no supported source',()=>{
 const diary=careDiary(source,1,'2026-12-17');
 assert.equal(carePlan(diary,'2026-12-20','2026-12-18',new Set(['water']),null,''),null);
 assert.equal(carePlan(diary,'2026-12-18','2027-01-03',new Set(['water']),null,''),null);
 assert.equal(carePlan(diary,'2026-12-18','2026-12-18',new Set(['medication']),11,'private'),null);
 assert.equal(carePlan(diary,'2026-12-18','2026-12-18',new Set(['water']),11,'private').note,'');
});
test('two pets and two helpers keep one unresolved task and first-day checks stay on that day',()=>{
 const plans=[1,2].map(id=>carePlan(careDiary(source,id,'2026-12-17'),'2026-12-18','2026-12-18',new Set(['water','food']),null,''));
 const first=new Map([['water',{owner:'A',done:true}],['food',{owner:'B'}]]);
 const second=new Map([['water',{owner:'A'}],['food',{owner:'open'}]]);
 const items=plans.flatMap((p,i)=>careShifts(p,i?second:first)[0].items);
 assert.equal(items.filter(x=>!x.done&&x.owner==='open').length,1);
 const a=careHtml(plans[0],true,first),b=careHtml(plans[1],true,second);
 assert.match(a,/already done/);assert.match(a,/Sitter B/);assert.match(b,/Sitter A/);
 assert.equal((a.match(/type="checkbox"/g)||[]).length,1);
 assert.match(b,/Confirm who/);assert.doesNotMatch(a+b,/PRIVATE/);
 plans[0].dates.push('2026-12-19');
 assert.equal(careShifts(plans[0],first)[1].items[0].done,false);
});
