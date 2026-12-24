import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/car/index.html',import.meta.url),'utf8');

test('vehicle cards render English and German edit labels, decimal separators and calendar details without changing records',()=>{
 const {document}=parseHTML(source);
 // linkedom does not automatically select the first option like Chromium.
 Object.defineProperty(document.getElementById('filterCarSelect'),'value',{value:'',configurable:true});
 // linkedom's innerText setter is not equivalent to Chromium's. Capture the real assignment.
 const statCosts=document.getElementById('statCosts');
 Object.defineProperty(statCosts,'innerText',{get(){return this.textContent},set(value){this.textContent=value},configurable:true});
 const date=new Date().toISOString().slice(0,10);
 const data={
  cars:[{id:1,name:'Müller & Test',km:'1000'}],
  tires:[],
  events:[
   {id:2,carId:1,type:'Tanken',date,title:'Tankfüllung',cost:12.34,litres:5.5,consumption:7.2,km:1000},
   {id:3,carId:1,type:'Inspektion',date,title:'Inspektion privat',cost:3.21}
  ]
 };
 const original=JSON.stringify(data);
 const start=source.indexOf('        const vehicleTypeEn = Object.freeze(');
 const end=source.indexOf("        document.addEventListener('toolya:locale-change'",start);
 assert.ok(start>=0&&end>start);
 const context={document,window:{__toolyaUILocale:'en'},getData:()=>structuredClone(data)};
 const script='{\n'+source.slice(start,end)+'\nrenderApp();\n}';
 for(const [lang,edit,aria,cost,consumption,details] of [
  ['en','Edit','Edit vehicle entry','15.55 €','7.2 l/100km','Vehicle appointment for Müller & Test'],
  ['de','Bearbeiten','Fahrzeugeintrag bearbeiten','15,55 €','7,2 l/100km','KFZ-Termin für Müller & Test']
 ]){
  context.window.__toolyaUILocale=lang;
  context.toolyaNumberInput=numberInputFor(context);
  runInNewContext(script,context);
  const eventList=document.getElementById('eventsList');
  const button=eventList.querySelector('button[onclick="openEditModal(3)"]');
  assert.ok(button,'Vehicle edit control is rendered');
  assert.equal(button.getAttribute('title'),edit);
  assert.equal(button.getAttribute('aria-label'),aria);
  assert.equal(document.getElementById('statCosts').innerText,cost);
  assert.ok(eventList.textContent.includes(consumption));
  const link=eventList.querySelector('a[href*="calendar.google.com"]');
  assert.equal(new URL(link.getAttribute('href')).searchParams.get('details'),details);
  assert.ok(eventList.textContent.includes('Inspektion privat'));
  assert.equal(JSON.stringify(data),original);
 }
});
