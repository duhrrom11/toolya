import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/baking/backstudio.js',import.meta.url),'utf8');

test('Backstudio pantry locale refresh keeps input nodes, draft amounts and original ingredient data',()=>{
 const start=source.indexOf('const pantryLocaleLabels=new WeakMap();');
 const end=source.indexOf('function update(){',start);
 assert.ok(start>=0&&end>start);
 const {document,Event}=parseHTML('<html><body><div id="bs-pantry"></div></body></html>');
 const ingredients=[{qty:1000.5,unit:'g',name:'Omas <Mehl>'},{qty:2,unit:'TL',name:'Private Vanille'}];
 const data={pantry:{'g|omas <mehl>':400.25,'tl|private vanille':1}};
 const before=JSON.stringify(data),originalIngredients=JSON.stringify(ingredients);
 let saves=0,updates=0;
 const window={__toolyaUILocale:'de'};window.toolyaNumberInput=numberInputFor({window});
 const ctx={
  window,document,data,parsed:()=>ingredients,factor:()=>1,
  el:id=>document.getElementById(id),
  fmt:n=>Number(n).toLocaleString(window.__toolyaUILocale==='en'?'en-GB':'de-DE',{maximumFractionDigits:1}),
  ui:(de,en)=>window.__toolyaUILocale==='en'?en:de,
  pantryKey:i=>(i.unit+'|'+i.name).trim().toLocaleLowerCase('de-DE'),
  make:(tag,where,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;where.append(n);return n},
  save:()=>saves++,update:()=>updates++
 };
 const {renderPantry,refreshPantryLocale}=runInNewContext(source.slice(start,end)+'\n({renderPantry,refreshPantryLocale})',ctx);
 renderPantry();
 const root=document.getElementById('bs-pantry');
 const inputs=[...root.querySelectorAll('input')],labels=inputs.map(i=>i.parentElement);
 const keys=inputs.map(i=>i.dataset.pantryKey);
 assert.equal(inputs[0].value,'400,25');
 assert.equal(labels[0].textContent,'Omas <Mehl> (1.000,5 g für deine Form benötigt)');
 // An uncommitted draft must not be overwritten from the stored snapshot.
 inputs[0].value='410.75';
 for(const [locale,expected,placeholder] of [
  ['en','Omas <Mehl> (1,000.5 g needed for your pan)','In my pantry (g)'],
  ['de','Omas <Mehl> (1.000,5 g für deine Form benötigt)','Mein Vorrat (g)'],
  ['en','Omas <Mehl> (1,000.5 g needed for your pan)','In my pantry (g)']
 ]){
  window.__toolyaUILocale=locale;refreshPantryLocale();
  const current=[...root.querySelectorAll('input')];
  for(let n=0;n<inputs.length;n++){
   assert.equal(current[n],inputs[n],'input identity (and therefore native focus) is retained');
   assert.equal(current[n].parentElement,labels[n]);
   assert.equal(current[n].dataset.pantryKey,keys[n]);
  }
  assert.equal(labels[0].textContent,expected);
  assert.equal(inputs[0].placeholder,placeholder);
  assert.equal(inputs[0].value,'410.75');
  assert.equal(inputs[1].value,'1');
  assert.equal(root.querySelector('mehl'),null);
  assert.equal(JSON.stringify(data),before);
  assert.equal(JSON.stringify(ingredients),originalIngredients);
  assert.equal(saves,0);assert.equal(updates,0);
 }
 inputs[0].dispatchEvent(new Event('input'));
 assert.equal(data.pantry[keys[0]],410.75);
 assert.equal(saves,1);assert.equal(updates,1);
 renderPantry();
 assert.notEqual(root.querySelector('input'),inputs[0],'ordinary recipe changes still rebuild fields');
 assert.equal(root.querySelector('input').value,'410.75');
 const listener=source.slice(source.indexOf("document.addEventListener('toolya:locale-change'"));
 assert.match(listener,/refreshPantryLocale\(\)/);
 assert.doesNotMatch(listener,/renderPantry\(\)/);
});
