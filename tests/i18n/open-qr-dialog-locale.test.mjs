import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {applyToolInterfaceLocale} from '../../shared/toolya/i18n/interface.mjs';

const read = tool=>readFileSync(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');

test('moving QR heading localizes its owned prefix without changing the box name or code',()=>{
 const source=read('moving');
 const markup=source.match(/<h3 id="qrModalTitle"[^>]*>.*?<\/h3>\s*<div id="qrcode"[^>]*><\/div>/s)?.[0];
 assert.ok(markup);
 const {document}=parseHTML('<html lang="de"><head><title>Umzugskisten und Inventarliste | Toolya</title></head><body>'+markup+'<p id="qrLinkInfo">https://toolya.app/tools/moving/?box=7</p></body></html>');
 const name=document.getElementById('qrBoxName'),qr=document.getElementById('qrcode'),canvas=document.createElement('canvas');
 name.textContent='Privat <Öl> Löschen';
 qr.appendChild(canvas);
 for(const lang of ['de','en','de']){
  applyToolInterfaceLocale(document,'moving',lang);
  assert.equal(document.getElementById('qrModalTitle').textContent,(lang==='en'?'QR code for: ':'QR-Code für: ')+name.textContent);
  assert.equal(name.textContent,'Privat <Öl> Löschen');
  assert.equal(name.getAttribute('translate'),'no');
  assert.equal(qr.getAttribute('aria-labelledby'),'qrModalTitle');
  assert.equal(qr.firstElementChild,canvas);
  assert.equal(document.getElementById('qrLinkInfo').textContent,'https://toolya.app/tools/moving/?box=7');
 }
 assert.ok(source.includes("document.getElementById('qrBoxName').textContent = name;"));
 assert.ok(source.includes('text: deepLinkUrl,'));
 assert.match(source,/function closeQrModal\(\)[\s\S]*?getElementById\('qrBoxName'\)\.textContent = '';/);
});

test('budget QR creation error follows locale without replacing successful QR or private fields',()=>{
 const source=read('budget');
 const start=source.indexOf('let budgetStickerDisplaySnapshot = null;');
 const end=source.indexOf('async function openQRModal(id)',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<div id="qrModal"><span id="stickerTitle"></span><span id="stickerStoreDate"></span><span id="stickerSN"></span><span id="stickerWarranty"></span><div id="qrcode"><span data-budget-qr-error></span></div></div>');
 const window={__toolyaUILocale:'de'};
 const render=runInNewContext(source.slice(start,end)+"\nbudgetStickerDisplaySnapshot={title:'Privat <Öl>',date:'2026-11-22',store:'Privat',serial:'SN-7',warrantyMonths:12};refreshBudgetStickerLabels",{document,window,displayReceiptDate:date=>date,parseReceiptDate:date=>new Date(date+'T00:00:00Z'),addWarrantyMonths:()=>new Date('2027-11-22T00:00:00Z')});
 const qr=document.getElementById('qrcode'),error=qr.firstElementChild;
 for(const lang of ['de','en','de']){
  window.__toolyaUILocale=lang;render();
  assert.equal(error.textContent,lang==='en'?'Could not create the QR code.':'QR-Code konnte nicht erstellt werden.');
  assert.equal(qr.firstElementChild,error);
  assert.equal(document.getElementById('stickerTitle').textContent,'Privat <Öl>');
  assert.equal(document.getElementById('stickerSN').textContent,'S/N: SN-7');
 }
 const canvas=document.createElement('canvas');qr.replaceChildren(canvas);
 window.__toolyaUILocale='en';render();
 assert.equal(qr.firstElementChild,canvas);
 qr.replaceChildren(error);
 document.getElementById('qrModal').classList.add('hidden');render();
 assert.equal(error.textContent,'QR-Code konnte nicht erstellt werden.');
 assert.match(source,/qrError.setAttribute\('data-budget-qr-error', ''\);\s*qrContainer.replaceChildren\(qrError\);\s*refreshBudgetStickerLabels\(\);/);
});
