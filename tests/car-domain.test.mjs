import test from 'node:test';
import assert from 'node:assert/strict';
import {projectDueTasks,createDueSource,validDay,addDays} from '../shared/toolya/connect-due-sources.mjs';
import {validateCarSnapshot,createCarCloudController} from '../shared/toolya/cloud-controller.mjs';
import {buildAllDayCalendar} from '../shared/toolya/calendar-export.mjs';

// Domain tests for Autokosten (A-15): deadline projection (TÜV / HU,
// Inspektion, Versicherung, Kfz-Steuer), snapshot validation, cloud
// controller state, the readonly Connect due-source and the car ICS
// export path. All data is synthetic. On main the car domain rules live
// in these shared modules; the page in tools/car/index.html delegates
// validation, deadlines and the calendar export to them. The in-page
// cost/consumption arithmetic and the DOM mount in connect-car-budget.mjs
// are not Node-importable and stay browser/Playwright territory;
// repair-preview exists only on the premium draft PR #622, not on main.

const today='2026-11-22'; // projection horizon: 2026-12-22
const base=()=>({cars:[{id:3,name:'VW Golf'},{id:4,name:'Fiat 500'}],events:[],tires:[]});

test('car deadlines include today and the horizon day, exclude past and later dates',()=>{
 const data=base();
 data.events=[
  {id:7,carId:3,type:'TÜV / HU',date:'2026-11-22'},
  {id:8,carId:3,type:'Inspektion',date:'2026-12-22',title:'Jahresinspektion'},
  {id:9,carId:4,type:'Versicherung',date:'2026-12-23'},
  {id:10,carId:4,type:'Kfz-Steuer',date:'2026-11-21'}];
 const tasks=projectDueTasks('car',data,today);
 assert.deepEqual(tasks.map(x=>x.itemId),['7','8']);
 // Full task shape of the first deadline, as the dashboard renders it.
 assert.deepEqual(tasks[0],{
  source:'car',kind:'task',id:'car:7',itemId:'7',
  text:'VW Golf · TÜV / HU',due:'2026-11-22',done:false,readonly:true,
  origin:'Autokosten',url:'/tools/car/',
  display:{kind:'car-deadline',vehicle:'VW Golf',type:'TÜV / HU',title:''}});
 assert.equal(tasks[1].text,'VW Golf · Inspektion · Jahresinspektion');
 // Calendar mode lists every valid deadline, including past ones.
 const all=projectDueTasks('car',data,today,true);
 assert.deepEqual(all.map(x=>x.itemId),['10','7','8','9']);
});

test('car projection ignores other event types, impossible dates and unsafe ids',()=>{
 const data={cars:[{id:3,name:'VW Golf'}],events:[
  {id:1,carId:3,type:'Tanken',date:'2026-11-25',title:'Tankbeleg'},
  {id:2,carId:3,type:'Reifenwechsel',date:'2026-11-25'},
  {id:3,carId:3,type:'TÜV / HU',date:'2026-02-30'},
  {id:4,carId:3,type:'TÜV / HU',date:'01.12.2026'},
  {id:-5,carId:3,type:'Inspektion',date:'2026-11-25'},
  {id:Number.MAX_SAFE_INTEGER+1,carId:3,type:'Inspektion',date:'2026-11-25'},
  null,
  {id:11,carId:999,type:'Versicherung',date:'2026-11-24',title:'Beitrag'},
  {id:'evt-9',carId:3,type:'Inspektion',date:'2026-11-25'}],tires:[]};
 const tasks=projectDueTasks('car',data,today);
 assert.deepEqual(tasks.map(x=>x.itemId),['11','evt-9']);
 // Unknown vehicle falls back to a generic label and an empty display name.
 assert.equal(tasks[0].text,'Fahrzeug · Versicherung · Beitrag');
 assert.equal(tasks[0].display.vehicle,'');
 // String ids from the page are valid source ids and keep their form.
 assert.equal(tasks[1].id,'car:evt-9');
 assert.equal(tasks[1].text,'VW Golf · Inspektion');
});

test('car projection trims names and titles, falls back for unnamed cars and caps text',()=>{
 const data={cars:[{id:3,name:'  Golf  '},{id:5}],events:[
  {id:1,carId:3,type:'TÜV / HU',date:'2026-11-25',title:'  HU  '},
  {id:2,carId:5,type:'Inspektion',date:'2026-11-26'},
  {id:3,carId:3,type:'TÜV / HU',date:'2026-11-27',title:'X'.repeat(200)}],tires:[]};
 const tasks=projectDueTasks('car',data,today);
 // The composed text uses the raw event title (same pattern as loans/pets);
 // only the display fields and the outer text ends are trimmed (label()).
 assert.equal(tasks[0].text,'Golf · TÜV / HU ·   HU');
 assert.equal(tasks[0].display.vehicle,'Golf');
 assert.equal(tasks[1].text,'Fahrzeug · Inspektion');
 assert.equal(tasks[1].display.vehicle,'');
 // The shared task builder caps the whole composed text at 160 characters.
 assert.equal(tasks[2].text.length,160);
 assert.ok(tasks[2].text.startsWith('Golf · TÜV / HU · '));
});

test('car deadlines sort by due date and break ties by task id',()=>{
 const data=base();
 data.events=[
  {id:20,carId:3,type:'Versicherung',date:'2026-11-25'},
  {id:3,carId:3,type:'Inspektion',date:'2026-11-25'},
  {id:9,carId:4,type:'Kfz-Steuer',date:'2026-11-24'}];
 const tasks=projectDueTasks('car',data,today);
 assert.deepEqual(tasks.map(x=>x.itemId),['9','20','3']);
});

test('car due projection rejects invalid snapshots, days and sources',()=>{
 assert.throws(()=>projectDueTasks('car',{cars:[],events:[]},today),/Ungültiger Autokosten-Datenstand/);
 assert.throws(()=>projectDueTasks('car',base(),'2026-02-30'),/Ungültiges Tagesdatum/);
 assert.throws(()=>projectDueTasks('car',base(),'22.11.2026'),/Ungültiges Tagesdatum/);
 assert.throws(()=>projectDueTasks('unbekannt',base(),today),/Unbekannte Aufgabenquelle/);
 assert.equal(validDay('2028-02-29'),true);
 assert.equal(validDay('2026-02-29'),false);
 assert.equal(addDays('2026-11-22',30),'2026-12-22');
 assert.equal(addDays('2026-02-30',1),null);
});

test('car snapshot validation accepts full records and rejects broken collections',()=>{
 const full={cars:[{id:1,name:'Golf',plate:'SB-AB 123'}],
  events:[{id:2,carId:1,type:'Tanken',cost:62.4}],
  tires:[{id:3,season:'Winter',size:'205/55 R16'}],extra:'bleibt'};
 assert.equal(validateCarSnapshot(full),full);
 assert.deepEqual(validateCarSnapshot({cars:[],events:[],tires:[]}),{cars:[],events:[],tires:[]});
 // Unlike the loans/pet validators, the car validator checks the three
 // collections only, not their entries (pinned source behaviour).
 const loose={cars:['text'],events:[null],tires:[42]};
 assert.equal(validateCarSnapshot(loose),loose);
 for(const bad of [
  {cars:[],events:[]},                       // tires fehlt
  {cars:{},events:[],tires:[]},              // cars kein Array
  {cars:[],events:'text',tires:[]},          // events kein Array
  [],'kein-objekt',42,null,undefined])
  assert.throws(()=>validateCarSnapshot(bad),/Ungültiger Autokosten-Datenstand/);
});

function memoryRepository(stored=null){
 let row=stored,revision=stored?1:null,writes=0;
 return {
  async read(){return row?{exists:true,data:structuredClone(row),revision}:{exists:false,data:null,revision:null};},
  async save(data,expected){
   if(expected!==revision)throw Error('Konflikt');
   row=structuredClone(data);revision=revision===null?1:revision+1;writes++;
   return {data:structuredClone(row),revision};
  },
  writes:()=>writes
 };
}

test('car controller starts empty, replaces data and hands out defensive copies',async()=>{
 const repo=memoryRepository();
 const controller=createCarCloudController(repo);
 assert.equal(controller.ready,false);
 assert.throws(()=>controller.snapshot(),/noch nicht geladen/);
 await controller.load();
 assert.equal(controller.ready,true);
 assert.deepEqual(controller.snapshot(),{cars:[],events:[],tires:[]});
 const next={cars:[{id:1,name:'Golf'}],events:[],tires:[{id:2,season:'Winter'}]};
 const saved=await controller.replace(next);
 assert.equal(controller.revision,1);
 assert.deepEqual(saved,next);
 saved.cars[0].name='Manipuliert';
 assert.equal(controller.snapshot().cars[0].name,'Golf');
});

test('car controller validates before writing and fails closed after a save error',async()=>{
 const repo=memoryRepository({cars:[],events:[],tires:[]});
 const controller=createCarCloudController(repo);
 await controller.load();
 await assert.rejects(controller.replace({cars:[],events:[]}),/Ungültiger Autokosten-Datenstand/);
 assert.equal(repo.writes(),0);
 await assert.rejects(
  controller.replace({cars:[],events:[],tires:[]},{expectedRevision:99}),
  /Datenstand hat sich verändert/);
 assert.equal(repo.writes(),0);
 const failing=createCarCloudController({
  read:async()=>({exists:true,data:{cars:[],events:[],tires:[]},revision:3}),
  save:async()=>{throw Error('Netzwerkfehler');}});
 await failing.load();
 await assert.rejects(failing.replace({cars:[],events:[],tires:[]}),/Netzwerkfehler/);
 assert.equal(failing.ready,false);
 assert.throws(()=>failing.snapshot(),/noch nicht geladen/);
});

test('car controller rejects inconsistent cloud read answers',async()=>{
 const controller=createCarCloudController({
  read:async()=>({exists:true,data:null,revision:2}),
  save:async()=>{throw Error('unexpected');}});
 await assert.rejects(controller.load(),/inkonsistent/);
 assert.equal(controller.ready,false);
 const invalid=createCarCloudController({
  read:async()=>({exists:true,data:{cars:[]},revision:1}),
  save:async()=>{throw Error('unexpected');}});
 await assert.rejects(invalid.load(),/Ungültiger Autokosten-Datenstand/);
});

function dueFixture(){
 const user={id:'11111111-1111-4111-8111-111111111111',is_anonymous:false};
 let rpcCalls=0;
 const snapshot={cars:[{id:3,name:'VW Golf'}],events:[
  {id:7,carId:3,type:'TÜV / HU',date:'2026-12-01',title:'HU'}],tires:[]};
 const client={
  auth:{
   async getUser(){return {data:{user},error:null};},
   async getSession(){return {data:{session:{access_token:'fixture-token'}},error:null};}},
  from(table){
   assert.equal(table,'user_data');
   const q={select(){return q;},eq(){return q;},async maybeSingle(){
    return {data:{id:1,user_id:user.id,tool:'autokosten-reifenwechsel',
     data:structuredClone(snapshot),revision:1},error:null};}};
   return q;},
  rpc(){rpcCalls++;return {setHeader:async()=>({data:null,error:{message:'unerwartet'}})};}
 };
 return {client,rpcCalls:()=>rpcCalls};
}

test('car due source lists deadlines but never completes them outside the tool',async()=>{
 const f=dueFixture();
 assert.throws(()=>createDueSource(f.client,'unbekannt'),/Unbekannte Aufgabenquelle/);
 const unloaded=createDueSource(f.client,'car');
 await assert.rejects(
  unloaded.setDone({source:'car',kind:'task',id:'car:7',itemId:'7'},true),/neu geladen/);
 // Calendar mode lists the deadline regardless of the current date.
 const connector=createDueSource(f.client,'car',{calendar:true});
 const loaded=await connector.load();
 assert.deepEqual(loaded.shopping,[]);
 assert.equal(loaded.tasks.length,1);
 assert.equal(loaded.tasks[0].id,'car:7');
 assert.equal(loaded.tasks[0].due,'2026-12-01');
 // Vehicle deadlines are readonly: completion is refused before any write.
 await assert.rejects(connector.setDone(loaded.tasks[0],true),/Original-Tool/);
 assert.equal(f.rpcCalls(),0);
});

test('car ICS export builds the all-day file used by the event download',()=>{
 const ics=buildAllDayCalendar({
  title:'HU (VW Golf)',date:'2026-12-01',
  description:'KFZ-Termin',uid:'car-7@toolya.app',
  now:new Date('2026-11-22T10:00:00Z')});
 assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
 assert.ok(ics.includes('UID:car-7@toolya.app\r\n'));
 assert.ok(ics.includes('DTSTART;VALUE=DATE:20261201\r\n'));
 assert.ok(ics.includes('SUMMARY:HU (VW Golf)\r\n'));
 assert.ok(ics.includes('DTSTAMP:20261122T100000Z\r\n'));
 assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
 // Fehlerfälle: unmögliche oder falsch formatierte Daten ergeben keine Datei.
 assert.equal(buildAllDayCalendar({title:'X',date:'2026-04-31',description:'',uid:'car-1@toolya.app'}),null);
 assert.equal(buildAllDayCalendar({title:'X',date:'01.12.2026',description:'',uid:'car-1@toolya.app'}),null);
});
