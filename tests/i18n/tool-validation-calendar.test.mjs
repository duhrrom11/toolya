import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {translateToolDialog} from '../../shared/toolya/i18n/interface.mjs';
test('known validation errors translate across all ten tools without changing German or private diagnostics',()=>{
 const cases={"moving":["Konto während des Ladens gewechselt.","The account changed while loading."],"loans":["Anmeldung nicht mehr gültig.","Sign-in is no longer valid."],"baking":["Anmeldung nicht gültig.","Sign-in is invalid."],"plants":["Canvas nicht verfügbar","Canvas unavailable"],"pet-health":["Anmeldung nicht gültig.","Sign-in is invalid."],"housemates":["Speicherkonflikt: Die WG wurde zwischenzeitlich geändert. Bitte Änderungen sichern und neu laden.","Save conflict: The household has changed in the meantime. Back up your changes and reload."],"budget":["Diese Backup-Version wird nicht unterstützt. Bitte eine kompatible Version verwenden.","This backup version is unsupported. Use a compatible version."],"car":["Bild ist nicht lesbar","Image cannot be read"],"parking":["Foto nicht lesbar","Photo cannot be read"],"meters":["Ungültiges Zählerstände-Backup","Invalid meter readings backup"]};
 for(const [tool,[de,en]] of Object.entries(cases)){assert.equal(translateToolDialog(tool,'en',de),en);assert.equal(translateToolDialog(tool,'de',de),de);assert.equal(translateToolDialog(tool,'en','Export fehlgeschlagen: '+de),'Export failed: '+en);assert.equal(translateToolDialog(tool,'en','Export fehlgeschlagen: private detail'),'Export failed: private detail')}
 assert.equal(translateToolDialog('budget','en','Ungültiger Backup-Bereich: private-key'),'Invalid backup section: private-key');
});
test('meter calendar export is bilingual and retains its monthly recurrence',async t=>{
 const page=readFileSync(new URL('../../tools/meters/index.html',import.meta.url),'utf8');
 const start=page.indexOf('async function downloadIcsCalendar()');
 const end=page.indexOf('let metersCloudController',start);
 assert.ok(start>=0&&end>start);
 const handler=page.slice(start,end).replace("import('../../shared/toolya/calendar-export.mjs')",'calendarModule');
 const calendarModule=await import('../../shared/toolya/calendar-export.mjs');
 let blob,filename;
 t.mock.method(URL,'createObjectURL',value=>{blob=value;return 'blob:fixture'});
 globalThis.document={createElement:()=>({click(){filename=this.download}})};
 t.after(()=>{delete globalThis.document});
 const ids=new Set();
 for(const lang of ['de','en']){
  blob=filename=undefined;
  await vm.runInNewContext(handler+'\ndownloadIcsCalendar();',{window:{__toolyaUILocale:lang},calendarModule});
  const contents=await blob.text();
  assert.ok(contents.includes('RRULE:FREQ=MONTHLY;BYDAY=-1SU'));
  assert.ok(contents.includes(lang==='en'?'SUMMARY:⚡ Read meters':'SUMMARY:⚡ Zählerstände ablesen'));
  assert.equal(filename,lang==='en'?'meter-reading-reminder.ics':'zaehler-ablesen-erinnerung.ics');
  assert.match(contents,/^DTSTAMP:\d{8}T\d{6}Z$/m);
  assert.match(contents,/^DTSTART;VALUE=DATE:\d{8}$/m);
  assert.match(contents,/^UID:meter-reading-[a-f0-9-]+@toolya\.app$/m);
  ids.add(contents.match(/^UID:.+$/m)[0]);
  assert.ok(contents.endsWith('END:VCALENDAR\r\n'));
 }
 assert.equal(ids.size,2);
 const uid='00000000-0000-4000-8000-000000000001';
 for(const [now,date] of [[new Date(2026,11,27,23),'20261227'],[new Date(2026,11,28),'20270131'],[new Date(2028,1,1),'20280227']]){
  assert.ok(calendarModule.buildMonthlyMeterCalendar({now,uid}).includes('DTSTART;VALUE=DATE:'+date+'\r\n'));
 }
});
