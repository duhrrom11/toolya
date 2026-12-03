import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dashboardRecordLabel,dashboardImportConfirmation} from '../../shared/toolya/i18n/dashboard-copy.mjs';

test('dashboard accessibility copy preserves user-entered task and plant names',()=>{
 const title='Speichern · Müller $& <Test>';
 const pairs={
  task:['Aufgabe '+title+' erledigt','Mark task '+title+' as completed'],
  reminder:['Erinnerung '+title+' erledigt','Mark reminder '+title+' as completed'],
  removeTask:['Aufgabe entfernen: '+title,'Remove task: '+title],
  removeReminder:['Erinnerung entfernen: '+title,'Remove reminder: '+title],
  watering:[title+' heute gegossen','Mark '+title+' as watered today']
 };
 for(const [kind,[de,en]] of Object.entries(pairs)){
  assert.equal(dashboardRecordLabel(kind,title,'de'),de);
  assert.equal(dashboardRecordLabel(kind,title,'en'),en);
 }
 const source=readFileSync(new URL('../../dashboard/dashboard.js',import.meta.url),'utf8');
 for(const kind of Object.keys(pairs))assert.ok(source.includes("dashboardRecordLabel('"+kind+"',"));
});

test('local dashboard import confirmation explains retention in both languages',()=>{
 assert.equal(dashboardImportConfirmation(7,'de'),'7 lokale Einträge sicher in dieses angemeldete Toolya-Konto übernehmen?\n\nBereits synchronisierte Einträge werden nicht überschrieben. Alle lokalen Einträge bleiben erhalten.');
 assert.equal(dashboardImportConfirmation(7,'en'),'7 local entries will be imported securely into this signed-in Toolya account. Continue?\n\nPreviously synchronized entries will not be overwritten. All local entries will be retained.');
 const source=readFileSync(new URL('../../dashboard/dashboard.js',import.meta.url),'utf8');
 assert.ok(source.includes('confirm(dashboardImportConfirmation(count))'));
});
