import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
const source=readFileSync(new URL('../../tools/pet-health/index.html',import.meta.url),'utf8');

test('pet dropdowns translate owned fallback copy without replacing selected options or private fields',()=>{
 const {document}=parseHTML('<html><body><select id="eventPetSelect"></select><select id="filterPetSelect"></select><input id="petName" value="Löschen"><input id="petSpecies" value="Hund"></body></html>');
 const data={pets:[{id:7,name:'<Löschen>'},{id:8,name:'Speichern',species:'Hund'}],events:[],meds:[]};
 const before=JSON.stringify(data),window={__toolyaUILocale:'en'};
 const start=source.indexOf('function petHtml('),end=source.indexOf('function renderApp()',start);
 assert.ok(start>=0&&end>start);
 const ctx={document,window,getData:()=>data};
 const load=runInNewContext(source.slice(start,end)+'\nloadPetDropdowns',ctx);
 const refresh=runInNewContext(source.slice(start,end)+'\nrefreshPetDropdownLocale',ctx);
 load();
 const event=document.querySelector('#eventPetSelect'),filter=document.querySelector('#filterPetSelect');
 const fallback=event.querySelector('option[value="7"]'),privateOption=event.querySelector('option[value="8"]'),filterOption=filter.querySelector('option[value="7"]');
 assert.equal(event.querySelector('option[value=""]').textContent,'-- Select pet --');
 assert.equal(filter.querySelector('option[value=""]').textContent,'Show all pets');
 assert.equal(fallback.textContent,'<Löschen> (Pet)');
 assert.equal(privateOption.textContent,'Speichern (Hund)');
 fallback.setAttribute('selected','');filterOption.setAttribute('selected','');
 for(const [lang,label,select,all] of [['de','Haustier','-- Haustier wählen --','Alle Haustiere anzeigen'],['en','Pet','-- Select pet --','Show all pets']]){
  window.__toolyaUILocale=lang;refresh();
  assert.equal(event.querySelector('option[value="7"]'),fallback);
  assert.equal(filter.querySelector('option[value="7"]'),filterOption);
  assert.equal(fallback.textContent,'<Löschen> ('+label+')');
  assert.equal(event.querySelector('option[value=""]').textContent,select);
  assert.equal(filter.querySelector('option[value=""]').textContent,all);
  assert.equal(privateOption.textContent,'Speichern (Hund)');
  assert.ok(fallback.hasAttribute('selected'));assert.ok(filterOption.hasAttribute('selected'));
  assert.equal(fallback.value,'7');assert.equal(filterOption.value,'7');
 }
 assert.equal(document.querySelector('#petName').value,'Löschen');
 assert.equal(document.querySelector('#petSpecies').value,'Hund');
 assert.equal(JSON.stringify(data),before);
 assert.match(source,/if \(petCloudReady\) \{ refreshPetDropdownLocale\(\); renderApp\(\); \}/);
 assert.ok(source.includes("TASSO / ${label('Register', 'Registry')}"));
});
