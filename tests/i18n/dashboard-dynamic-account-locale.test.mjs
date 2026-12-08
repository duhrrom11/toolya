import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {dashboardText} from '../../shared/toolya/i18n/dashboard-copy.mjs';
import {applyDashboardPageLocale} from '../../shared/toolya/i18n/dashboard-dom.mjs';

const source=readFileSync(new URL('../../shared/toolya/i18n/dashboard-entry.mjs',import.meta.url),'utf8');

test('dashboard mount observes attribute-only updates and preserves pending account form across language changes',async()=>{
 const {document,window}=parseHTML('<html lang="de"><body><nav class="b3-hub-nav"></nav><button id="userInfo" aria-label="Anmelden oder registrieren">Nicht angemeldet</button><p id="cloudStatus">Nicht angemeldet</p><p id="loginMessage"></p><button id="loginSubmit">🔑 Anmelden</button><dialog open><input id="loginEmail" value="fixture@example.invalid"><input id="loginPassword" value="fixture-password"></dialog></body></html>');
 const context={document,Event:window.Event,MutationObserver:window.MutationObserver,dashboardText,applyDashboardPageLocale,initializeToolyaI18next:()=>null,createToolyaI18nextAdapter:()=>null,persistAppLocale:()=>{},__toolyaDashboardLocale:'en'};
 context.dashboardLocale=()=>context.__toolyaDashboardLocale;
 runInNewContext(source.replace(/^import .*;$/gm,''),context);
 const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
 const user=document.querySelector('#userInfo'),status=document.querySelector('#loginMessage'),button=document.querySelector('#loginSubmit');
 const email=document.querySelector('#loginEmail'),password=document.querySelector('#loginPassword');
 assert.equal(user.getAttribute('aria-label'),dashboardText('Anmelden oder registrieren','en'));
 user.setAttribute('aria-label','Angemeldet – Kontoeinstellungen öffnen');
 await settle();
 assert.equal(user.getAttribute('aria-label'),dashboardText('Angemeldet – Kontoeinstellungen öffnen','en'));
 button.disabled=true;button.textContent='Wird angemeldet …';status.textContent='Anmeldung wird geprüft …';
 await settle();
 assert.equal(status.textContent,dashboardText('Anmeldung wird geprüft …','en'));
 document.querySelector('[data-dashboard-locale="de"]').click();await settle();
 assert.equal(status.textContent,'Anmeldung wird geprüft …');
 assert.equal(user.getAttribute('aria-label'),'Angemeldet – Kontoeinstellungen öffnen');
 assert.equal(button.disabled,true);
 status.textContent='E-Mail-Adresse oder Passwort stimmt nicht.';
 await settle();
 document.querySelector('[data-dashboard-locale="en"]').click();await settle();
 assert.equal(status.textContent,'The email address or password is incorrect.');
 assert.equal(email.value,'fixture@example.invalid');assert.equal(password.value,'fixture-password');
 assert.ok(document.querySelector('dialog').hasAttribute('open'));
 assert.equal(button.disabled,true);
});

test('dashboard watering status switches complete fallback and count labels, preserving diagnostic suffixes',async()=>{
 const {document,window}=parseHTML('<html lang="de"><body><nav class="b3-hub-nav"></nav><p id="watering-connect-status"></p><input id="private-plant-name" value="Löschen"><input id="watering-connect-date" value="2026-12-08"></body></html>');
 const context={document,Event:window.Event,MutationObserver:window.MutationObserver,dashboardText,applyDashboardPageLocale,initializeToolyaI18next:()=>null,createToolyaI18nextAdapter:()=>null,persistAppLocale:()=>{},__toolyaDashboardLocale:'en'};
 context.dashboardLocale=()=>context.__toolyaDashboardLocale;
 runInNewContext(source.replace(/^import .*;$/gm,''),context);
 const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
 const status=document.querySelector('#watering-connect-status');
 const dashboard=readFileSync(new URL('../../dashboard/dashboard.js',import.meta.url),'utf8');
 assert.ok(dashboard.includes("'Planung nicht gespeichert: '+(error?.message||'Bitte erneut laden.')"));
 assert.ok(dashboard.includes("'Gießaufgaben aus Toolya Cloud · '+wateringTasks.length+' Pflanzen'"));
 const pairs=[
  ['Planung nicht gespeichert: Bitte erneut laden.','Scheduling not saved: Please reload.'],
  ['Gießaufgaben aus Toolya Cloud · 0 Pflanzen','Watering tasks from Toolya Cloud · 0 plants'],
  ['Gießaufgaben aus Toolya Cloud · 17 Pflanzen','Watering tasks from Toolya Cloud · 17 plants'],
  ['Planung nicht gespeichert: PRIVATE Löschen / 42','Scheduling not saved: PRIVATE Löschen / 42']
 ];
 for(const [de,en] of pairs){
  assert.equal(dashboardText(de,'en'),en);
  assert.equal(dashboardText(en,'de'),de);
  status.textContent=de;await settle();assert.equal(status.textContent,en);
  document.querySelector('[data-dashboard-locale="de"]').click();await settle();assert.equal(status.textContent,de);
  document.querySelector('[data-dashboard-locale="en"]').click();await settle();assert.equal(status.textContent,en);
 }
 assert.equal(document.querySelector('#private-plant-name').value,'Löschen');
 assert.equal(document.querySelector('#watering-connect-date').value,'2026-12-08');
});
