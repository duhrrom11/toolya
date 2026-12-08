import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {translateToolRuntimeStatus} from '../../shared/toolya/i18n/interface.mjs';
import {createToolyaI18nextAdapter} from '../../shared/toolya/i18n/i18next-runtime-adapter.mjs';

const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');

test('budget OCR field count and native feedback round-trip through the actual runtime status adapter',()=>{
 const source=read('shared/toolya/i18n/tool-entry.mjs');
 const start=source.indexOf('const localizeStatus=(message)=>{'),end=source.indexOf('const header=',start);
 const domStart=source.indexOf('function localizeRuntimeStatus(){'),domEnd=source.indexOf('\n attachRuntimeNodes();',domStart);
 assert.ok(start>=0&&end>start&&domStart>=0&&domEnd>domStart);
 const bundles={};
 const adapter=createToolyaI18nextAdapter({
  isInitialized:false,init(){this.isInitialized=true;return this;},
  addResourceBundle(locale,ns,entries){(bundles[locale]??={})[ns]={...(bundles[locale]?.[ns]||{}),...entries};},
  getResourceBundle(locale,ns){return bundles[locale]?.[ns];},
  t(key,opts){return bundles[opts.lng]?.[opts.ns]?.[key]??opts.defaultValue;}
 });
 const {document}=parseHTML('<html><body><div id="ocrStatus" role="status"></div><input id="receiptPrice" value="12.50"><input id="receiptDate" value="2026-12-01"></body></html>');
 const status=document.getElementById('ocrStatus');
 const ctx={document,name:'budget',selected:'en',i18nextAdapter:adapter,translateToolRuntimeStatus,runtimeNodes:[status],attachRuntimeNodes:()=>{}};
 const refresh=runInNewContext(source.slice(start,end)+'\n'+source.slice(domStart,domEnd)+'\nlocalizeRuntimeStatus',ctx);
 for(const count of [1,2]){
  const de='✅ Texterkennung: '+count+' Feld(er) ausgefüllt. Bitte Angaben prüfen.';
  const en='✅ Text recognition: '+count+' field(s) filled. Please review the details.';
  assert.equal(adapter.translateTool('budget','en',de),en);
  status.textContent=de;
  for(const lang of ['en','de','en']){
   ctx.selected=lang;refresh();
   assert.equal(status.textContent,lang==='en'?en:de);
  }
 }
 for(const [native,canonical,de] of [
  ['ℹ️ Details detected. Existing field values were not overwritten.','ℹ️ Details recognised. Existing fields were not overwritten.','ℹ️ Angaben erkannt. Bereits ausgefüllte Felder wurden nicht überschrieben.'],
  ['⚠️ No clear total or valid date detected. Please enter the details manually.','⚠️ No clear total or valid date recognised. Enter the details manually.','⚠️ Kein eindeutiger Gesamtbetrag oder gültiges Datum erkannt. Bitte manuell eintragen.']
 ]){
  assert.ok(read('tools/budget/index.html').includes(native));
  status.textContent=native;ctx.selected='de';refresh();assert.equal(status.textContent,de);
  ctx.selected='en';refresh();assert.equal(status.textContent,canonical);
  ctx.selected='de';refresh();assert.equal(status.textContent,de);
 }
 for(const opaque of ['Private receipt text','✅ Texterkennung: 3 Feld(er) ausgefüllt. Bitte Angaben prüfen.','✅ Texterkennung: 1 Feld(er) ausgefüllt. Bitte Angaben prüfen. Private']){
  status.textContent=opaque;
  for(const lang of ['en','de']){ctx.selected=lang;refresh();assert.equal(status.textContent,opaque);}
 }
 const canvas=document.createElement('canvas');status.replaceChildren(canvas);refresh();
 assert.equal(status.firstElementChild,canvas);
 assert.equal(document.getElementById('receiptPrice').value,'12.50');
 assert.equal(document.getElementById('receiptDate').value,'2026-12-01');
});
