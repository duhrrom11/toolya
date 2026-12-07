import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/car/index.html',import.meta.url),'utf8');
function fixture({photo=false,papers=false,locale='de'}={}){
 const fields=Object.fromEntries(['carName','carPlate','carKm','carInsurance','carEmergency','carPhotoInput','carPapersInput','carSaveVehicle','eventCarSelect','tireCarSelect','filterCarSelect'].map(id=>[id,{value:'',files:[],disabled:false,options:[{value:''},{value:'42'}],dispatchEvent(){}}]));
 fields.carName.value='Private vehicle';fields.carPlate.value='Private plate';fields.eventCarSelect.value='42';
 if(photo)fields.carPhotoInput.files=[{name:'photo.jpg'}];
 if(papers)fields.carPapersInput.files=[{name:'papers.jpg'}];
 let resolveSave,rendered=0,loads=0;const pending=new Promise(r=>resolveSave=r),images=[],writes=[],alerts=[];
 const controller={ready:true};
 const start=source.indexOf('        let carSaveBusy=false;'),end=source.indexOf('        async function updateCarKm',start);
 assert.ok(start>=0&&end>start);
 const api=new Function('document','getData','saveData','compressImage','alert','loadCarDropdowns','renderApp','controller','window','setTimeout','clearTimeout','Event',
 "let carDetailMutationBusy=false,carEventSaveInProgress=false;let toolyaCloudReady=true,toolyaCloudUserId='fixture',toolyaCloudController=controller;"+source.slice(start,end)+"return {saveCar,busy:()=>carSaveBusy,changeOwner:()=>{toolyaCloudUserId='other';toolyaCloudController={ready:true}}};"
 )({getElementById:id=>fields[id]},()=>({cars:[],events:[],tires:[]}),async data=>{writes.push(structuredClone(data));return pending},(file,done,fail)=>images.push({file,done,fail}),m=>alerts.push(m),()=>{loads++;fields.eventCarSelect.value=''},()=>rendered++,controller,{__toolyaUILocale:locale},()=>1,()=>{},class {});
 return {...api,fields,images,writes,alerts,resolveSave,rendered:()=>rendered,loads:()=>loads};
}
test('vehicle save blocks duplicate clicks and captures both original files',async()=>{
 const f=fixture({photo:true,papers:true}),p=f.saveCar();await f.saveCar();assert.equal(f.images.length,1);assert.equal(f.fields.carSaveVehicle.disabled,true);
 f.fields.carPapersInput.files=[{name:'new.jpg'}];f.images[0].done('photo');await Promise.resolve();assert.equal(f.images[1].file.name,'papers.jpg');f.images[1].done('papers');await Promise.resolve();assert.equal(f.writes.length,1);f.resolveSave(true);await p;
 assert.equal(f.writes[0].cars[0].papers,'papers');assert.equal(f.fields.carPapersInput.files[0].name,'new.jpg');assert.equal(f.fields.carName.value,'Private vehicle');assert.equal(f.busy(),false);assert.equal(f.fields.eventCarSelect.value,'42');
});
for(const locale of ['de','en'])test('vehicle image rejection unlocks without writing ('+locale+')',async()=>{
 const f=fixture({photo:true,locale}),p=f.saveCar();f.images[0].fail(Error('bad image'));await p;
 assert.equal(f.writes.length,0);assert.equal(f.busy(),false);assert.equal(f.fields.carSaveVehicle.disabled,false);assert.equal(f.alerts[0],locale==='en'?'The image could not be processed. Nothing was saved.':'Bild konnte nicht verarbeitet werden. Nichts gespeichert.');
});
test('vehicle session switch during image processing blocks write',async()=>{
 const f=fixture({photo:true}),p=f.saveCar();f.changeOwner();f.images[0].done('photo');await p;assert.equal(f.writes.length,0);assert.equal(f.busy(),false);
});
test('vehicle save preserves new form draft and dropdown selection',async()=>{
 const f=fixture(),p=f.saveCar();f.fields.carName.value='New draft';f.resolveSave(true);await p;assert.equal(f.fields.carName.value,'New draft');assert.equal(f.fields.eventCarSelect.value,'42');assert.equal(f.rendered(),1);
});
test('vehicle unconfirmed save preserves form and unlocks',async()=>{
 const f=fixture(),p=f.saveCar();f.resolveSave(false);await p;assert.equal(f.fields.carName.value,'Private vehicle');assert.equal(f.rendered(),0);assert.equal(f.fields.carSaveVehicle.disabled,false);
});
test('vehicle late confirmation after account switch does not reset or render',async()=>{
 const f=fixture(),p=f.saveCar();f.changeOwner();f.resolveSave(true);await p;assert.equal(f.fields.carName.value,'Private vehicle');assert.equal(f.rendered(),0);assert.equal(f.busy(),false);
});
