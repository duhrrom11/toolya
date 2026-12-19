import test from 'node:test';
import assert from 'node:assert/strict';
import {projectDueTasks,validDay,addDays} from '../shared/toolya/connect-due-sources.mjs';
import {validatePetHealthSnapshot,createPetHealthCloudController} from '../shared/toolya/cloud-controller.mjs';
import {buildAllDayCalendar} from '../shared/toolya/calendar-export.mjs';

// Domain tests for Tiergesundheit (A-13): deadline projection (vaccination
// expiry + deworming interval), snapshot validation, cloud controller state
// and the pet-health ICS export path. All data is synthetic; the page logic
// in tools/pet-health/index.html delegates these rules to the shared modules
// tested here (the Connect projection mirrors the in-page +90-day worming
// rule and the vaccination expiry display).

const today='2026-11-22'; // horizon for non-calendar projection: 2026-12-22
const base=()=>({pets:[{id:5,name:'Milo'},{id:6,name:'Luna'}],meds:[],events:[]});

test('pet vaccination tasks respect the 30-day horizon boundary',()=>{
 const data=base();
 data.events=[
  {id:1,petId:5,type:'Impfung',title:'Tollwut',date:'2025-11-01',expiryDate:'2026-12-22'},
  {id:2,petId:5,type:'Impfung',title:'Staupe',date:'2025-11-01',expiryDate:'2026-12-23'},
  {id:3,petId:6,type:'Impfung',title:'Leukose',date:'2025-10-01',expiryDate:'2026-11-01'}];
 const tasks=projectDueTasks('pet',data,today);
 // Expiry exactly on the horizon and an already overdue expiry are shown;
 // one day past the horizon is not.
 assert.deepEqual(tasks.map(x=>x.itemId),['vaccine-3','vaccine-1']);
 assert.equal(tasks[0].due,'2026-11-01');
 assert.equal(tasks[1].due,'2026-12-22');
 const all=projectDueTasks('pet',data,today,true);
 assert.deepEqual(all.map(x=>x.itemId),['vaccine-3','vaccine-1','vaccine-2']);
});

test('pet vaccination projection ignores non-vaccines, missing and impossible expiry dates',()=>{
 const data=base();
 data.events=[
  {id:1,petId:5,type:'Medikament',title:'Herztablette',date:'2026-11-20',expiryDate:'2026-11-25'},
  {id:2,petId:5,type:'Impfung',title:'Ohne Ablauf',date:'2026-11-20'},
  {id:3,petId:5,type:'Impfung',title:'Falsches Datum',date:'2026-11-20',expiryDate:'2026-02-30'},
  {id:4,petId:5,type:'Impfung',title:'Anderes Format',date:'2026-11-20',expiryDate:'25.11.2026'},
  {id:5,petId:5,type:'Tierarzt',title:'Kontrolle',date:'2026-11-20',expiryDate:'2026-11-25'}];
 assert.deepEqual(projectDueTasks('pet',data,today),[]);
});

test('pet vaccination task names fall back for unknown pets and trim long titles',()=>{
 const data=base();
 data.events=[
  {id:7,petId:999,type:'Impfung',title:'',date:'2026-01-01',expiryDate:'2026-11-25'},
  {id:8,petId:5,type:'Impfung',title:'X'.repeat(200),date:'2026-01-01',expiryDate:'2026-11-26'}];
 const tasks=projectDueTasks('pet',data,today);
 assert.equal(tasks.length,2);
 assert.equal(tasks[0].text,'Haustier · Impfung auffrischen');
 assert.equal(tasks[0].display.pet,'');
 assert.ok(tasks[1].text.startsWith('Milo · Impfung auffrischen · '));
 // The shared task builder caps the whole composed text at 160 characters.
 assert.equal(tasks[1].text.length,160);
});

test('pet deworming projection uses the latest event per pet and adds exactly 90 days',()=>{
 const data=base();
 data.events=[
  {id:1,petId:5,type:'Entwurmung',date:'2026-08-01'},
  {id:2,petId:5,type:'Entwurmung',date:'2026-09-01'},
  {id:3,petId:6,type:'Entwurmung',date:'2026-08-20'}];
 const tasks=projectDueTasks('pet',data,today);
 assert.deepEqual(tasks.map(x=>[x.itemId,x.due]),[
  ['worm-6','2026-11-18'],
  ['worm-5','2026-11-30']]);
 assert.ok(tasks.every(x=>x.readonly&&x.done===false));
});

test('pet deworming projection hides future intervals outside the horizon unless calendar mode',()=>{
 const data=base();
 data.events=[{id:1,petId:5,type:'Entwurmung',date:'2026-11-20'}];
 assert.deepEqual(projectDueTasks('pet',data,today),[]);
 const all=projectDueTasks('pet',data,today,true);
 assert.equal(all.length,1);
 assert.equal(all[0].due,'2027-02-18');
});

test('pet deworming projection survives leap years and ignores invalid worming records',()=>{
 const data=base();
 data.events=[
  {id:1,petId:5,type:'Entwurmung',date:'2027-12-01'},
  {id:2,petId:6,type:'Entwurmung',date:'2026-02-30'},
  {id:Number.MAX_SAFE_INTEGER+1,petId:6,type:'Entwurmung',date:'2026-09-01'},
  {id:3,petId:-4,type:'Entwurmung',date:'2026-09-01'}];
 const all=projectDueTasks('pet',data,'2027-12-15',true);
 assert.deepEqual(all.map(x=>[x.itemId,x.due]),[['worm-5','2028-02-29']]);
});

test('pet due projection rejects invalid snapshots, days and sources',()=>{
 assert.throws(()=>projectDueTasks('pet',{pets:[],events:[]},today),/Ungültiger Haustier-Datenstand/);
 assert.throws(()=>projectDueTasks('pet',base(),'2026-02-30'),/Ungültiges Tagesdatum/);
 assert.throws(()=>projectDueTasks('pet',base(),'22.11.2026'),/Ungültiges Tagesdatum/);
 assert.throws(()=>projectDueTasks('unknown',base(),today),/Unbekannte Aufgabenquelle/);
 assert.equal(validDay('2026-11-22'),true);
 assert.equal(validDay('2026-1-5'),false);
 assert.equal(validDay(20261122),false);
 assert.equal(addDays('2026-11-15',90),'2027-02-13');
 assert.equal(addDays('2026-02-30',1),null);
 assert.equal(addDays('2026-01-01',1.5),null);
});

test('pet health snapshot validation accepts full records and rejects broken collections',()=>{
 const full={pets:[{id:1,name:'Milo',vet:{name:'Praxis Süd',tel:'0123'}}],
  events:[{id:2,petId:1,type:'Impfung',cost:49.9,weight:null}],
  meds:[{id:3,name:'Zeckenschutz',stock:'2 Stück'}],extra:'bleibt'};
 assert.equal(validatePetHealthSnapshot(full),full);
 assert.deepEqual(validatePetHealthSnapshot({pets:[],events:[],meds:[]}),{pets:[],events:[],meds:[]});
 for(const bad of [
  {pets:[],events:[]},                                  // meds fehlt
  {pets:[],events:[],meds:'keine'},                     // meds kein Array
  {pets:[],events:[['kein-objekt']],meds:[]},           // Eintrag ist ein Array
  {pets:[],events:['text'],meds:[]},                    // Eintrag ist ein String
  {pets:[null],events:[],meds:[]},                      // Eintrag ist null
  'kein-objekt',42,null])
  assert.throws(()=>validatePetHealthSnapshot(bad),/Ungültiger Haustier-Datenstand/);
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

test('pet health controller starts empty, replaces data and hands out defensive copies',async()=>{
 const repo=memoryRepository();
 const controller=createPetHealthCloudController(repo);
 assert.equal(controller.ready,false);
 assert.throws(()=>controller.snapshot(),/noch nicht geladen/);
 await controller.load();
 assert.equal(controller.ready,true);
 assert.deepEqual(controller.snapshot(),{pets:[],events:[],meds:[]});
 const next={pets:[{id:1,name:'Milo'}],events:[],meds:[{id:2,name:'Wurmkuren',stock:'1 Stück'}]};
 const saved=await controller.replace(next);
 assert.equal(controller.revision,1);
 assert.deepEqual(saved,next);
 saved.pets[0].name='Manipuliert';
 assert.equal(controller.snapshot().pets[0].name,'Milo');
});

test('pet health controller validates before writing and fails closed after a save error',async()=>{
 const repo=memoryRepository({pets:[],events:[],meds:[]});
 const controller=createPetHealthCloudController(repo);
 await controller.load();
 await assert.rejects(controller.replace({pets:[],events:[]}),/Ungültiger Haustier-Datenstand/);
 assert.equal(repo.writes(),0);
 await assert.rejects(
  controller.replace({pets:[],events:[],meds:[]},{expectedRevision:99}),
  /Datenstand hat sich verändert/);
 assert.equal(repo.writes(),0);
 const failing=createPetHealthCloudController({
  read:async()=>({exists:true,data:{pets:[],events:[],meds:[]},revision:3}),
  save:async()=>{throw Error('Netzwerkfehler');}});
 await failing.load();
 await assert.rejects(failing.replace({pets:[],events:[],meds:[]}),/Netzwerkfehler/);
 assert.equal(failing.ready,false);
 assert.throws(()=>failing.snapshot(),/noch nicht geladen/);
});

test('pet health controller rejects inconsistent cloud read answers',async()=>{
 const controller=createPetHealthCloudController({
  read:async()=>({exists:true,data:null,revision:2}),
  save:async()=>{throw Error('unexpected');}});
 await assert.rejects(controller.load(),/inkonsistent/);
 assert.equal(controller.ready,false);
 const invalid=createPetHealthCloudController({
  read:async()=>({exists:true,data:{pets:[]},revision:1}),
  save:async()=>{throw Error('unexpected');}});
 await assert.rejects(invalid.load(),/Ungültiger Haustier-Datenstand/);
});

test('pet health ICS export builds the all-day file used by the entry download',()=>{
 const ics=buildAllDayCalendar({
  title:'Tollwut-Impfung (Milo)',date:'2026-12-05',
  description:'Haustier-Termin',uid:'pet-health-42@toolya.app',
  now:new Date('2026-11-22T10:00:00Z')});
 assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
 assert.ok(ics.includes('UID:pet-health-42@toolya.app\r\n'));
 assert.ok(ics.includes('DTSTART;VALUE=DATE:20261205\r\n'));
 assert.ok(ics.includes('SUMMARY:Tollwut-Impfung (Milo)\r\n'));
 assert.ok(ics.includes('DTSTAMP:20261122T100000Z\r\n'));
 assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
 // Fehlerfall: April hat nur 30 Tage – kein Kalender statt falscher Datei.
 assert.equal(buildAllDayCalendar({title:'X',date:'2026-04-31',description:'',uid:'pet-health-1@toolya.app'}),null);
});
