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
