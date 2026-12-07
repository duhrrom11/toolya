import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {connectText,connectConfirmation,createConnectCopy} from '../../shared/toolya/i18n/connect-copy.mjs';
import {translateToolDialog} from '../../shared/toolya/i18n/interface.mjs';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';
import {applyWishLocale} from '../../shared/toolya/i18n/wishes-dom.mjs';
import {confirmCloudReplacement} from '../../shared/toolya/cloud-backup.mjs';
test('Connect confirmation preserves private payload and translates only framing',()=>{const payload='Löschen\n12,34 € · 2026-11-24';const de='Ausgabe auch ins Haushaltsbuch übertragen?\n\n'+payload+'\n\nBelege werden nicht übertragen. Zahlungsart anschließend prüfen.';const en='Also transfer this expense to the household budget?\n\n'+payload+'\n\nReceipts are not transferred. Check the payment method afterwards.';assert.equal(connectConfirmation(de,'en'),en);assert.equal(translateToolDialog('car','en',de),en);assert.equal(connectConfirmation(de,'de'),de);assert.equal(connectText('Löschen','en'),'Löschen')});
test('Connect bound copy updates in both directions without touching form values',()=>{const {document,window}=parseHTML('<html><body><div><input value="Löschen"><p></p></div></body></html>');const root=document.querySelector('div'),p=root.querySelector('p');const ui=createConnectCopy(root);const de='Cloud-Datenstand nicht verfügbar. Bitte neu laden.';ui.set(p,de);window.__toolyaUILocale='en';document.dispatchEvent(new window.Event('toolya:locale-change'));assert.equal(p.textContent,'Cloud data unavailable. Please reload.');assert.equal(root.querySelector('input').value,'Löschen');window.__toolyaUILocale='de';document.dispatchEvent(new window.Event('toolya:locale-change'));assert.equal(p.textContent,de);ui.dispose()});
test('backup cancellation after translated second confirmation never replaces data',async()=>{const seen=[];let writes=0,backups=0;const result=await confirmCloudReplacement({controller:{ready:true,revision:1,sessionGeneration:1,snapshot:()=>({private:'Löschen'}),replace(){writes++}},incoming:{private:'Speichern'},validate:x=>x,confirm:msg=>{seen.push(translateToolDialog('meters','en',msg));return seen.length===1},exportBackup:async original=>{assert.equal(original.private,'Löschen');backups++;return true}});assert.equal(result.status,'cancelled');assert.equal(writes,0);assert.equal(backups,1);assert.deepEqual(seen,['Import replaces existing cloud data. Download a backup first?','Have you checked the backup? Replace existing cloud data now?'])});
test('bulk controls and accessible labels preserve personal titles and counts',()=>{const {document}=parseHTML('<html><body><button>Zugeordnete auswählen (7)</button><input data-wish-owned-copy aria-label="Für Sammelaktion auswählen: Löschen"><h3 data-user-content>Löschen</h3></body></html>');applyWishLocale(document,'en');assert.equal(document.querySelector('button').textContent,'Select assigned (7)');assert.equal(document.querySelector('input').getAttribute('aria-label'),'Select for bulk action: Löschen');assert.equal(document.querySelector('h3').textContent,'Löschen');applyWishLocale(document,'de');assert.equal(document.querySelector('button').textContent,'Zugeordnete auswählen (7)');assert.equal(wishesText('Merkliste konnte nicht geladen werden. Bitte später erneut versuchen.','en'),'Bookmarks could not be loaded. Please try again later.')});

test('backup confirmations use current locale after a language switch; invalidated session prevents replacement',async()=>{
 const original={private:'Löschen'}, incoming={private:'Speichern'};
 let locale='de',writes=0,backups=0;
 const seen=[];
 const controller={ready:true,revision:1,sessionGeneration:1,snapshot:()=>original,replace(){writes++;throw Error('must not write')}};
 await assert.rejects(confirmCloudReplacement({
  controller,incoming,validate:x=>x,
  confirm:async msg=>{
   seen.push(translateToolDialog('meters',locale,msg));
   if(seen.length===2)controller.sessionGeneration++;
   return true;
  },
  exportBackup:async snapshot=>{assert.deepEqual(snapshot,original);backups++;locale='en';return true}
 }),error=>{
  assert.equal(translateToolDialog('meters',locale,error.message),'The cloud session or data revision has changed.');
  assert.equal(translateToolDialog('meters','de',error.message),'Cloud-Sitzung oder Datenstand hat sich geändert.');
  return true;
 });
 assert.deepEqual(seen,['Import ersetzt vorhandene Cloud-Daten. Zuerst eine Sicherung herunterladen?','Have you checked the backup? Replace existing cloud data now?']);
 assert.equal(backups,1);assert.equal(writes,0);
 assert.deepEqual(original,{private:'Löschen'});assert.deepEqual(incoming,{private:'Speichern'});
});
