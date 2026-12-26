import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../tools/plants/index.html',import.meta.url),'utf8');

test('plant ROI and cistern outputs localize numeric display without changing stored data or draft inputs',()=>{
 const fields=Object.fromEntries(['roiExpenses','roiPricePerKg','roiProfitDisplay','roiDetailsText','statCistern','cisternDisplayLiters','cisternPercentText'].map(id=>[id,{value:'',innerText:'',dataset:{}}]));
 fields.roiExpenses.value='12.5';fields.roiPricePerKg.value='4.5';
 const data={totalHarvestGrams:1234500,cisternMax:2000,cisternCurrent:1250};
 const before=JSON.stringify(data),window={__toolyaUILocale:'de'};
 const start=source.indexOf('function formatPlantDisplayNumber('),end=source.indexOf('// Saatgut',start);
 assert.ok(start>=0&&end>start);
 const context={window,document:{getElementById:id=>fields[id]},getData:()=>data,saveData:()=>assert.fail('locale display must never save')};
 context.toolyaNumberInput=numberInputFor(context);
 const render=runInNewContext(source.slice(start,end)+'\n()=>{calculateRoiValues();updateCisternDisplay()}',context);
 for(const [lang,kg,profit,volume,liters,percent] of [
  ['de','1.234,50','5.542,75','1,3 m³','1.250 L / 2.000 L','63% gefüllt'],
  ['en','1,234.50','5,542.75','1.3 m³','1,250 L / 2,000 L','63% full'],
  ['de','1.234,50','5.542,75','1,3 m³','1.250 L / 2.000 L','63% gefüllt']
 ]){
  window.__toolyaUILocale=lang;render();
  assert.equal(fields.roiProfitDisplay.innerText,'+ '+profit+' €');
  assert.match(fields.roiDetailsText.innerText,/^(Gesamtertrag: |Total harvest: )/);
  assert.ok(fields.roiDetailsText.innerText.includes(kg+' kg'));
  assert.ok(fields.roiDetailsText.innerText.includes(lang==='de'?'5.555,25 €':'€5,555.25'));
  assert.ok(fields.roiDetailsText.innerText.includes(lang==='de'?'12,50 €':'€12.50'));
  assert.equal(fields.statCistern.innerText,volume);
  assert.equal(fields.statCistern.dataset.toolyaMeasureBase,'l');
  assert.equal(fields.statCistern.dataset.toolyaMeasureValue,'1250');
  assert.equal(fields.cisternDisplayLiters.innerText,liters);
  assert.equal(fields.cisternPercentText.innerText,percent);
  assert.equal(fields.roiExpenses.value,'12.5');assert.equal(fields.roiPricePerKg.value,'4.5');
  assert.equal(JSON.stringify(data),before);
 }
 fields.roiExpenses.value='-1';window.__toolyaUILocale='en';render();
 assert.equal(fields.roiProfitDisplay.innerText,'Invalid input');
 assert.equal(fields.roiExpenses.value,'-1');
});

test('locale event refreshes cistern overview even when its modal is closed',()=>{
 const start=source.indexOf("document.addEventListener('toolya:locale-change', () => {");
 const end=source.indexOf('\n        });',start);
 assert.ok(start>=0&&end>start);
 const hidden={classList:{contains:()=>true}};
 let calls=0,callback;
 const context={document:{addEventListener:(name,fn)=>{assert.equal(name,'toolya:locale-change');callback=fn},getElementById:()=>hidden},
  plantsCloudReady:true,renderGardenCalendar:()=>{},calculateWaterAmount:()=>{},loadLocationDropdown:()=>{},renderApp:()=>{},
  updateCisternDisplay:()=>calls++,renderSeedList:()=>assert.fail('closed panel'),renderInventoryList:()=>assert.fail('closed panel'),calculateRoiValues:()=>assert.fail('closed panel'),renderBeetGrid:()=>assert.fail('closed panel'),renderGalleryGrid:()=>assert.fail('closed panel')};
 runInNewContext(source.slice(start,end+'\n        });'.length),context);callback();
 assert.equal(calls,1);
 context.plantsCloudReady=false;callback();assert.equal(calls,1);
 assert.ok(source.includes("formatPlantDisplayNumber(harvestSum/1000, 1)+' kg'"));
 assert.ok(source.includes("formatPlantDisplayNumber(harvestSum, 0)+' g'"));
});
