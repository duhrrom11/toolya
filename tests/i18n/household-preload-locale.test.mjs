import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/housemates/index.html',import.meta.url),'utf8');

test('unloaded household setup and failure panels refresh in place in both languages',()=>{
 const start=source.indexOf('function zeigeErstellungsScreen()');
 const end=source.indexOf('async function ladeWGObjekt',start);
 assert.ok(start>=0&&end>start);
 const listener=source.match(/document\.addEventListener\('toolya:locale-change', refreshHouseholdPreloadLocale\);/);
 assert.ok(listener,'independent presentation-only handler registered');
 for(const initial of ['de','en']){
  const {document,window}=parseHTML('<html><body><main id="main-content"><section data-b3-panel><input value="private draft"></section></main></body></html>');
  let reloads=0;
  const ctx={document,window:{__toolyaUILocale:initial,location:{reload(){reloads++;}}}};
  const api=runInNewContext(source.slice(start,end)+'\n'+listener[0]+'\n({setup:zeigeErstellungsScreen,failure:showHouseholdLoadFailure})',ctx);
  const panel=document.querySelector('[data-b3-panel]'),input=panel.querySelector('input');
  const switchTo=lang=>{ctx.window.__toolyaUILocale=lang;document.dispatchEvent(new window.Event('toolya:locale-change'));};
  api.setup();
  const setup=document.getElementById('b3-wg-onboarding'),button=setup.querySelector('button'),status=setup.querySelector('#setup-status');
  const checkSetup=lang=>{
   assert.equal(setup.getAttribute('aria-label'),lang==='en'?'Set up a new household planner':'Neuen WG-Planer einrichten');
   assert.equal(setup.querySelector('h2').textContent,lang==='en'?'Shared household planner':'Gemeinsamer WG-Planer');
   assert.equal(setup.querySelector('p:not(#setup-status)').textContent,lang==='en'?'New household data is stored securely in your signed-in account. Initially only the creator has access; sharing edits requires granting members access.':'Neue WG-Daten werden geschützt in deinem angemeldeten Konto gespeichert. Zugriff hat zunächst nur der Ersteller; gemeinsames Bearbeiten erfordert eine spätere Mitgliederfreigabe.');
   assert.equal(button.textContent,lang==='en'?'🔐 Create private household (sign-in required)':'🔐 Private WG erstellen (Anmeldung erforderlich)');
  };
  checkSetup(initial);
  assert.equal(panel.inert,true);
  status.textContent='Private backend diagnostic 401';
  for(const lang of ['en','de','en']){
   switchTo(lang);checkSetup(lang);
   assert.equal(setup.querySelector('button'),button);
   assert.equal(button.getAttribute('onclick'),'erstelleNeueWGKonfiguration()');
   assert.equal(setup.querySelector('#setup-status'),status);
   assert.equal(status.textContent,'Private backend diagnostic 401');
   assert.equal(panel.querySelector('input'),input);assert.equal(input.value,'private draft');
   assert.equal(panel.inert,true);
  }
  assert.equal(reloads,0);
  ctx.window.__toolyaUILocale=initial;
  api.failure();
  const failure=document.getElementById('household-load-failure'),message=failure.querySelector('[data-household-load-message]'),retry=failure.querySelector('button');
  assert.equal(failure.getAttribute('role'),'alert');
  assert.equal(document.querySelector('[data-b3-panel]'),null);
  const checkFailure=lang=>{
   assert.equal(message.textContent,lang==='en'?'The household could not be loaded safely. Check your connection and try again.':'Die WG konnte gerade nicht sicher geladen werden. Prüfe deine Verbindung und versuche es erneut.');
   assert.equal(retry.textContent,lang==='en'?'Try again':'Erneut versuchen');
   assert.equal(failure.querySelector('button'),retry);
   assert.equal(failure.querySelector('[data-household-load-message]'),message);
  };
  checkFailure(initial);
  for(const lang of ['en','de','en']){switchTo(lang);checkFailure(lang);}
  assert.equal(reloads,0);
  retry.dispatchEvent(new window.Event('click'));assert.equal(reloads,1);
 }
 assert.match(source,/if \(isSecureWgId\(wgBinId\) \|\| lastLoadedId !== wgBinId\) \{\s*showHouseholdLoadFailure\(\);\s*checkUserSession\(\);\s*return;/);
 assert.match(source,/if \(!householdReadyForLocaleRefresh\) return;\s*renderApp\(\{ preserveMemberInputs: true \}\);/);
});
