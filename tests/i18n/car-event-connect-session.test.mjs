import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/car/index.html',import.meta.url),'utf8');
function section(a,b){const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end)}
function fixture({photo=true,selected=true}={}){
 const fields=Object.fromEntries(['eventCarSelect','eventType','eventDate','eventTitle','eventCost','eventTread','eventKm','eventLitres','eventReceiptInput'].map(id=>[id,{value:'',files:[],dispatchEvent(){}}]));
 Object.assign(fields.eventCarSelect,{value:'42'});fields.eventType.value='Wartung';fields.eventDate.value='2026-12-07';fields.eventTitle.value='Private event';fields.eventCost.value='12';
 if(photo)fields.eventReceiptInput.files=[{name:'fixture.jpg'}];
 const button={disabled:false},writes=[],transfers=[],alerts=[];let finishImage,finishSave,rendered=0;
 const pending=new Promise(r=>finishSave=r),controller={ready:true};
 const panel={selected,refresh(){},async transferEvent(id){transfers.push(id)}};
 const api=new Function('document','getData','saveData','compressImage','alert','renderApp','window','controller','Event',
 "const toolyaNumberInput=globalThis.numberInputFor({document,alert,window});let toolyaCloudReady=true,toolyaCloudUserId='fixture',toolyaCloudController=controller,carSaveBusy=false;"+
 section('        let carDetailMutationBusy=false;','        async function saveTireSet()')+
 section('        let carEventSaveInProgress = false;','        function openEditModal(')+
 "return {saveEvent,changeOwner:()=>{toolyaCloudUserId='other';toolyaCloudController={ready:true}},setOtherBusy:()=>carSaveBusy=true,busy:()=>carEventSaveInProgress};"
 )({getElementById:id=>fields[id],querySelector:()=>button},()=>({cars:[{id:42}],events:[],tires:[]}),async data=>{writes.push(structuredClone(data));return pending},(_,cb)=>finishImage=cb,m=>alerts.push(m),()=>rendered++,{toolyaCarConnectPanel:panel},controller,class {});
 const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
 return {...api,fields,button,panel,writes,transfers,alerts,finishImage:()=>finishImage('receipt'),finishSave,flush,rendered:()=>rendered};
}
test('event receipt session change prevents storage and Connect',async()=>{
 const f=fixture();f.saveEvent();f.changeOwner();f.finishImage();await f.flush();assert.equal(f.writes.length,0);assert.equal(f.transfers.length,0);assert.equal(f.busy(),false);
});
test('confirmed event preserves newer draft and transfers only captured consent and saved id',async()=>{
 const f=fixture();f.saveEvent();f.panel.selected=false;f.finishImage();assert.equal(f.writes.length,1);f.fields.eventTitle.value='new draft';f.finishSave(true);await f.flush();
 assert.equal(f.fields.eventTitle.value,'new draft');assert.deepEqual(f.transfers,[f.writes[0].events[0].id]);assert.equal(f.writes[0].events[0].receipt,'receipt');assert.equal(f.busy(),false);
});
test('unconfirmed write or changed owner never transfers or clears draft',async()=>{
 for(const changed of [false,true]){const f=fixture({photo:false});f.saveEvent();if(changed)f.changeOwner();f.finishSave(changed);await f.flush();assert.equal(f.transfers.length,0);assert.equal(f.rendered(),0);assert.equal(f.fields.eventTitle.value,'Private event');assert.equal(f.button.disabled,false);}
});
test('event save excludes competing creation and duplicate submissions',async()=>{
 const f=fixture({photo:false});f.setOtherBusy();f.saveEvent();assert.equal(f.writes.length,0);
 const g=fixture({photo:false,selected:false});g.saveEvent();g.saveEvent();assert.equal(g.writes.length,1);g.panel.selected=true;g.finishSave(true);await g.flush();assert.equal(g.transfers.length,0);assert.equal(g.fields.eventTitle.value,'');
});
