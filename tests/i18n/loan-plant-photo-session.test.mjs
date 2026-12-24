import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const source=tool=>readFileSync(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
const range=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start);return s.slice(start,end);};
const file=name=>({name});
function fixture(tool,{deferModule=false,photo=true}={}){
 const loan=tool==='loans',prefix=loan?'loans':'plants',s=source(tool);
 const ids=loan?['itemInventorySelect','itemPersonSelect','itemCustomPerson','itemDate','itemReturnDate','itemDeposit','itemNote','itemPhotoInput']:
 ['plantName','plantSpecies','plantLocation','plantLight','plantPotSize','plantLastWatered','plantLastFertilized','plantPropagation','plantPropDate','plantNote','plantPhotoInput','plantInterval','plantWaterMl','plantFeedDays','plantFertilizer','plantSoil','plantNutrients','plantManualCare','plants-search','companionAlertBox','galleryPlantId','newGalleryPhoto'];
 const fields=Object.fromEntries(ids.map(id=>[id,{value:'',files:[],dataset:{},selectedOptions:[],dispatchEvent(){},classList:{add(){}}}]));
 if(loan){fields.itemInventorySelect.value='Private tool';fields.itemPersonSelect.value='Private contact';fields.itemDate.value='2026-12-21';}
 else{fields.plantName.value='Private plant';fields.plantInterval.value='7';fields.plantLastWatered.value='2026-12-21';fields.galleryPlantId.value='42';}
 if(photo){fields[loan?'itemPhotoInput':'plantPhotoInput'].files=[file('original.jpg')];if(!loan)fields.newGalleryPhoto.files=[file('gallery.jpg')];}
 const controller={ready:true,revision:7,sessionGeneration:1},writes=[],reads=[],pending=[],alerts=[],notices=[];
 let releaseCare,confirmSave,rendered=0;
 const careCore={calculateCarePlan:()=>null,resolveCarePlant:()=>null};
 const c={window:{toolyaNotice:(...args)=>notices.push(args)},[prefix+'CloudReady']:true,[prefix+'CloudController']:controller,[prefix+'CloudUserId']:'A',
  document:{getElementById:id=>fields[id]},getData:()=>loan?{items:[]}:{plants:[{id:42,name:'Other',photo:'data:image/jpeg;base64,QQ=='}]},
  saveData:data=>{writes.push({user:c[prefix+'CloudUserId'],data:structuredClone(data)});return new Promise(resolve=>confirmSave=resolve);},
  compressImage:(f,callback)=>{reads.push(f.name);pending.push(()=>callback('image:'+f.name));},
  careModule:deferModule?new Promise(resolve=>releaseCare=()=>resolve(careCore)):Promise.resolve(careCore),
  careForm:()=>({species:fields.plantSpecies.value,setting:'indoor'}),readWateringInterval:()=>7,readManualCare:()=>({interval:7,waterMl:150}),
  careText:de=>de,careToday:()=>'2026-12-21',isValidCalendarDate:()=>true,makeCatalogueNote:()=>null,
  calculateWaterAmount(){},loadLocationDropdown(){},loadDropdowns(){},renderApp:()=>rendered++,renderGalleryGrid:()=>rendered++,
  alert:m=>alerts.push(m),console,Event:class{},setTimeout:(fn,ms)=>setTimeout(fn,ms).unref(),clearTimeout};
 const script=loan?range(s,'function loanLocalToday(', 'function parseLoanCalendarDay(')+range(s,s.includes('function captureLoanSaveSession()')?'function captureLoanSaveSession()':'async function saveItem()','function compressImage(')+range(s,'async function storeData(','async function setStatus('):
 range(s,s.includes('function capturePlantSaveSession()')?'function capturePlantSaveSession()':'async function addGalleryPhoto()','let plantsCloudReady=')+
 range(s,'async function savePlant()','function compressImage(')+range(s,'async function storePlant(','async function waterPlant(');
 c.toolyaNumberInput=numberInputFor(c);
 const api=runInNewContext(script+(loan?'\n({save:saveItem})':'\n({save:savePlant,gallery:addGalleryPhoto})'),c);
 function change(kind){
  if(kind==='account'){c[prefix+'CloudUserId']='B';c[prefix+'CloudController']={...controller};}
  if(kind==='reauth')controller.sessionGeneration++;
  if(kind==='revision')controller.revision++;
  if(kind==='invalidated'){controller.ready=false;c[prefix+'CloudReady']=false;}
 }
 return {api,c,fields,writes,reads,alerts,notices,change,finishCare:()=>releaseCare(),finishImage:()=>{assert.ok(pending.length);pending.shift()();},finishSave:ok=>{if(ok)controller.revision++;confirmSave(ok);},rendered:()=>rendered};
}
for(const kind of ['account','reauth','revision','invalidated']){
 test('loan photo never writes after '+kind,async()=>{
  const f=fixture('loans');const work=f.api.save();f.change(kind);f.finishImage();await flush();assert.equal(f.writes.length,0);await work;assert.equal(f.rendered(),0);
 });
 test('plant photo never writes after '+kind,async()=>{
  const f=fixture('plants');const work=f.api.save();await flush();assert.deepEqual(f.reads,['original.jpg']);f.change(kind);f.finishImage();await flush();assert.equal(f.writes.length,0);await work;assert.equal(f.rendered(),0);
 });
 test('gallery never writes into equal plant ID after '+kind,async()=>{
  const f=fixture('plants');const work=f.api.gallery();f.change(kind);f.finishImage();await flush();assert.equal(f.writes.length,0);await work;assert.equal(f.rendered(),0);
 });
 test('plant care module completion never mixes forms or reads a photo after '+kind,async()=>{
  const f=fixture('plants',{deferModule:true});const work=f.api.save();f.change(kind);f.finishCare();await flush();assert.deepEqual(f.reads,[]);assert.equal(f.writes.length,0);await work;
 });
}
test('plant save uses original photo and entire care draft before module resolution',async()=>{
 const f=fixture('plants',{deferModule:true});const work=f.api.save();f.fields.plantPhotoInput.files=[file('changed.jpg')];f.fields.plantNote.value='changed';f.finishCare();await flush();assert.deepEqual(f.reads,['original.jpg']);f.finishImage();await flush();assert.equal(f.writes[0].data.plants.at(-1).note,'');assert.equal(f.writes[0].data.plants.at(-1).photo,'image:original.jpg');f.finishSave(true);await work;assert.equal(f.rendered(),1);
});
test('successful gallery keeps original photo and appends exactly once',async()=>{
 const f=fixture('plants');const work=f.api.gallery();f.finishImage();await flush();assert.deepEqual(f.writes[0].data.plants[0].galleryPhotos,['data:image/jpeg;base64,QQ==','image:gallery.jpg']);f.finishSave(true);await work;await flush();assert.equal(f.rendered(),1);
});
for(const tool of ['loans','plants']){
 for(const kind of ['account','reauth','unconfirmed']){
  test(tool+' does not clear form or render on '+kind+' during write confirmation',async()=>{
   const f=fixture(tool,{photo:false});const work=f.api.save();await flush();assert.equal(f.writes.length,1);if(kind!=='unconfirmed')f.change(kind);f.finishSave(kind!=='unconfirmed');await work;assert.equal(f.rendered(),0);assert.equal(f.fields[tool==='loans'?'itemInventorySelect':'plantName'].value,tool==='loans'?'Private tool':'Private plant');
  });
 }
}
test('gallery confirmation from old session never resets or renders current gallery',async()=>{
 const f=fixture('plants');const work=f.api.gallery();f.finishImage();await flush();assert.equal(f.writes.length,1);f.change('reauth');f.fields.newGalleryPhoto.value='new file';f.finishSave(true);await work;await flush();assert.equal(f.rendered(),0);assert.equal(f.fields.newGalleryPhoto.value,'new file');
});
test('successful loan saves selected photo and renders only after confirmed write',async()=>{
 const f=fixture('loans');const work=f.api.save();f.finishImage();await flush();assert.equal(f.rendered(),0);assert.equal(f.writes[0].data.items[0].photo,'image:original.jpg');f.finishSave(true);await work;assert.equal(f.rendered(),1);
});
