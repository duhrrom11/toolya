import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/baking/backstudio-pro.js',import.meta.url),'utf8');

test('baking note searches retain both date formats on repeated language switches',()=>{
 const start=source.indexOf('function displayMemoryDate(');
 const end=source.indexOf('function init(){',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<html><body><input id="bsp-memory-search"><input type="checkbox" id="bsp-favorites"><div id="bsp-memory-list"></div></body></html>');
 const data={logs:[
  {date:'09.12.2026',name:'Private <Torte>',note:'Omas Rezept',favorite:true,minutes:45,shape:'round'},
  {iso:'2026-12-09T12:00:00Z',name:'Zweite Notiz',note:'Geheimer Teig',favorite:false},
  {date:'31.02.2026',name:'Alte Notiz',note:'Originaldatum'},
  {date:'Privates Datum',name:'Vierte Notiz',note:'Originaltext'}
 ]};
 const before=JSON.stringify(data);
 const window={__toolyaUILocale:'de'};
 const proEn=()=>window.__toolyaUILocale==='en';
 const ctx={document,window,proEn,proUi:(de,en)=>proEn()?en:de,
  $:id=>document.getElementById(id),read:()=>data,
  write:()=>assert.fail('locale/search rendering must not write'),
  txt:(tag,text,parent)=>{const x=document.createElement(tag);if(text!==null)x.textContent=String(text);parent.append(x);return x},
  action:(parent,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);parent.append(b);return b}
 };
 const {renderMemory,displayMemoryDate}=runInNewContext(source.slice(start,end)+'\n({renderMemory,displayMemoryDate})',ctx);
 const search=document.getElementById('bsp-memory-search'),favorites=document.getElementById('bsp-favorites'),host=document.getElementById('bsp-memory-list');
 const titles=()=>[...host.querySelectorAll('strong')].map(n=>n.textContent);
 const localDate=new Date(data.logs[1].iso);
 // Use the browser's local date for ISO fixtures; no timezone assumption.
 const deDate=localDate.toLocaleDateString('de-DE'),enDate=localDate.toLocaleDateString('en-GB');
 for(const query of ['09/12/2026','09.12.2026',enDate,deDate,'Omas Rezept','31.02.2026','Privates Datum','unmatched']){
  search.value=query;
  const counts=[];
  for(const locale of ['de','en','de']){
   window.__toolyaUILocale=locale;renderMemory();
   counts.push(titles().length);
   assert.equal(search.value,query);
   assert.equal(JSON.stringify(data),before);
   assert.equal(host.querySelector('torte'),null);
   if(query==='Omas Rezept')assert.deepEqual(titles(),['★ Private <Torte> · '+(locale==='en'?'09/12/2026':'09.12.2026')]);
   if(query==='31.02.2026')assert.deepEqual(titles(),['Alte Notiz · 31.02.2026']);
   if(query==='Privates Datum')assert.deepEqual(titles(),['Vierte Notiz · Privates Datum']);
   if(query==='unmatched')assert.equal(host.textContent,locale==='en'?'No notes found.':'Keine Notizen gefunden.');
  }
  assert.equal(counts[0],counts[1]);assert.equal(counts[1],counts[2]);
  assert.equal(counts[0]>0,query!=='unmatched');
 }
 search.value='09/12/2026';favorites.checked=true;
 for(const locale of ['de','en','de']){
  window.__toolyaUILocale=locale;renderMemory();
  assert.equal(titles().length,1);assert.match(titles()[0],/Private <Torte>/);
  assert.equal(favorites.checked,true);assert.equal(search.value,'09/12/2026');
 }
 assert.equal(displayMemoryDate(data.logs[2],true),'31.02.2026');
 assert.equal(JSON.stringify(data),before);
});


test('memory locale and legacy observer refreshes preserve controls only for unchanged records and indices',()=>{
 const start=source.indexOf('function displayMemoryDate(');
 const end=source.indexOf('function init(){',start);
 assert.ok(start>=0&&end>start);
 const {document,Event}=parseHTML('<html><body><input id="bsp-memory-search"><input type="checkbox" id="bsp-favorites"><div id="bsp-memory-list"></div></body></html>');
 const first={date:'09.12.2026',name:'Private <Torte>',note:'Omas Rezept',favorite:true,shape:'round',rating:4};
 const second={date:'09.12.2026',name:'Zweite Notiz',note:'Geheimer Teig',favorite:false};
 const data={logs:[first,second]},before=JSON.stringify(data);
 let writes=0,confirmations=0;
 const window={__toolyaUILocale:'de'},proEn=()=>window.__toolyaUILocale==='en';
 const ctx={document,window,proEn,proUi:(de,en)=>proEn()?en:de,
  $:id=>document.getElementById(id),read:()=>data,write:()=>{writes++;return true},
  confirm:message=>{confirmations++;assert.equal(message,'Delete this note?');return true},
  txt:(tag,text,parent)=>{const x=document.createElement(tag);if(text!==null)x.textContent=String(text);parent.append(x);return x},
  action:(parent,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);parent.append(b);return b}
 };
 const {renderMemory}=runInNewContext(source.slice(start,end)+'\n({renderMemory})',ctx);
 const host=document.getElementById('bsp-memory-list'),search=document.getElementById('bsp-memory-search');
 search.value='09/12/2026';renderMemory();
 const rows=[...host.children],buttons=rows.map(row=>[...row.querySelectorAll('button')]);
 for(const locale of ['en','de','en']){
  window.__toolyaUILocale=locale;
  // Simulate both the locale listener and the asynchronous legacy observer.
  renderMemory({preserveControls:true});renderMemory({preserveControls:true});
  for(let i=0;i<rows.length;i++){
   assert.equal(host.children[i],rows[i]);
   assert.equal(rows[i].querySelectorAll('button')[0],buttons[i][0]);
   assert.equal(rows[i].querySelectorAll('button')[1],buttons[i][1]);
   assert.equal(buttons[i][1].textContent,locale==='en'?'Delete':'Löschen');
  }
  assert.equal(buttons[1][0].textContent,locale==='en'?'★ Favorite':'★ Favorit');
  assert.match(rows[1].querySelector('strong').textContent,/Private <Torte>/);
  assert.match(rows[1].querySelector('span').textContent,/Omas Rezept/);
  assert.ok(rows[1].textContent.includes(locale==='en'?'Pan: Round':'Form: Rund'));
  assert.equal(search.value,'09/12/2026');
  assert.equal(JSON.stringify(data),before);assert.equal(writes,0);
 }
 // Reorder records externally: stale action indices must never be reused.
 data.logs.reverse();renderMemory({preserveControls:true});
 assert.notEqual(host.firstChild,rows[0]);
 assert.match(host.firstChild.querySelector('strong').textContent,/Private <Torte>/);
 host.firstChild.querySelector('button').dispatchEvent(new Event('click'));
 assert.equal(first.favorite,false);assert.equal(second.favorite,false);assert.equal(writes,1);
 host.firstChild.querySelectorAll('button')[1].dispatchEvent(new Event('click'));
 assert.equal(confirmations,1);assert.equal(writes,2);
 assert.equal(data.logs.length,1);assert.equal(data.logs[0],second);
 search.value='unmatched';renderMemory();
 const empty=host.firstChild;window.__toolyaUILocale='de';renderMemory({preserveControls:true});
 assert.equal(host.firstChild,empty);assert.equal(empty.textContent,'Keine Notizen gefunden.');
 assert.equal(writes,2);
 assert.match(source,/queueMicrotask\(\(\)=>renderMemory\(\{preserveControls:true\}\)\)/);
 assert.match(source,/updateCake\(\);renderMemory\(\{preserveControls:true\}\);redraw3D\(\)/);
});
