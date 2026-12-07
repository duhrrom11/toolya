import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';
import {applyWishLocale} from '../../shared/toolya/i18n/wishes-dom.mjs';

const source=readFileSync(new URL('../../tools/wishes/gift-planner.mjs',import.meta.url),'utf8');
function slice(start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i);
 assert.ok(i>=0&&j>i,start);return source.slice(i,j);
}
function fixture({lang='de',accept=true,reserved=true}={}){
 const fields=new Map(),calls=[],dialogs=[],handlers={};
 const $=id=>{if(!fields.has(id))fields.set(id,{textContent:''});return fields.get(id)};
 const g={id:'gift-1',status:'idea',title:'Löschen',notes:'Speichern'};
 let resolve,reject,renders=0,productRenders=0;
 const pending=new Promise((a,b)=>{resolve=a;reject=b});
 const chain={eq(key,value){calls.push([key,value]);return key==='user_id'?pending:this}};
 const control=key=>({disabled:false,value:'gifted',addEventListener(type,fn){handlers[key]=fn},setAttribute(){},style:{}});
 const remove=control('remove'),progress=control('progress'),edit=control('edit');
 const context={$,g,user:{id:'fixture'},gifts:[g],editing:null,remove,progress,edit,coordination:new Map(reserved?[[g.id,'reserved_by_you']]:[]),
 document:{createElement:()=>progress},ui:(de,en)=>lang==='en'?en:de,option(){},statuses:{idea:'Idee',gifted:'Verschenkt'},
 db:{from(table){calls.push(['table',table]);return {delete(){calls.push(['delete']);return chain}}},rpc(name,payload){calls.push(['rpc',name,payload]);return pending}},
 confirm(message){dialogs.push(wishesText(message,lang));return accept},
 reset(){},render(){if(runInNewContext('pendingGiftActions.size',context)){runInNewContext('deferredGiftRender=true',context);return}renders++},
 showProductSource(){productRenders++}};
 runInNewContext(slice('const pendingGiftActions=','const feedback='),context);
 runInNewContext(slice("remove.addEventListener('click'","controls.prepend(progress)").replace("const progress=document.createElement('select');",""),context);
 return {context,g,remove,progress,edit,calls,dialogs,handlers,resolve,reject,$,renders:()=>renders,productRenders:()=>productRenders};
}

test('rejected gift deletion releases all controls and keeps the original gift',async()=>{
 const f=fixture();const p=f.handlers.remove();await f.handlers.remove();
 assert.equal(f.calls.filter(x=>x[0]==='delete').length,1);
 f.reject(Error('synthetic offline'));await p;
 assert.equal(f.$('status').textContent,'Löschen fehlgeschlagen.');
 assert.equal(f.context.gifts.length,1);
 for(const el of [f.remove,f.progress,f.edit])assert.equal(el.disabled,false);
 assert.equal(runInNewContext('pendingGiftActions.size',f.context),0);
});
test('failed progress request restores previous state without releasing reservation',async()=>{
 const f=fixture();f.progress.value='gifted';const p=f.handlers.progress();
 f.reject(Error('synthetic offline'));await p;
 assert.equal(f.g.status,'idea');assert.equal(f.progress.value,'idea');
 assert.equal(f.context.coordination.get(f.g.id),'reserved_by_you');
 assert.equal(f.$('status').textContent,'Statuswechsel fehlgeschlagen.');
 for(const el of [f.remove,f.progress,f.edit])assert.equal(el.disabled,false);
});
test('language rerender during pending progress does not duplicate actions',async()=>{
 const f=fixture();f.progress.value='gifted';const p=f.handlers.progress();
 f.context.render();await f.handlers.progress();await f.handlers.remove();
 assert.equal(f.renders(),0);assert.equal(f.calls.filter(x=>x[0]==='rpc').length,1);
 f.resolve({error:null});await p;
 assert.equal(f.renders(),1);assert.equal(f.productRenders(),1);assert.equal(f.g.status,'gifted');
 assert.match(source,/function render\(\)\{\s*if\(pendingGiftActions.size\)\{deferredGiftRender=true;return\}/);
});
test('personal title and notes survive reversible DOM translation',()=>{
 const {document}=parseHTML('<html><body><article><h3 data-user-content>Löschen</h3><p data-user-content>Speichern</p><button>Bearbeiten</button></article></body></html>');
 for(const lang of ['en','de','en']){
  applyWishLocale(document,lang);
  assert.equal(document.querySelector('h3').textContent,'Löschen');
  assert.equal(document.querySelector('p').textContent,'Speichern');
  assert.equal(document.querySelector('button').textContent,wishesText('Bearbeiten',lang));
 }
 assert.match(source,/h.setAttribute\('data-user-content',''\);h.textContent=g.title/);
 assert.match(source,/notes.setAttribute\('data-user-content',''\);notes.textContent=g.notes/);
});
test('reservation confirmation keeps yes/no semantics in both languages',async()=>{
 for(const lang of ['de','en'])for(const accept of [true,false]){
  const f=fixture({lang,accept});f.progress.value='gifted';const p=f.handlers.progress();
  const rpc=f.calls.find(x=>x[0]==='rpc');
  assert.equal(rpc[1],'wishlist_update_gift_progress');
  assert.equal(rpc[2].p_status,'gifted');assert.equal(rpc[2].p_release_reservation,accept);
  assert.equal(f.dialogs.length,1);
  if(lang==='en')assert.notEqual(f.dialogs[0],wishesText(f.dialogs[0],'de'));
  f.resolve({error:null});await p;assert.equal(f.g.status,'gifted');
  assert.equal(f.context.coordination.get(f.g.id),accept?'not_reserved_by_you':'reserved_by_you');
 }
});
