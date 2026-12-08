import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/meters/index.html',import.meta.url),'utf8');

test('meter forecast displays localized rounded values without changing tariff or readings',()=>{
 const start=source.indexOf('function renderPrognosis(data) {');
 const end=source.indexOf('async function exportHandoverPDF()',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<section id="prognosisCard" class="hidden"><div id="prognosisContent"></div></section>');
 const window={__toolyaUILocale:'de'};
 const render=runInNewContext(source.slice(start,end)+'\nrenderPrognosis',{document,window,escapeHtml:v=>String(v),saveData:()=>assert.fail('render must not save')});
 const readings=[
  {type:'Strom',name:'Private meter',date:'2026-10-01',value:1000},
  {type:'Strom',name:'Private meter',date:'2026-10-11',value:1100}
 ];
 const content=()=>document.getElementById('prognosisContent').textContent.replace(/\s+/g,' ').trim();
 for(const [advance,expectedDE,expectedEN] of [
  [80,'Nachzahlung: ca. 135.00 €','Additional payment: approx. 135.00 €'],
  [200,'Guthaben: ca. 1305.00 €','Credit: approx. 1,305.00 €']
 ]){
  const data={readings,tarifs:{Strom:{priceHT:0.3,abschlag:advance}}};
  const before=JSON.stringify(data);
  for(const lang of ['de','en','de']){
   window.__toolyaUILocale=lang;render(data);
   const displayed=content();
   assert.ok(displayed.includes(lang==='en'?'Estimate / year: 3,650.0 kWh':'Hochrechnung / Jahr: 3650.0 kWh'));
   assert.ok(displayed.includes(lang==='en'?'Costs: 1,095.00 €':'Kosten: 1095.00 €'));
   assert.ok(displayed.includes(lang==='en'?'Daily average: 3.00 € / day':'Tages-Schnitt: 3.00 € / Tag'));
   assert.ok(displayed.includes(lang==='en'?expectedEN:expectedDE));
   assert.ok(displayed.includes(lang==='en'?'New advance payment: 100 € / month':'Neuer Abschlag: 100 € / Monat'));
   assert.equal(JSON.stringify(data),before);
  }
 }
 const missing={readings,tarifs:{Strom:{priceHT:0.3}}};
 window.__toolyaUILocale='en';render(missing);
 assert.ok(content().includes('Advance payment not entered'));
 assert.ok(!content().includes('Credit: approx.'));
 render({readings,tarifs:{}});
 assert.ok(content().includes('To estimate costs, enter a tariff price'));
 assert.ok(!content().includes('New advance payment:'));
 assert.match(source,/if \(metersCloudReady\) renderApp\(\)/);
});
