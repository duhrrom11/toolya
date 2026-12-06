import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {mountLocalizedFileControls} from '../../shared/toolya/i18n/file-control.mjs';
import {applyEstateLocale} from '../../shared/toolya/i18n/estate-dom.mjs';

test('pet diary file hints follow locale and leave native file controls and names untouched',async()=>{
 const html=await readFile(new URL('../../tools/pet-health/index.html',import.meta.url),'utf8');
 const {document,window}=parseHTML(html);
 const id='petPhotoInput',input=document.getElementById(id);
 assert.equal(input.getAttribute('type'),'file');
 assert.equal(input.getAttribute('accept'),'image/*');
 assert.ok(document.querySelector('label[for="'+id+'"]'));
 let files=[];
 Object.defineProperty(input,'files',{get:()=>files,configurable:true});
 let locale='en';
 mountLocalizedFileControls(document,()=>locale);
 mountLocalizedFileControls(document,()=>locale);
 const host=input.closest('[data-toolya-file-control]');
 assert.equal(host.querySelectorAll('.ty-local-file-button').length,1);
 assert.equal(host.querySelector('.ty-local-file-button').textContent,'Choose file');
 assert.equal(host.querySelector('.ty-local-file-name').textContent,'No file selected');
 files=[{name:'Meine private Datei.jpg'}];
 input.dispatchEvent(new window.Event('change'));
 assert.equal(host.querySelector('.ty-local-file-name').textContent,'Meine private Datei.jpg');
 locale='de';
 document.dispatchEvent(new window.Event('toolya:locale-change'));
 assert.equal(host.querySelector('.ty-local-file-button').textContent,'Datei auswählen');
 assert.equal(host.querySelector('.ty-local-file-name').textContent,'Meine private Datei.jpg');
 files=[];
 input.dispatchEvent(new window.Event('toolya:file-selection-reset'));
 assert.equal(host.querySelector('.ty-local-file-name').textContent,'Keine Datei ausgewählt');
 assert.equal(document.getElementById(id),input);
});

test('additional file controls keep their native input, browser filters and reset handler',async()=>{
 const tools={car:['carPhotoInput','carPapersInput','eventReceiptInput'],loans:['itemPhotoInput'],meters:['meterPhotoInput'],parking:['parkPhotoInput']};
 for(const [tool,ids] of Object.entries(tools)){
  const html=await readFile(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
  const {document}=parseHTML(html);
  mountLocalizedFileControls(document,()=>'en');
  for(const id of ids){
   const input=document.getElementById(id);
   const host=input.closest('[data-toolya-file-ready]');
   assert.ok(host,tool+' '+id);
   assert.equal(input.getAttribute('type'),'file');
   assert.equal(input.getAttribute('accept'),'image/*');
   assert.equal(host.querySelector('.ty-local-file-button').textContent,'Choose file');
   assert.equal(host.querySelector('.ty-local-file-name').textContent,'No file selected');
   assert.ok(html.includes("document.getElementById('"+id+"').dispatchEvent(new Event('toolya:file-selection-reset'))"));
  }
 }
});

test('moving, roommates and plant file fields are localized without replacing the input',async()=>{
 const fixtures=[['moving','boxPhotoInput','image/*'],['moving','boxCsvFile','.csv,text/csv'],['housemates','receiptPhotoInput','image/*'],['plants','plantPhotoInput','image/*'],['plants','newGalleryPhoto','image/*']];
 for(const [tool,id,accept] of fixtures){
  const html=await readFile(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
  const {document,window}=parseHTML(html);
  const input=document.getElementById(id);
  let locale='de';
  mountLocalizedFileControls(document,()=>locale);
  const host=input.closest('[data-toolya-file-ready]');
  assert.equal(host.querySelector('.ty-local-file-button').textContent,'Datei auswählen');
  locale='en';
  document.dispatchEvent(new window.Event('toolya:locale-change'));
  assert.equal(host.querySelector('.ty-local-file-button').textContent,'Choose file');
  assert.equal(host.querySelector('.ty-local-file-name').textContent,'No file selected');
  assert.equal(document.getElementById(id),input);
  assert.equal(input.getAttribute('accept'),accept);
 }
});

test('estate and admin file fields repaint on their own locale events and preserve file types',async()=>{
 const fixtures=[['tools/estate/index.html','entry-file','image/*,.pdf,.txt,.doc,.docx','estate'],['tools/estate/index.html','import-backup','application/json,.json','estate'],['tools/estate/handover.html','publicKeyFile','.json,application/json','estate'],['tools/estate/handover.html','privateKeyFile','.json,application/json','estate'],['tools/estate/handover.html','estateFile','.json,application/json','estate'],['admin-stats-dashboard/wishlist-finder.html','file','.csv,.json,text/csv,application/json','admin']];
 for(const [path,id,accept,family] of fixtures){
  const html=await readFile(new URL('../../'+path,import.meta.url),'utf8');
  const {document,window}=parseHTML(html);
  const input=document.getElementById(id);
  let locale='de';
  const offline=path.endsWith('/handover.html');
  if(offline)applyEstateLocale(document,locale);
  else mountLocalizedFileControls(document,() => locale);
  const host=input.closest('[data-toolya-file-ready]');
  locale='en';
  if(offline)applyEstateLocale(document,locale);
  else document.dispatchEvent(new window.Event('toolya:'+family+'-locale-change'));
  assert.equal(host.querySelector('.ty-local-file-button').textContent,'Choose file');
  assert.equal(host.querySelector('.ty-local-file-name').textContent,'No file selected');
  assert.equal(host.querySelector('input'),input);
  assert.equal(input.getAttribute('accept'),accept);
 }
});

test('budget receipt picker keeps multiple selection and shows an English selection count',async()=>{
 const html=await readFile(new URL('../../tools/budget/index.html',import.meta.url),'utf8');
 const {document,window}=parseHTML(html);
 const input=document.getElementById('receiptPhotoInput');
 assert.equal(input.hasAttribute('multiple'),true);
 assert.equal(input.getAttribute('onchange'),'loadPhotosToCanvas(event)');
 let files=[];
 Object.defineProperty(input,'files',{get:()=>files,configurable:true});
 mountLocalizedFileControls(document,()=>'en');
 const host=input.closest('[data-toolya-file-ready]');
 assert.equal(host.querySelector('.ty-local-file-button').textContent,'Choose files');
 assert.equal(host.querySelector('.ty-local-file-name').textContent,'No files selected');
 files=[{name:'Preis.png'},{name:'Beleg.jpg'}];
 input.dispatchEvent(new window.Event('change'));
 assert.equal(host.querySelector('.ty-local-file-name').textContent,'2 files selected');
 files=[];
 input.dispatchEvent(new window.Event('toolya:file-selection-reset'));
 assert.equal(host.querySelector('.ty-local-file-name').textContent,'No files selected');
 assert.equal(document.getElementById('receiptPhotoInput'),input);
});

test('refreshing the offline handover locale is idempotent under the DOM observer',async()=>{
 const html=await readFile(new URL('../../tools/estate/handover.html',import.meta.url),'utf8');
 const {document,window}=parseHTML(html);
 applyEstateLocale(document,'en');
 const caption=document.querySelector('[data-toolya-handover-file] .ty-local-file-button');
 assert.equal(caption.textContent,'Choose file');
 const original=caption.firstChild;
 const seen=[];
 const observer=new window.MutationObserver(records=>seen.push(...records));
 observer.observe(caption,{characterData:true,childList:true,subtree:true});
 applyEstateLocale(document,'en');
 await Promise.resolve();
 observer.disconnect();
 assert.equal(caption.firstChild,original);
 assert.equal(seen.length,0);
});
