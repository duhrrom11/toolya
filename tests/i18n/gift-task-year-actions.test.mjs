import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';

const source=readFileSync(new URL('../../tools/wishes/gift-tasks.mjs',import.meta.url),'utf8');
function slice(start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i);
 assert.ok(i>=0&&j>i,start);return source.slice(i,j);
}
function fixture(lang,accept=true){
 const fields=new Map(),calls=[],dialogs=[];
 const $=id=>{if(!fields.has(id))fields.set(id,{value:'',disabled:false,textContent:'',addEventListener(type,fn){this[type]=fn}});return fields.get(id)};
 $('checklistOccasion').value='occasion-fixture';$('checklistYear').value='2026';
 $('rolloverSelection').querySelectorAll=()=>[{value:'task-fixture'}];
 const button=$('package');button.dataset={checklist:'standard'};
 let resolve,reject,refreshes=0;
 const pending=new Promise((a,b)=>{resolve=a;reject=b});
 const ctx={$,user:{id:'fixture'},pendingWrites:0,document:{querySelectorAll:()=>[button]},
 ui:text=>wishesText(text,lang),confirm:message=>{dialogs.push(wishesText(message,lang));return accept},
 db:{rpc(name,payload){calls.push({name,payload});return pending}},
 refreshTasks:async()=>{refreshes++},settleWrite(){ctx.pendingWrites--}};
 runInNewContext(slice('let yearActionPending=false;','async function refreshTasks()'),ctx);
 runInNewContext(slice('for(const [id,archive]','function renderYearBalance()'),ctx);
 runInNewContext(slice("$('rolloverCreate').addEventListener('click'","main().catch"),ctx);
 return {$,ctx,calls,dialogs,resolve,reject,refreshes:()=>refreshes};
}
const actions=[
 ['archiveYear','wishlist_archive_occasion_checklist_year',{p_occasion_id:'occasion-fixture',p_year:2026,p_archive:true}],
 ['restoreYear','wishlist_archive_occasion_checklist_year',{p_occasion_id:'occasion-fixture',p_year:2026,p_archive:false}],
 ['package','wishlist_create_occasion_checklist_year',{p_occasion_id:'occasion-fixture',p_template:'standard',p_year:2026}],
 ['rolloverCreate','wishlist_rollover_gift_tasks',{p_occasion_id:'occasion-fixture',p_from_year:2025,p_to_year:2026,p_task_ids:['task-fixture']}]
];
for(const [id,name,payload] of actions){
 test(id+': DE/EN confirmation, cancellation, shared lock and exact RPC arguments',async()=>{
  for(const lang of ['de','en']){
   const cancelled=fixture(lang,false);
   await cancelled.$(id).click();assert.equal(cancelled.calls.length,0);
   assert.equal(cancelled.ctx.pendingWrites,0);
   assert.equal(cancelled.$(id).disabled,false);
   const f=fixture(lang),p=f.$(id).click();
   assert.equal(f.calls.length,1);assert.equal(f.calls[0].name,name);
   assert.deepEqual(JSON.parse(JSON.stringify(f.calls[0].payload)),payload);
   assert.equal(f.ctx.pendingWrites,1);assert.equal(f.$(id).disabled,true);
   for(const [other] of actions)await f.$(other).click();
   assert.equal(f.calls.length,1);assert.equal(f.dialogs.length,1);
   const expected={
    archiveYear:['Alle Checklistenaufgaben dieses Jahres archivieren? Die Aufgaben bleiben gespeichert.','Archive all checklist tasks for this year? The tasks will remain saved.'],
    restoreYear:['Archivierung dieses Jahres aufheben? Die Aufgaben bleiben gespeichert.',"Restore this year's archive? The tasks will remain saved."],
    package:['Aufgabenpaket für den gewählten Anlass erstellen? Vorhandene Aufgaben desselben Pakets bleiben erhalten.',wishesText('Aufgabenpaket für den gewählten Anlass erstellen? Vorhandene Aufgaben desselben Pakets bleiben erhalten.','en')],
    rolloverCreate:['1 ausgewählte Aufgaben aus 2025 nach 2026 übernehmen? Bestehende Aufgaben bleiben unverändert.','1 selected tasks from 2025 into 2026? Existing tasks will not be changed.']
   };
   assert.equal(f.dialogs[0],expected[id][lang==='en'?1:0]);
   assert.equal(cancelled.dialogs[0],f.dialogs[0]);
   assert.notEqual(expected[id][0],expected[id][1]);
   f.resolve({data:2,error:null});await p;
   assert.equal(f.refreshes(),1);assert.equal(f.ctx.pendingWrites,0);
   assert.equal(f.$(id).disabled,false);
   assert.equal(runInNewContext('yearActionPending',f.ctx),false);
  }
 });
 test(id+': rejected request releases lock without reporting success',async()=>{
  for(const lang of ['de','en']){
   const f=fixture(lang),p=f.$(id).click();f.reject(Error('synthetic offline'));await p;
   assert.equal(f.refreshes(),0);assert.equal(f.ctx.pendingWrites,0);
   assert.equal(f.$(id).disabled,false);
   assert.equal(runInNewContext('yearActionPending',f.ctx),false);
   const message=f.$(id==='rolloverCreate'?'rolloverStatus':'checklistStatus').textContent;
   assert.match(message,/konnte nicht|fehlgeschlagen/);
   assert.notEqual(wishesText(message,'en'),message);
  }
 });
}
test('signed-out annual actions never call the database or open a confirmation',async()=>{
 const f=fixture('en');f.ctx.user=null;
 for(const [id] of actions)await f.$(id).click();
 assert.equal(f.calls.length,0);assert.equal(f.dialogs.length,0);
});
