import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {mountLocalizedFileControls} from '../../shared/toolya/i18n/file-control.mjs';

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
