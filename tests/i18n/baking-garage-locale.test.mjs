import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/baking/backstudio.js',import.meta.url),'utf8');

test('Backstudio saved pans localize dimensions without replacing controls or changing stored values',()=>{
 const start=source.indexOf('const garageLocaleRows=new WeakMap();');
 const end=source.indexOf('const pantryLocaleLabels=',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<html><body><div id="bs-garage-items"></div><input id="bs-special"></body></html>');
 const data={pans:[{shape:'round',a:24.125},{shape:'rect',a:30.5,b:12.25},{shape:'volume',a:1250.5},{shape:'muffin',a:12}]};
 const before=JSON.stringify(data);
 let saves=0,updates=0;
 const window={__toolyaUILocale:'de'};
 const langEn=()=>window.__toolyaUILocale==='en';
 const ctx={document,window,data,langEn,el:id=>document.getElementById(id),
  ui:(de,en)=>langEn()?en:de,
  fmt:n=>Number(n).toLocaleString(langEn()?'en-GB':'de-DE',{maximumFractionDigits:1}),
  orig:()=>500,number:(_id,fallback)=>fallback,
  area:(shape,a,b)=>shape==='rect'?a*b:Math.PI*a*a/4,
  make:(tag,where,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;where.append(n);return n},
  save:()=>saves++,update:()=>updates++,showStatus:()=>{}
 };
 const {renderGarage,refreshGarageLocale}=runInNewContext(source.slice(start,end)+'\n({renderGarage,refreshGarageLocale})',ctx);
 renderGarage();
 const root=document.getElementById('bs-garage-items');
 const rows=[...root.children],buttons=rows.map(row=>[...row.querySelectorAll('button')]);
 const best=rows[0].querySelector('span').textContent.startsWith('★ ');
 assert.equal(best,true);
 for(const [locale,expected,select,remove] of [
  ['en',['Round Ø 24.125','Rectangular 30.5 × 12.25','Special 1,250.5 ml','Muffins 12'],'Select','Remove pan'],
  ['de',['Rund Ø 24,125','Eckig 30,5 × 12,25','Spezial 1.250,5 ml','Muffins 12'],'Wählen','Form entfernen'],
  ['en',['Round Ø 24.125','Rectangular 30.5 × 12.25','Special 1,250.5 ml','Muffins 12'],'Select','Remove pan']
 ]){
  window.__toolyaUILocale=locale;refreshGarageLocale();
  for(let n=0;n<rows.length;n++){
   assert.equal(root.children[n],rows[n]);
   assert.equal(rows[n].querySelectorAll('button')[0],buttons[n][0]);
   assert.equal(rows[n].querySelectorAll('button')[1],buttons[n][1]);
   assert.equal(buttons[n][0].textContent,select);
   assert.equal(buttons[n][1].getAttribute('aria-label'),remove);
  }
  for(const label of expected)assert.ok(root.textContent.includes(label),label);
  assert.ok(rows[0].querySelector('span').textContent.startsWith('★ '));
  assert.equal(JSON.stringify(data),before);assert.equal(saves,0);
 }
 const special=rows.find(row=>row.textContent.includes('Special 1,250.5 ml'));
 special.querySelector('button').onclick();
 assert.equal(document.getElementById('bs-special').value,'1250.5');
 assert.equal(updates,1);assert.equal(saves,0);
 special.querySelectorAll('button')[1].onclick();
 assert.equal(data.pans.length,3);assert.equal(data.pans.some(p=>p.shape==='volume'),false);assert.equal(saves,1);
 while(data.pans.length)root.querySelectorAll('button')[1].onclick();
 const empty=root.firstChild;assert.equal(empty.textContent,'No pans saved yet.');
 window.__toolyaUILocale='de';refreshGarageLocale();
 assert.equal(root.firstChild,empty);assert.equal(empty.textContent,'Noch keine eigenen Formen gespeichert.');
 assert.equal(saves,4);
 const listener=source.slice(source.indexOf("document.addEventListener('toolya:locale-change'"));
 assert.match(listener,/refreshGarageLocale\(\)/);
 assert.doesNotMatch(listener,/renderGarage\(\)/);
});
