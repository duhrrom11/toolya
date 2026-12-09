import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/baking/backstudio-pro.js',import.meta.url),'utf8');

test('pan comparison dimensions localize without changing capacity, ranking or selected values',()=>{
 const start=source.indexOf('const comparisonMeasure='),end=source.indexOf('function parseNumber(',start);
 assert.ok(start>=0&&end>start);
 const {document,Event}=parseHTML('<html><body><div id="bsp-compare-results"></div><input id="bsp-compare-target" value="recipe"><input id="combinator-mode"><input id="target-shape"><input id="target-d"><input id="target-l"><input id="target-w"><input id="combo-d1"><input id="combo-d2"></body></html>');
 const data={pans:[{shape:'round',a:24.125},{shape:'rect',a:30.5,b:12.25},{shape:'volume',a:1250.5},{shape:'muffin',a:12}]};
 const before=JSON.stringify(data);
 let calculations=0;
 const window={__toolyaUILocale:'de',calculateAll:()=>calculations++};
 const proEn=()=>window.__toolyaUILocale==='en';
 const ctx={document,window,Event,proEn,proUi:(de,en)=>proEn()?en:de,
  $:id=>document.getElementById(id),read:()=>data,n:(_id,fallback)=>fallback,
  circle:d=>Math.PI*d*d/4,desiredVolume:()=>22400,
  fmt:(v,d=1)=>Number(v).toLocaleString(proEn()?'en-GB':'de-DE',{maximumFractionDigits:d}),
  txt:(tag,text,parent)=>{const x=document.createElement(tag);if(text!==null)x.textContent=String(text);parent.append(x);return x},
  action:(parent,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);parent.append(b);return b}
 };
 const {panSpecs,renderComparisons}=runInNewContext(source.slice(start,end)+'\n({panSpecs,renderComparisons})',ctx);
 const dimensions=()=>JSON.stringify(data.pans.map(p=>{const {label,...numbers}=panSpecs(p);return numbers}));
 const initial=dimensions();
 const host=document.getElementById('bsp-compare-results');
 let expectedOrder;
 for(const [locale,labels] of [
  ['de',['Rund Ø 24,125 cm','Rechteck 30,5 × 12,25 cm','Spezialform 1.250,5 ml','12 Muffinmulden (je ca. 100 ml)']],
  ['en',['Round Ø 24.125 cm','Rectangular 30.5 × 12.25 cm','Special pan 1,250.5 ml','12 muffin cups (approx. 100 ml each)']],
  ['de',['Rund Ø 24,125 cm','Rechteck 30,5 × 12,25 cm','Spezialform 1.250,5 ml','12 Muffinmulden (je ca. 100 ml)']]
 ]){
  window.__toolyaUILocale=locale;
  assert.deepEqual(data.pans.map(p=>panSpecs(p).label),labels);
  assert.equal(dimensions(),initial);
  renderComparisons();
  const order=[...host.querySelectorAll('strong')].map(node=>node.textContent.replace(/^★ (?:Empfehlung|Recommended): /,'').split(' + ').map(label=>labels.indexOf(label)).join(','));
  assert.equal(order.length,6);assert.ok(order.every(x=>!x.includes('-1')));
  if(!expectedOrder)expectedOrder=order;else assert.deepEqual(order,expectedOrder);
  assert.equal(JSON.stringify(data),before);assert.equal(calculations,0);
 }
 const round=[...host.children].find(row=>row.querySelector('strong').textContent.replace(/^★ Empfehlung: /,'')==='Rund Ø 24,125 cm');
 assert.ok(round);
 round.querySelector('button').dispatchEvent(new Event('click'));
 assert.equal(document.getElementById('target-d').value,'24.125');
 assert.equal(document.getElementById('target-shape').value,'round');
 assert.equal(calculations,1);assert.equal(JSON.stringify(data),before);
});


test('comparison locale refresh keeps existing actions and does not create unsolicited results',()=>{
 const start=source.indexOf('const comparisonMeasure='),end=source.indexOf('function parseNumber(',start);
 assert.ok(start>=0&&end>start);
 const {document,Event}=parseHTML('<html><body><div id="bsp-compare-results"></div><input id="bsp-compare-target" value="recipe"><input id="combinator-mode"><input id="target-shape"><input id="target-d"><input id="target-l"><input id="target-w"><input id="combo-d1"><input id="combo-d2"></body></html>');
 const data={pans:[{shape:'round',a:24.125},{shape:'round',a:18.5}]};
 const before=JSON.stringify(data);
 let want=22400,calculations=0;
 const window={__toolyaUILocale:'de',calculateAll:()=>calculations++};
 const proEn=()=>window.__toolyaUILocale==='en';
 const ctx={document,window,Event,proEn,proUi:(de,en)=>proEn()?en:de,
  $:id=>document.getElementById(id),read:()=>data,n:(_id,fallback)=>fallback,
  circle:d=>Math.PI*d*d/4,desiredVolume:()=>want,
  fmt:(v,d=1)=>Number(v).toLocaleString(proEn()?'en-GB':'de-DE',{maximumFractionDigits:d}),
  txt:(tag,text,parent)=>{const x=document.createElement(tag);if(text!==null)x.textContent=String(text);parent.append(x);return x},
  action:(parent,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);parent.append(b);return b}
 };
 const {renderComparisons,refreshComparisonsLocale}=runInNewContext(source.slice(start,end)+'\n({renderComparisons,refreshComparisonsLocale})',ctx);
 const host=document.getElementById('bsp-compare-results');
 window.__toolyaUILocale='en';refreshComparisonsLocale();
 assert.equal(host.children.length,0);
 window.__toolyaUILocale='de';renderComparisons();
 const rows=[...host.children],buttons=rows.map(row=>row.querySelector('button'));
 assert.equal(rows.length,5);assert.ok(buttons.every(Boolean));
 for(const locale of ['en','de','en']){
  window.__toolyaUILocale=locale;refreshComparisonsLocale();
  for(let i=0;i<rows.length;i++){
   assert.equal(host.children[i],rows[i]);assert.equal(rows[i].querySelector('button'),buttons[i]);
   assert.ok((locale==='en'?['Use this pan','Use both pans']:['Diese Form nehmen','Beide nehmen']).includes(buttons[i].textContent));
   assert.ok(rows[i].textContent.includes(locale==='en'?'Batter required':'Füllbedarf'));
  }
  assert.equal(JSON.stringify(data),before);assert.equal(calculations,0);
 }
 const pair=rows.find(row=>row.querySelector('strong').textContent.includes('Round Ø 24.125 cm + Round Ø 18.5 cm'));
 assert.ok(pair);
 pair.querySelector('button').dispatchEvent(new Event('click'));
 assert.equal(document.getElementById('combo-d1').value,'24.125');
 assert.equal(document.getElementById('combo-d2').value,'18.5');
 assert.equal(calculations,1);
 want=10000;refreshComparisonsLocale();
 assert.notEqual(host.firstChild,rows[0]);
 data.pans=[];refreshComparisonsLocale();
 const empty=host.firstChild;assert.equal(empty.textContent,'Add your baking pans first.');
 window.__toolyaUILocale='de';refreshComparisonsLocale();
 assert.equal(host.firstChild,empty);assert.equal(empty.textContent,'Trage zuerst deine Backformen ein.');
 assert.match(source,/renderReviewedPreview\(\);refreshComparisonsLocale\(\);/);
});
