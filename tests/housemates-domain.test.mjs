import test from 'node:test';
import assert from 'node:assert/strict';
import {connectorKinds,projectWgSnapshot,projectWgCalendar,createWgConnect} from '../shared/toolya/connect-wg-lists.mjs';

// Domain tests for WG (A-14): the WG domain rules that live on main in
// shared/toolya/connect-wg-lists.mjs — snapshot projection of the WG
// shopping list and cleaning plan, the calendar projection of WG events
// and contract notice dates, and the Connect load/setDone semantics
// (owner binding, optimistic revision, conflict handling).
// The page logic in tools/housemates/index.html is DOM-bound and delegates
// these rules to the shared module tested here; the in-page finance/debt
// settlement has no importable module on main and is out of scope.
// All data is synthetic.

const WG='77777777-7777-4777-8777-777777777777';
const stamp='2026-11-20T18:00:00.000Z';
const url='/tools/housemates/?id=secure_'+WG;
const row=(payload)=>({id:WG,owner_id:'user-a',payload,updated_at:stamp});

test('wg connector kinds are shopping and task',()=>{
 assert.deepEqual(connectorKinds,{shopping:'shopping',task:'task'});
});

test('wg snapshot projects shopping items with composed ids, trimmed text and done flags',()=>{
 const projected=projectWgSnapshot(row({shopping:[
  {id:4,title:'  Hafermilch  '},
  {id:'k-2',title:'Reis',done:true},
  {id:0,title:'Salz'}]}));
 assert.equal(projected.id,WG);
 assert.equal(projected.updated_at,stamp);
 assert.deepEqual(projected.shopping,[
  {source:'wg',kind:'shopping',groupId:WG,itemId:'4',id:'wg:'+WG+':shopping:4',text:'Hafermilch',done:false,origin:'WG-Organisator',url},
  {source:'wg',kind:'shopping',groupId:WG,itemId:'k-2',id:'wg:'+WG+':shopping:k-2',text:'Reis',done:true,origin:'WG-Organisator',url},
  {source:'wg',kind:'shopping',groupId:WG,itemId:'0',id:'wg:'+WG+':shopping:0',text:'Salz',done:false,origin:'WG-Organisator',url}]);
 assert.deepEqual(projected.tasks,[]);
});

test('wg snapshot projects cleaning tasks with assignee and cleaning origin',()=>{
 const projected=projectWgSnapshot(row({cleaning:[
  {id:8,task:'Küche reinigen',assignee:' Alex ',done:false},
  {id:9,task:'Bad putzen',done:true}]}));
 assert.deepEqual(projected.tasks,[
  {source:'wg',kind:'task',groupId:WG,itemId:'8',id:'wg:'+WG+':task:8',text:'Küche reinigen',done:false,origin:'WG-Putzplan',assignee:'Alex',url},
  {source:'wg',kind:'task',groupId:WG,itemId:'9',id:'wg:'+WG+':task:9',text:'Bad putzen',done:true,origin:'WG-Putzplan',assignee:'',url}]);
 assert.deepEqual(projected.shopping,[]);
});

test('wg snapshot drops invalid items and caps text at 160 characters',()=>{
 const projected=projectWgSnapshot(row({
  shopping:[
   {id:-1,title:'Negative ID'},
   {id:1.5,title:'Kommazahl-ID'},
   {id:'',title:'Leere ID'},
   {id:'bad id!',title:'Sonderzeichen-ID'},
   {id:'x'.repeat(121),title:'Zu lange ID'},
   {id:3,title:'   '},
   {id:4},
   null,
   'kein-objekt',
   {id:5,title:'X'.repeat(200)}],
  cleaning:[{id:6,task:''},{id:7,task:'Ok'}]}));
 assert.equal(projected.shopping.length,1);
 assert.equal(projected.shopping[0].itemId,'5');
 assert.equal(projected.shopping[0].text.length,160);
 assert.deepEqual(projected.tasks.map(x=>x.itemId),['7']);
});

test('wg snapshot of an empty payload yields empty lists',()=>{
 const projected=projectWgSnapshot(row({}));
 assert.deepEqual(projected.shopping,[]);
 assert.deepEqual(projected.tasks,[]);
 const empty=projectWgSnapshot(row({shopping:[],cleaning:[]}));
 assert.deepEqual(empty.shopping,[]);
 assert.deepEqual(empty.tasks,[]);
});

test('wg snapshot rejects rows without a UUID id or a plain-object payload',()=>{
 assert.equal(projectWgSnapshot(null),null);
 assert.equal(projectWgSnapshot({id:'keine-uuid',payload:{},updated_at:stamp}),null);
 assert.equal(projectWgSnapshot({id:WG,updated_at:stamp}),null);
 assert.equal(projectWgSnapshot({id:WG,payload:[],updated_at:stamp}),null);
 assert.equal(projectWgSnapshot({id:WG,payload:'text',updated_at:stamp}),null);
});

test('wg calendar projects events with valid times and nulls invalid times',()=>{
 const events=projectWgCalendar(row({events:[
  {id:1,title:'WG-Abend',date:'2026-12-24',timeStart:'18:30'},
  {id:2,title:'Putztag',date:'2026-12-27',timeStart:'24:00'},
  {id:3,title:'Frühstück',date:'2026-12-28',timeStart:'9:00'},
  {id:4,title:'Ohne Zeit',date:'2026-12-29'}]}));
 assert.deepEqual(events.map(x=>[x.id,x.due,x.time]),[
  ['wg:'+WG+':event:1','2026-12-24','18:30'],
  ['wg:'+WG+':event:2','2026-12-27',null],
  ['wg:'+WG+':event:3','2026-12-28',null],
  ['wg:'+WG+':event:4','2026-12-29',null]]);
 assert.ok(events.every(x=>x.source==='wg'&&x.kind==='task'&&x.done===false&&x.readonly===true&&x.calendarOnly===true&&x.origin==='WG-Organisator'&&x.url===url));
});

test('wg calendar drops impossible dates and keeps the leap day',()=>{
 const events=projectWgCalendar(row({
  events:[
   {id:1,title:'Falscher Tag',date:'2026-02-30'},
   {id:2,title:'Kein Schaltjahr',date:'2026-02-29'},
   {id:3,title:'Schalttag',date:'2028-02-29'},
   {id:4,title:'Falsches Format',date:'29.02.2028'},
   {id:5,title:'',date:'2026-12-01'}],
  contracts:[
   {id:6,name:'Internet',noticeDate:'2026-02-29'},
   {id:7,name:'Strom',noticeDate:'2028-02-29'}]}));
 assert.deepEqual(events.map(x=>x.itemId),['3','7']);
 assert.deepEqual(events.map(x=>x.due),['2028-02-29','2028-02-29']);
});

test('wg calendar projects contracts with notice date and contract display',()=>{
 const events=projectWgCalendar(row({contracts:[
  {id:11,name:'  Handyvertrag ',noticeDate:'2027-01-15'}]}));
 assert.deepEqual(events,[
  {source:'wg',kind:'task',id:'wg:'+WG+':contract:11',itemId:'11',groupId:WG,text:'Handyvertrag',due:'2027-01-15',done:false,readonly:true,calendarOnly:true,display:{kind:'wg-contract',name:'Handyvertrag'},origin:'WG-Organisator',url}]);
});

test('wg calendar of an invalid row is empty',()=>{
 assert.deepEqual(projectWgCalendar(null),[]);
 assert.deepEqual(projectWgCalendar({id:'keine-uuid',payload:{events:[{id:1,title:'X',date:'2026-12-01'}]}}),[]);
 assert.deepEqual(projectWgCalendar(row({})),[]);
});

test('wg connect factory rejects a missing or incomplete client',()=>{
 assert.throws(()=>createWgConnect(null),{name:'TypeError',message:'Toolya Cloud ist nicht verfügbar.'});
 assert.throws(()=>createWgConnect({}),{name:'TypeError',message:'Toolya Cloud ist nicht verfügbar.'});
 assert.throws(()=>createWgConnect({auth:{getUser:async()=>({})}}),{name:'TypeError',message:'Toolya Cloud ist nicht verfügbar.'});
});

// Minimal in-memory Supabase stand-in: only the wg_spaces query shapes that
// connect-wg-lists.mjs uses. Records every update call.
function fakeClient({user={id:'user-a',is_anonymous:false},rows=[],loadError=null,conflict=false}={}){
 const writes=[];
 const client={
  auth:{async getUser(){return {data:{user},error:null}}},
  from(table){
   assert.equal(table,'wg_spaces');
   return {
    select(){return this},
    order(){return this},
    async limit(){return loadError?{data:null,error:loadError}:{data:rows,error:null}},
    update(values){writes.push(values);return this},
    eq(){return this},
    async maybeSingle(){
     if(conflict)return {data:null,error:null};
     const stored=rows[0];
     if(stored&&writes.length){stored.payload=writes[writes.length-1].payload;stored.updated_at=writes[writes.length-1].updated_at}
     return {data:{id:stored?.id,updated_at:stored?.updated_at},error:null};
    }};
  }};
 return {client,writes};
}
const wgRow=()=>row({
 shopping:[{id:4,title:'Hafermilch',done:false}],
 cleaning:[{id:8,task:'Küche reinigen',assignee:'A',done:false}],
 events:[{id:1,title:'WG-Abend',date:'2026-12-24',timeStart:'18:30'}],
 contracts:[{id:11,name:'Handyvertrag',noticeDate:'2027-01-15'}]});

test('wg connect load projects shopping and cleaning without calendar by default',async()=>{
 const {client}=fakeClient({rows:[wgRow()]});
 const connect=createWgConnect(client);
 const loaded=await connect.load();
 assert.equal(loaded.truncated,false);
 assert.deepEqual(loaded.shopping.map(x=>x.itemId),['4']);
 assert.deepEqual(loaded.tasks.map(x=>x.itemId),['8']);
});

test('wg connect load with calendar adds events and contracts as read-only tasks',async()=>{
 const {client}=fakeClient({rows:[wgRow()]});
 const connect=createWgConnect(client,{calendar:true});
 const loaded=await connect.load();
 assert.deepEqual(loaded.tasks.map(x=>x.itemId),['8','1','11']);
 assert.ok(loaded.tasks.slice(1).every(x=>x.readonly===true&&x.calendarOnly===true));
});

test('wg connect load rejects anonymous users and load errors',async()=>{
 const anon=fakeClient({user:{id:'user-a',is_anonymous:true},rows:[wgRow()]});
 await assert.rejects(createWgConnect(anon.client).load(),{message:'Eine bestätigte Toolya-Anmeldung ist erforderlich.'});
 const broken=fakeClient({rows:[wgRow()],loadError:{message:'boom'}});
 await assert.rejects(createWgConnect(broken.client).load(),{message:'WG-Einkaufslisten konnten nicht geladen werden: boom'});
});

test('wg connect setDone flips a cleaning item, writes once and reloads',async()=>{
 const stored=wgRow();
 const {client,writes}=fakeClient({rows:[stored]});
 const connect=createWgConnect(client);
 const loaded=await connect.load();
 const task=loaded.tasks[0];
 const after=await connect.setDone(task,true);
 assert.equal(writes.length,1);
 assert.equal(writes[0].payload.cleaning[0].done,true);
 assert.ok(writes[0].updated_at>stamp);
 assert.equal(after.tasks[0].done,true);
});

test('wg connect setDone is a no-op without a write when the state already matches',async()=>{
 const {client,writes}=fakeClient({rows:[wgRow()]});
 const connect=createWgConnect(client);
 const loaded=await connect.load();
 const after=await connect.setDone(loaded.shopping[0],false);
 assert.equal(writes.length,0);
 assert.equal(after.shopping[0].done,false);
});

test('wg connect setDone rejects calendar entries, unknown groups and stale items',async()=>{
 const {client,writes}=fakeClient({rows:[wgRow()]});
 const connect=createWgConnect(client,{calendar:true});
 const loaded=await connect.load();
 const calendarItem=loaded.tasks.find(x=>x.calendarOnly);
 await assert.rejects(connect.setDone(calendarItem,true),{message:'Kalendereinträge können nur im Original-Tool geändert werden.'});
 await assert.rejects(connect.setDone({groupId:'99999999-9999-4999-8999-999999999999',kind:'shopping',itemId:'4'},true),{message:'WG-Eintrag nicht mehr verfügbar.'});
 await assert.rejects(connect.setDone({groupId:WG,kind:'shopping',itemId:'404'},true),{message:'Eintrag wurde in der WG geändert.'});
 assert.equal(writes.length,0);
});

test('wg connect setDone surfaces a revision conflict without reloading',async()=>{
 const {client}=fakeClient({rows:[wgRow()],conflict:true});
 const connect=createWgConnect(client);
 const loaded=await connect.load();
 await assert.rejects(connect.setDone(loaded.tasks[0],true),{message:'WG-Konflikt: Die Liste wurde auf einem anderen Gerät bearbeitet. Bitte neu laden.'});
});
