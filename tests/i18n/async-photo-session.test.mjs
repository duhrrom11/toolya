import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
const source=tool=>readFileSync(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
const range=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start);return s.slice(start,end);};
const file=name=>({name});
function fixture(tool,{gps=false,withPhoto=true,selected=true}={}){
 const parking=tool==='parking',prefix=parking?'parking':'pet',panelKey=parking?'toolyaParkingConnect':'toolyaPetConnect';
 const ids=parking?['parkDesc','parkSector','parkCost','parkPhotoInput','saveParkingGpsBtn','parkingGpsFeedback']:
 ['petName','petSpecies','petChip','petFood','petAllergies','petVetName','petVetTel','petVetEmail','petVetAddress','petTasso','petPhotoInput','petPassportInput','eventPetSelect','eventType','eventDate','eventTitle','eventCost','eventWeight','eventExpiryDate','eventFollowUpDate','eventReceiptInput'];
 const fields=Object.fromEntries(ids.map(id=>[id,{value:'',files:[],disabled:false,textContent:'',dispatchEvent(){}}]));
 if(parking){fields.parkDesc.value='Private parking';fields.parkCost.value='4';}
 else{fields.petName.value='Private pet';fields.eventTitle.value='Private receipt';fields.eventPetSelect.value='42';fields.eventDate.value='2026-12-21';}
 const input=parking?'parkPhotoInput':'petPhotoInput';
 if(withPhoto){fields[input].files=[file('original.jpg')];if(!parking){fields.petPassportInput.files=[file('passport.jpg')];fields.eventReceiptInput.files=[file('receipt.jpg')];}}
 const writes=[],transfers=[],alerts=[],reads=[],pending=[],button={disabled:false};
 let gpsOk,gpsFail,confirmSave,rendered=0;
 const controller={ready:true,revision:7,sessionGeneration:1};
 const panel={selected,refresh(){},transfer:id=>transfers.push(id)};
 const c={window:{[panelKey]:panel},[prefix+'CloudReady']:true,[prefix+'CloudController']:controller,[prefix+'CloudUserId']:'A',
  document:{getElementById:id=>fields[id],querySelector:()=>button},
  navigator:{geolocation:{getCurrentPosition(ok,fail){gpsOk=ok;gpsFail=fail;}}},
  getData:()=>parking?{sessions:[]}:{pets:[{id:42,name:'Existing'}],events:[],meds:[]},
  saveData:data=>{writes.push({user:c[prefix+'CloudUserId'],data:structuredClone(data)});return new Promise(resolve=>confirmSave=resolve);},
  petImage:f=>{if(!f)return Promise.resolve('');reads.push(f.name);return new Promise(resolve=>pending.push(()=>resolve('image:'+f.name)));},
  FileReader:class{readAsDataURL(f){reads.push(f.name);pending.push(()=>{this.result='image:'+f.name;this.onload();});}},
  currentGps:null,alert:m=>alerts.push(m),console,Event:class{},renderParkingList:()=>rendered++,renderApp:()=>rendered++,loadPetDropdowns:()=>{}};
 const s=source(tool);
 const script=parking?range(s,'let parkingSaveInProgress=false;','async function deleteSession'):
 // The original implementation starts at savePet; include the optional guard helper when present.
 range(s,s.includes('function capturePetSaveSession()')?'function capturePetSaveSession()':'async function savePet()','function compressImage(')+
 range(s,'let petEventSaveInProgress=false;','async function deleteEvent');
 c.toolyaNumberInput=numberInputFor(c);
 const api=runInNewContext(script+(parking?'\n({save:saveParkingSession,busy:()=>parkingSaveInProgress})':'\n({save:savePet,event:saveEvent,busy:()=>petEventSaveInProgress})'),c);
 function change(kind){
  if(kind==='account'){c[prefix+'CloudUserId']='B';c[prefix+'CloudController']={...controller};}
  if(kind==='reauth')controller.sessionGeneration++;
  if(kind==='revision')controller.revision++;
  if(kind==='invalidated'){controller.ready=false;c[prefix+'CloudReady']=false;}
 }
 return {c,api,fields,writes,reads,transfers,alerts,button,panel,change,finishImage:()=>{assert.ok(pending.length);pending.shift()();},gpsOk:()=>gpsOk({coords:{latitude:49,longitude:6}}),gpsFail:()=>gpsFail({code:1}),finishSave:ok=>{if(ok)controller.revision++;confirmSave(ok);},rendered:()=>rendered};
}
for(const kind of ['account','reauth','revision','invalidated']){
 test('parking required GPS ignores late success after '+kind,async()=>{
  const f=fixture('parking');f.api.save(true);f.change(kind);f.gpsOk();await flush();
  assert.equal(f.reads.length,0);assert.equal(f.writes.length,0);assert.equal(f.c.currentGps,null);assert.equal(f.button.disabled,false);
 });
 test('parking photo never writes after '+kind,async()=>{
  const f=fixture('parking');f.api.save();f.change(kind);f.finishImage();await flush();
  assert.equal(f.writes.length,0);assert.equal(f.rendered(),0);assert.equal(f.transfers.length,0);assert.equal(f.button.disabled,false);
 });
 test('pet profile does not process a second file or write after '+kind,async()=>{
  const f=fixture('pet-health');const save=f.api.save();f.change(kind);f.finishImage();await flush();
  assert.deepEqual(f.reads,['original.jpg']);await save;assert.equal(f.writes.length,0);assert.equal(f.rendered(),0);assert.equal(f.button.disabled,false);
 });
 test('pet receipt never writes after '+kind,async()=>{
  const f=fixture('pet-health');const save=f.api.event();f.change(kind);f.finishImage();await flush();
  assert.equal(f.writes.length,0);await save;assert.equal(f.transfers.length,0);assert.equal(f.button.disabled,false);
 });
}
test('parking required GPS snapshots selected file and expense consent before acquisition',async()=>{
 const f=fixture('parking');f.api.save(true);f.fields.parkPhotoInput.files=[file('changed.jpg')];f.panel.selected=false;f.gpsOk();assert.deepEqual(f.reads,['original.jpg']);f.finishImage();await flush();
 assert.equal(f.writes[0].data.sessions[0].photo,'image:original.jpg');
 assert.deepEqual(f.writes[0].data.sessions[0].gps,{lat:49,lng:6});
 f.finishSave(true);await flush();assert.deepEqual(f.transfers,[f.writes[0].data.sessions[0].id]);assert.equal(f.button.disabled,false);
});
test('pet profile snapshots both files, suppresses duplicate submission and preserves successful save',async()=>{
 const f=fixture('pet-health');const first=f.api.save();const duplicate=f.api.save();f.fields.petPassportInput.files=[file('changed.jpg')];f.finishImage();await flush();
 assert.deepEqual(f.reads,['original.jpg','passport.jpg']);f.finishImage();await flush();assert.equal(f.writes.length,1);const pet=f.writes[0].data.pets.at(-1);assert.equal(pet.photo,'image:original.jpg');assert.equal(pet.passport,'image:passport.jpg');f.finishSave(true);await Promise.all([first,duplicate]);assert.equal(f.rendered(),1);assert.equal(f.button.disabled,false);
});
test('pet receipt transfers only captured selection after confirmed save',async()=>{
 const f=fixture('pet-health');const save=f.api.event();f.panel.selected=false;f.finishImage();await flush();assert.equal(f.writes.length,1);f.finishSave(true);await save;assert.deepEqual(f.transfers,[f.writes[0].data.events[0].id]);
});
for(const tool of ['parking','pet-health']){
 for(const mode of ['owner','reauth','unconfirmed','panel']){
  test(tool+' ignores superseded completion or replacement Connect panel: '+mode,async()=>{
   const f=fixture(tool,{withPhoto:false});if(tool==='parking')f.api.save();else f.api.event();
   await flush();assert.equal(f.writes.length,1);
   const id=tool==='parking'?'parkDesc':'eventTitle',value=f.fields[id].value;
   if(mode==='owner')f.change('account');if(mode==='reauth')f.change('reauth');
   if(mode==='panel')f.c.window[tool==='parking'?'toolyaParkingConnect':'toolyaPetConnect']={selected:true,refresh(){},transfer(){assert.fail('wrong panel')}};
   f.finishSave(mode!=='unconfirmed');await flush();assert.equal(f.transfers.length,0);
   if(mode!=='panel'){assert.equal(f.fields[id].value,value);assert.equal(f.rendered(),0);}
   assert.equal(f.button.disabled,false);
  });
 }
}
test('parking denial after switching accounts does not show old GPS error',async()=>{
 const f=fixture('parking');f.api.save(true);f.change('account');f.fields.parkingGpsFeedback.textContent='new account';f.gpsFail();await flush();assert.equal(f.fields.parkingGpsFeedback.textContent,'new account');assert.equal(f.button.disabled,false);
});

test('pet follow-up date is snapshotted before asynchronous receipt processing',async()=>{
 const f=fixture('pet-health',{selected:false});
 f.fields.eventType.value='Entwurmung';f.fields.eventFollowUpDate.value='2028-02-29';
 const saving=f.api.event();f.fields.eventFollowUpDate.value='2028-03-01';
 assert.equal(f.writes.length,0);f.finishImage();await flush();
 assert.equal(f.writes.length,1);const record=f.writes[0].data.events[0];
 assert.equal(record.followUpDate,'2028-02-29');assert.equal(record.receipt,'image:receipt.jpg');
 f.finishSave(true);await saving;assert.equal(f.transfers.length,0);
});
for(const [type,entered] of [['Entwurmung',''],['Tagebuch','2028-02-29']]){
 test('pet receipt never invents or carries over a follow-up: '+type,async()=>{
  const f=fixture('pet-health',{selected:false});f.fields.eventType.value=type;f.fields.eventFollowUpDate.value=entered;
  const saving=f.api.event();f.finishImage();await flush();
  assert.equal(f.writes.length,1);
  assert.equal(Object.hasOwn(f.writes[0].data.events[0],'followUpDate'),false);
  f.finishSave(true);await saving;assert.equal(f.fields.eventFollowUpDate.value,'');
 });
}
test('pet follow-up is not written after account switches during receipt processing',async()=>{
 const f=fixture('pet-health');f.fields.eventType.value='Entwurmung';f.fields.eventFollowUpDate.value='2028-02-29';
 const saving=f.api.event();f.change('account');f.fields.eventFollowUpDate.value='2028-03-01';
 f.finishImage();await saving;
 assert.equal(f.writes.length,0);assert.equal(f.transfers.length,0);assert.equal(f.rendered(),0);
 assert.equal(f.fields.eventFollowUpDate.value,'2028-03-01');assert.equal(f.button.disabled,false);
});
test('pet follow-up input survives a failed save with receipt',async()=>{
 const f=fixture('pet-health');f.fields.eventType.value='Entwurmung';f.fields.eventFollowUpDate.value='2028-02-29';
 const saving=f.api.event();f.finishImage();await flush();assert.equal(f.writes.length,1);
 f.finishSave(false);await saving;
 assert.equal(f.fields.eventFollowUpDate.value,'2028-02-29');assert.equal(f.transfers.length,0);
 assert.equal(f.rendered(),0);assert.equal(f.button.disabled,false);
});
test('pet follow-up confirmation cannot reset a different account input or transfer its receipt',async()=>{
 const f=fixture('pet-health');f.fields.eventType.value='Entwurmung';f.fields.eventFollowUpDate.value='2028-02-29';
 const saving=f.api.event();f.finishImage();await flush();assert.equal(f.writes.length,1);
 f.change('account');f.fields.eventFollowUpDate.value='2028-03-01';f.finishSave(true);await saving;
 assert.equal(f.fields.eventFollowUpDate.value,'2028-03-01');assert.equal(f.transfers.length,0);
 assert.equal(f.rendered(),0);assert.equal(f.button.disabled,false);
});
