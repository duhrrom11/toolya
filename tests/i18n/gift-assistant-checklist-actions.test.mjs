import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';

const source=readFileSync(new URL('../../tools/wishes/gift-assistant.mjs',import.meta.url),'utf8');
function slice(start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i);
 assert.ok(i>=0&&j>i,start);return source.slice(i,j);
}
function fixture(lang='de',accept=true){
 const o={id:'occasion-fixture',title:'Speichern',next:Date.UTC(2027,0,1)};
 const check={checked:true},select={value:'shipping'},feedback={textContent:''},dialogs=[],calls=[];
 let resolve,reject,renders=0,handler;
 const pending=new Promise((a,b)=>{resolve=a;reject=b});
 const button={disabled:false,addEventListener(type,fn){handler=fn}};
 const ctx={o,check,select,feedback,button,taskBusy:false,checklistBusy:0,taskUserId:'fixture',localePending:false,
 ui:text=>wishesText(text,lang),window:{confirm(message){dialogs.push(message);return accept}},
 db:{rpc(name,payload){calls.push({name,payload});return pending}},
 refreshTaskDisplay(){renders++;feedback.textContent=runInNewContext('checklistFeedbackText(checklistFeedback.get(String(o.id)))',ctx)}};
 runInNewContext(slice('const checklistFeedback=new Map();','function showAssistantStatus'),ctx);
 runInNewContext(slice(" button.addEventListener('click',async()=>{if(checklistBusy","\n }"),ctx);
 return {ctx,check,select,feedback,button,calls,dialogs,resolve,reject,click:()=>handler(),renders:()=>renders,setLang:l=>{lang=l}};
}
test('assistant checklist confirmation cancellation and unchecked gate in both languages',async()=>{
 for(const lang of ['de','en']){
  const f=fixture(lang,false);f.check.checked=false;await f.click();
  assert.equal(f.dialogs.length,0);assert.equal(f.calls.length,0);
  assert.equal(f.feedback.textContent,wishesText('Bitte zuerst die Übernahme ausdrücklich bestätigen.',lang));
  f.check.checked=true;await f.click();assert.equal(f.calls.length,0);
  assert.equal(f.dialogs[0],wishesText('Checkliste für „',lang)+'Speichern'+wishesText('“ im Jahr ',lang)+2027+wishesText(' jetzt erstellen?',lang));
 }
});
test('assistant checklist excludes repeated actions and preserves selected payload',async()=>{
 const f=fixture(),p=f.click();await f.click();
 assert.equal(f.calls.length,1);assert.equal(f.dialogs.length,1);
 assert.equal(f.calls[0].name,'wishlist_create_occasion_checklist_year');
 assert.deepEqual(JSON.parse(JSON.stringify(f.calls[0].payload)),{p_occasion_id:'occasion-fixture',p_template:'shipping',p_year:2027});
 f.resolve({data:2,error:null});await p;
 assert.equal(f.button.disabled,false);assert.equal(f.ctx.checklistBusy,0);assert.equal(f.check.checked,false);
});
test('assistant checklist feedback survives deferred locale repaint',async()=>{
 const f=fixture(),p=f.click();f.ctx.localePending=true;f.setLang('en');f.resolve({data:2,error:null});await p;
 assert.equal(f.renders(),1);assert.equal(f.ctx.localePending,false);
 assert.equal(f.feedback.textContent,wishesText('Übernahme abgeschlossen: ','en')+2+wishesText(' neue Aufgaben erstellt. Vorhandene Aufgaben wurden nicht verändert.','en'));
 f.setLang('de');f.ctx.refreshTaskDisplay();
 assert.equal(f.feedback.textContent,'Übernahme abgeschlossen: 2 neue Aufgaben erstellt. Vorhandene Aufgaben wurden nicht verändert.');
});
test('assistant checklist rejected request unlocks without false success',async()=>{
 const f=fixture('en'),p=f.click();f.reject(Error('synthetic offline'));await p;
 assert.equal(f.ctx.checklistBusy,0);assert.equal(f.button.disabled,false);assert.equal(f.check.checked,true);
 assert.equal(f.feedback.textContent,wishesText('Übernahme fehlgeschlagen. Bitte Anmeldung und Anlass prüfen.','en'));
});
test('assistant checklist blocks signed-out and concurrent task actions',async()=>{
 const f=fixture();f.ctx.taskBusy=true;await f.click();f.ctx.taskBusy=false;f.ctx.taskUserId=null;await f.click();
 assert.equal(f.calls.length,0);assert.equal(f.dialogs.length,0);
 assert.match(source,/if\(taskBusy\|\|checklistBusy\|\|!taskUserId\)return/);
});
test('assistant occasion heading is explicitly marked as private user content',()=>{
 assert.ok(source.includes("card.querySelector('h3').setAttribute('data-user-content','')"));
});
