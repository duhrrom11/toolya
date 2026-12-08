import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/plants/garden-ui.mjs',import.meta.url),'utf8');

test('plant search retains localized results and statuses without repeating catalogue requests',async()=>{
 const start=source.indexOf('  let searchRequest=0;');
 const end=source.indexOf('\n }\n\n const number=',start);
 const captureStart=source.indexOf(' const previousSearchState=');
 const captureEnd=source.indexOf(' const activeDialog=',captureStart);
 assert.ok(start>=0&&end>start&&captureStart>=0&&captureEnd>captureStart);
 const {document,window}=parseHTML('<html><body><main></main><details id="plantManualCare" hidden></details></body></html>');
 const main=document.querySelector('main');
 const local={de:'Gummibaum',en:'Rubber plant',scientific:'Ficus elastica'};
 const imported={name:'Robusta & Co',scientific:'Ficus elastica',source:'Catalogue',license:'CC BY'};
 let requests=0,chosen=[],mode='results',finishPending;
 const ctx={document,window:{__toolyaUILocale:'de'},searchLifecycle:new AbortController(),
  name:p=>ctx.window.__toolyaUILocale==='en'?p.en:p.de,
  tr:(de,en)=>ctx.window.__toolyaUILocale==='en'?en:de,
  el:(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;},
  btn:(p,de,en,fn)=>{const n=document.createElement('button');n.textContent=ctx.tr(de,en);n.addEventListener('click',fn);p.append(n);return n;},
  useSpecies:(...args)=>chosen.push(args),searchCarePlants:term=>term==='unknown'?[]:[local],
  resolveCarePlant:term=>term==='unknown'?null:local,isSearchablePlant:()=>true,
  searchCatalogue:async()=>{requests++;if(mode==='pending')return new Promise(resolve=>{finishPending=resolve;});if(mode==='error')throw Error('offline');return mode==='empty'?{matches:[],total:0}:{matches:[imported],total:2};}
 };
 const api=runInNewContext('let readPlantSearchState=null;\nfunction capture(type){'+source.slice(captureStart,captureEnd)+'\nreturn previousSearchState;}\nfunction attach(query,cards,feedback,form,searchRoot,previousSearchState){'+source.slice(start,end)+'\nreturn {state:()=>readPlantSearchState()};}({capture,attach})',ctx);
 let ui;
 function rebuild(type='toolya:locale-change'){
  const previous=api.capture(type),value=type==='toolya:plants-cloud-reset'?'':ui?.query.value||'';
  main.replaceChildren();
  const searchRoot=document.createElement('section'),query=document.createElement('input'),cards=document.createElement('ul'),feedback=document.createElement('p');
  query.value=value;searchRoot.append(query,cards,feedback);main.append(searchRoot);
  let submit;const form={addEventListener:(event,fn)=>{assert.equal(event,'submit');submit=fn;}};
  const state=api.attach(query,cards,feedback,form,searchRoot,previous);
  ui={query,cards,feedback,searchRoot,state,submit:()=>submit({preventDefault(){}})};
 }
 const switchTo=lang=>{ctx.window.__toolyaUILocale=lang;rebuild();};
 const labels=()=>[...ui.cards.querySelectorAll('button')].map(n=>n.textContent);
 const search=async term=>{ui.query.value=term;await ui.submit();};
 const click=i=>ui.cards.querySelectorAll('button')[i].dispatchEvent(new window.Event('click'));
 rebuild('init');
 await search('Gummibaum');
 assert.deepEqual(labels(),['Gummibaum – Sorte unbekannt','Robusta & Co']);
 assert.match(ui.feedback.textContent,/2 Treffer/);
 switchTo('en');assert.deepEqual(labels(),['Rubber plant – variety unknown','Robusta & Co']);
 assert.match(ui.feedback.textContent,/2 results/);assert.match(ui.feedback.textContent,/Refine your search/);assert.equal(ui.query.value,'Gummibaum');
 switchTo('de');assert.equal(requests,1);
 switchTo('en');click(0);assert.deepEqual(chosen,[['Ficus elastica','Rubber plant',undefined]]);
 switchTo('de');assert.equal(ui.query.value,'Rubber plant');assert.match(ui.feedback.textContent,/Ausgewählt: Rubber plant/);
 assert.equal(requests,1);
 await search('x');switchTo('en');assert.equal(ui.feedback.textContent,'Enter at least two characters.');assert.equal(requests,1);
 mode='empty';await search('unknown');assert.deepEqual(labels(),['Add plant manually']);
 switchTo('de');assert.deepEqual(labels(),['Pflanze manuell anlegen']);click(0);assert.deepEqual(chosen[1],['unknown','unknown']);
 mode='error';await search('Gummibaum');switchTo('en');assert.match(ui.feedback.textContent,/currently unavailable/);assert.deepEqual(labels(),['Rubber plant – variety unknown']);
 mode='pending';ui.query.value='Gummibaum';const pending=ui.submit();switchTo('de');
 assert.match(ui.feedback.textContent,/Katalogsuche unterbrochen/);assert.deepEqual(labels(),['Gummibaum – Sorte unbekannt']);
 const before=requests;finishPending({matches:[imported],total:1});await pending;
 switchTo('en');assert.equal(requests,before);assert.match(ui.feedback.textContent,/Catalogue search interrupted/);assert.deepEqual(labels(),['Rubber plant – variety unknown']);
 ui.query.value='new draft';ui.query.dispatchEvent(new window.Event('input'));switchTo('de');assert.deepEqual(labels(),[]);assert.equal(ui.feedback.textContent,'');
 rebuild('toolya:plants-cloud-reset');assert.equal(ui.query.value,'');assert.deepEqual(labels(),[]);assert.equal(ui.feedback.textContent,'');
 assert.equal(chosen.length,2,'no automatic plant selection');
});
