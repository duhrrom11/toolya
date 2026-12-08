import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {applyToolInterfaceLocale} from '../../shared/toolya/i18n/interface.mjs';

const read = tool=>readFileSync(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');

test('open plant QR updates accessible language without redrawing or changing private name',()=>{
 const source=read('plants');
 const start=source.indexOf('function refreshOpenPlantQrLocale()');
 const end=source.indexOf('function closeQrModal()',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<html><body><h3 id="qrTitle"></h3><div id="qrcode"><canvas role="img" width="160" height="160"></canvas></div></body></html>');
 const name='Privat <Gießen> Öl';
 document.getElementById('qrTitle').textContent=name;
 const canvas=document.querySelector('canvas'),window={__toolyaUILocale:'de'};
 const refresh=runInNewContext(source.slice(start,end)+'\nrefreshOpenPlantQrLocale',{document,window,careText:(de,en)=>window.__toolyaUILocale==='en'?en:de});
 for(const lang of ['de','en','de']){
  window.__toolyaUILocale=lang;refresh();
  assert.equal(canvas.getAttribute('aria-label'),(lang==='en'?'QR code for ':'QR-Code für ')+name);
  assert.equal(document.querySelector('canvas'),canvas);
  assert.equal(canvas.getAttribute('width'),'160');
  assert.equal(document.getElementById('qrTitle').textContent,name);
 }
 const handler=source.slice(source.indexOf("document.addEventListener('toolya:locale-change'"),source.indexOf('const mischkulturDb'));
 assert.match(handler,/if \(plantsCloudReady && qrModal && !qrModal.classList.contains\('hidden'\)\) refreshOpenPlantQrLocale\(\)/);
 const render=source.slice(source.indexOf('async function showQrCode(name, interval)'),start);
 assert.ok(render.indexOf('await generator.toCanvas')<render.indexOf("canvas.setAttribute('aria-label'"));
 assert.ok(render.includes('Pflanze: ${name} | Gießen: alle ${interval}T'));
});

test('loan QR has reversible accessible copy and stable private payload',()=>{
 const source=read('loans');
 const markup=source.match(/<div id="qrcode"[^>]*><\/div>/)?.[0];
 assert.ok(markup);
 const {document}=parseHTML('<html lang="de"><head><title>Verliehene Gegenstände verwalten | Toolya</title></head><body>'+markup+'</body></html>');
 const qr=document.getElementById('qrcode'),canvas=document.createElement('canvas');
 qr.appendChild(canvas);
 for(const lang of ['de','en','de']){
  applyToolInterfaceLocale(document,'loans',lang);
  assert.equal(qr.getAttribute('role'),'img');
  assert.equal(qr.getAttribute('aria-label'),lang==='en'?'QR code for loan record':'QR-Code für Verleiheintrag');
  assert.equal(qr.firstElementChild,canvas);
 }
 assert.ok(source.includes('text: "Gegenstand: " + title + " | Verliehen an: " + person'));
 assert.ok(source.includes("aria-label=\"\${label('GPS-Tracker öffnen','Open GPS tracker')}\""));
});
