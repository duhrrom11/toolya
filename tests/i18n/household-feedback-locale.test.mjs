import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source=readFileSync(new URL('../../tools/housemates/index.html',import.meta.url),'utf8');

test('household OCR and Wi-Fi feedback round-trip without restarting scans or altering inputs or QR',()=>{
 const start=source.indexOf('function refreshHouseholdFeedbackLocale()');
 const end=source.indexOf('let ocrGeneration = 0;',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<div id="ocrStatus"></div><div id="wlanQrcode"></div><input id="receiptPrice" value="12.50"><input id="receiptTitle" value="Privat Löschen">');
 const window={__toolyaUILocale:'de'};
 const ctx={document,window,ocrGeneration:7,runOCR:()=>assert.fail('must not start OCR'),saveData:()=>assert.fail('must not save'),prompt:()=>assert.fail('must not request credentials')};
 const refresh=runInNewContext(source.slice(start,end)+'\nrefreshHouseholdFeedbackLocale',ctx);
 const status=document.getElementById('ocrStatus'),qr=document.getElementById('wlanQrcode');
 const ocrPairs=[
  ['🔍 Scanne Kassenbon...', '🔍 Scanning receipt…'],
  ['⚠️ Kein eindeutiger Gesamtbetrag erkannt. Bitte Betrag manuell eintragen.', '⚠️ No clear total detected. Enter the amount manually.'],
  ['ℹ️ Gesamtbetrag erkannt. Vorhandener Betrag wurde nicht überschrieben.', 'ℹ️ Total detected. Existing amount was not overwritten.'],
  ['✅ Betrag erkannt. Bitte Angaben prüfen.', '✅ Amount detected. Please review the details.'],
  ['❌ Texterkennung fehlgeschlagen.', '❌ Text recognition failed.']
 ];
 const wifiPairs=[
  ['Kein WLAN-Name angegeben.', 'No Wi-Fi network name provided.'],
  ['QR-Erstellung abgebrochen.', 'QR code creation cancelled.']
 ];
 for(const [element,pairs] of [[status,ocrPairs],[qr,wifiPairs]]){
  for(const [de,en] of pairs){
   element.textContent=de;
   for(const lang of ['en','de','en']){
    window.__toolyaUILocale=lang;refresh();
    assert.equal(element.textContent,lang==='en'?en:de);
   }
  }
 }
 const canvas=document.createElement('canvas');qr.replaceChildren(canvas);
 status.textContent='Privat <Löschen>';
 window.__toolyaUILocale='de';refresh();
 assert.equal(qr.firstElementChild,canvas);
 assert.equal(status.textContent,'Privat <Löschen>');
 assert.equal(ctx.ocrGeneration,7);
 assert.equal(document.getElementById('receiptPrice').value,'12.50');
 assert.equal(document.getElementById('receiptTitle').value,'Privat Löschen');
 assert.match(source,/refreshHouseholdMemberFormTitle\(\);\s*refreshHouseholdFeedbackLocale\(\);/);
 assert.match(source,/const wifiString = 'WIFI:T:WPA;S:'/);
 assert.match(source,/worker = await library\.createWorker\('deu'\)/);
});
