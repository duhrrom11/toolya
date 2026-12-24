import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/meters/index.html',import.meta.url),'utf8');
function section(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);return source.slice(a,b);
}
function fixture({photo=false,readings=[]}={}){
 const fields=Object.fromEntries(['meterType','meterName','meterLocation','meterDate','meterValue','meterNote','meterExchangeCheck','meterPhotoInput','meterSaveReading'].map(id=>[id,{value:'',checked:false,disabled:false,files:[],dispatchEvent(){}}]));
 Object.assign(fields.meterType,{value:'Strom'});fields.meterName.value='Private Zählerbezeichnung';fields.meterLocation.value='Haupt';fields.meterDate.value='2026-12-07';fields.meterValue.value='123';fields.meterNote.value='Private Notiz';
 if(photo)fields.meterPhotoInput.files=[{name:'fixture.jpg'}];
 const writes=[],alerts=[];let finishSave,finishPhoto,rendered=0,confirmations=0,accept=true;
 const pending=new Promise(resolve=>{finishSave=resolve});
 const controller={ready:true,revision:7,sessionGeneration:1};
 const api=new Function('document','getData','saveData','compressImage','alert','confirm','renderApp','controller','setTimeout','clearTimeout','Event','window',
 "const toolyaNumberInput=globalThis.numberInputFor({document,alert,window});let metersCloudReady=true,metersCloudUserId='fixture',metersCloudController=controller;"+
 section('        let meterReadingBusy=false;','        function compressImage(')+
 section('        async function storeReadingRecord(','        async function deleteReading(')+
 "return {saveReading,changeOwner:()=>{metersCloudUserId='other';metersCloudController={ready:true}},invalidate:()=>{metersCloudReady=false;controller.ready=false},reauth:()=>controller.sessionGeneration++,revise:()=>controller.revision++,busy:()=>meterReadingBusy};"
 )({getElementById:id=>fields[id]},()=>({readings:structuredClone(readings),tarifs:{}}),async data=>{writes.push(structuredClone(data));return pending},(_,cb)=>{finishPhoto=cb},m=>alerts.push(m),()=>{confirmations++;return accept},()=>rendered++,controller,()=>1,()=>{},class {},{});
 return {...api,fields,writes,alerts,finishSave,finishPhoto:()=>finishPhoto('data:image/jpeg;base64,fixture'),rendered:()=>rendered,confirmations:()=>confirmations,deny:()=>{accept=false}};
}
test('meter save blocks duplicate clicks during photo and cloud processing',async()=>{
 const f=fixture({photo:true}),p=f.saveReading();await f.saveReading();assert.equal(f.writes.length,0);assert.equal(f.fields.meterSaveReading.disabled,true);
 f.finishPhoto();await Promise.resolve();await Promise.resolve();await f.saveReading();assert.equal(f.writes.length,1);assert.equal(f.writes[0].readings[0].name,'Private Zählerbezeichnung');assert.equal(f.writes[0].readings[0].note,'Private Notiz');f.finishSave(true);await p;
 assert.equal(f.busy(),false);assert.equal(f.fields.meterSaveReading.disabled,false);assert.equal(f.fields.meterValue.value,'');
});
test('meter save preserves newer input and photo after successful write',async()=>{
 const f=fixture(),p=f.saveReading();f.fields.meterValue.value='456';f.fields.meterNote.value='new draft';f.fields.meterPhotoInput.files=[{name:'new.jpg'}];f.finishSave(true);await p;
 assert.equal(f.fields.meterValue.value,'456');assert.equal(f.fields.meterNote.value,'new draft');assert.equal(f.fields.meterPhotoInput.files[0].name,'new.jpg');assert.equal(f.rendered(),1);
});
test('meter account change during photo prevents any write',async()=>{
 const f=fixture({photo:true}),p=f.saveReading();f.changeOwner();f.finishPhoto();await p;assert.equal(f.writes.length,0);assert.equal(f.busy(),false);assert.equal(f.fields.meterValue.value,'123');
});
test('meter account change during cloud confirmation does not reset or render',async()=>{
 const f=fixture(),p=f.saveReading();f.changeOwner();f.finishSave(true);await p;assert.equal(f.rendered(),0);assert.equal(f.fields.meterValue.value,'123');assert.equal(f.busy(),false);
});
test('meter unconfirmed write preserves draft and releases action',async()=>{
 const f=fixture(),p=f.saveReading();f.finishSave(false);await p;assert.equal(f.fields.meterValue.value,'123');assert.equal(f.rendered(),0);assert.equal(f.fields.meterSaveReading.disabled,false);
});
test('meter invalid input releases action without saving',async()=>{
 const f=fixture();f.fields.meterValue.value='-1';await f.saveReading();assert.equal(f.writes.length,0);assert.equal(f.alerts.length,1);assert.equal(f.busy(),false);
});

for(const change of ['reauth','revise']){
 test('meter photo must not save after '+change,async()=>{
  const f=fixture({photo:true}),work=f.saveReading();f[change]();f.finishPhoto();await new Promise(r=>setImmediate(r));
  assert.equal(f.writes.length,0);await work;assert.equal(f.busy(),false);assert.equal(f.fields.meterValue.value,'123');
 });
}
test('meter late confirmation after same-account reauth preserves draft and does not render',async()=>{
 const f=fixture(),work=f.saveReading();f.reauth();f.finishSave(true);await work;assert.equal(f.rendered(),0);assert.equal(f.fields.meterValue.value,'123');
});
test('meter confirmed revision advance is allowed after successful write',async()=>{
 const f=fixture(),work=f.saveReading();f.revise();f.finishSave(true);await work;assert.equal(f.rendered(),1);assert.equal(f.fields.meterValue.value,'');
});
