import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';

const tasks=readFileSync(new URL('../../tools/wishes/gift-tasks.mjs',import.meta.url),'utf8');
const planner=readFileSync(new URL('../../tools/wishes/gift-planner.mjs',import.meta.url),'utf8');

function handler(start,end,source=tasks){
 const i=source.indexOf(start),j=source.indexOf(end,i);
 assert.ok(i>=0&&j>i);
 return source.slice(i,j);
}
function fixture(){
 const fields=new Map();
 const $=id=>{if(!fields.has(id))fields.set(id,{value:'',disabled:false,textContent:'',addEventListener(type,fn){this[type]=fn}});return fields.get(id)};
 for(const [id,value] of Object.entries({title:'Löschen',occasion:'o1',gift:'g1',due:'2026-12-24',reminder:'3',priority:'1',taskStatus:'open',notes:'Speichern'}))$(id).value=value;
 let resolve,reject,calls=0,payload;
 const pending=new Promise((a,b)=>{resolve=a;reject=b});
 const chain={select(){return this},single(){return pending}};
 const context={$,user:{id:'fixture'},gifts:[{id:'g1',occasion_id:'o1'}],tasks:[],editing:null,pendingWrites:0,db:{from(){return {insert(p){calls++;payload=p;return chain}}}},reset(){},render(){},settleWrite(){context.pendingWrites--},Date};
 runInNewContext(handler("$('form').addEventListener('submit'","async function main()"),context);
 return {$,context,submit:()=> $('form').submit({preventDefault(){}}),resolve,reject,calls:()=>calls,payload:()=>payload};
}

test('gift task pending save does not duplicate writes during locale changes',async()=>{
 const f=fixture(),first=f.submit();f.context.__toolyaWishesLocale='en';
 await f.submit();assert.equal(f.calls(),1);
 f.resolve({data:{id:'t1'},error:null});await first;
 assert.equal(f.context.pendingWrites,0);assert.equal(f.$('save').disabled,false);
});
test('gift task deletion confirmation follows active language',()=>{
 const de='Aufgabe wirklich löschen?',en=wishesText(de,'en');
 assert.notEqual(en,de);assert.equal(wishesText(en,'de'),de);
 assert.ok(tasks.includes("confirm(ui('Aufgabe wirklich löschen?'))"));
});
test('annual archive and rollover keep numerical years in both locales',()=>{
 for(const lang of ['de','en']){
  const ui=s=>wishesText(s,lang);
  const text=2+ui(' ausgewählte Aufgaben aus ')+2025+ui(' nach ')+2026+ui(' übernehmen? Bestehende Aufgaben bleiben unverändert.');
  assert.match(text,/2025.*2026/);
  if(lang==='en')assert.notEqual(text,'2 ausgewählte Aufgaben aus 2025 nach 2026 übernehmen? Bestehende Aufgaben bleiben unverändert.');
 }
 assert.ok(tasks.includes('p_year:year,p_archive:archive'));
 assert.ok(tasks.includes('p_from_year:year-1,p_to_year:year,p_task_ids:ids'));
});
test('gift task title remains user data in both locale states',async()=>{
 const f=fixture();f.context.__toolyaWishesLocale='en';const p=f.submit();
 assert.equal(f.payload().title,'Löschen');f.resolve({data:{id:'t1'}});await p;
 assert.ok(planner.includes("h.setAttribute('data-user-content','');h.textContent=g.title"));
});
test('gift task notes remain unchanged in submitted payload',async()=>{
 const f=fixture();f.context.__toolyaWishesLocale='en';const p=f.submit();
 assert.equal(f.payload().notes,'Speichern');f.resolve({data:{id:'t1'}});await p;
 assert.ok(planner.includes('notes.textContent=g.notes'));
});
test('locale refresh retains rollover selection and defers rerender during writes',()=>{
 const a={value:'a',checked:false},b={value:'b',checked:true};
 let items=[a,b],renders=0;
 const fields={occasion:{value:'o'},gift:{value:'g'},rolloverSelection:{querySelectorAll:()=>items}};
 const context={loaded:true,pendingWrites:1,localePending:false,$:id=>fields[id],document:{querySelectorAll:()=>[]},paintDueHint(){},paintTemplateHint(){},choices(){},refreshGifts(){},render(){renders++},renderRolloverSelection(){items=[{value:'a',checked:true},{value:'b',checked:true}]}};
 runInNewContext(handler('function refreshLocale()','function choices()'),context);
 runInNewContext('refreshLocale()',context);assert.equal(renders,0);assert.equal(context.localePending,true);
 runInNewContext('settleWrite()',context);assert.equal(renders,1);assert.deepEqual(items.map(x=>x.checked),[false,true]);
});
test('rejected gift task save restores controls and never claims success',async()=>{
 const f=fixture(),p=f.submit();f.reject(Error('synthetic failure'));await p;
 assert.equal(f.$('save').disabled,false);assert.equal(f.context.pendingWrites,0);
 assert.equal(f.$('status').textContent,'Aufgabe konnte nicht gespeichert werden.');
 assert.notEqual(wishesText(f.$('status').textContent,'en'),f.$('status').textContent);
 assert.equal(f.context.tasks.length,0);
});
