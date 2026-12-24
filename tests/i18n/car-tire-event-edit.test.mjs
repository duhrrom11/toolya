import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/car/index.html',import.meta.url),'utf8');
function section(a,b){const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end)}
function fixture(locale='de'){
 const ids=['tireCarSelect','tireType','tireLocation','tireDot','tireTread','carSaveTireSet','editId','editTitle','editType','editDate','editCost','editTread','carUpdateEvent'];
 const fields=Object.fromEntries(ids.map(id=>[id,{value:'',disabled:false}]));
 const values={tireCarSelect:'42',tireType:'Sommer',tireLocation:'Private storage',tireDot:'1234',tireTread:'0',editId:'7',editTitle:'Private event',editType:'Wartung',editDate:'2026-12-07',editCost:'12',editTread:'3'};
 for(const [id,value] of Object.entries(values))fields[id].value=value;
 const initial={cars:[{id:42}],tires:[{id:5,carId:42}],events:[{id:7,carId:42,title:'Old',receipt:'private receipt'}]};
 let resolve,rendered=0,closed=0,accept=true;const pending=new Promise(r=>resolve=r),writes=[],alerts=[],dialogs=[],controller={ready:true};
 const api=new Function('document','getData','saveData','alert','confirm','renderApp','closeEditModal','controller','window',
 "const toolyaNumberInput=globalThis.numberInputFor({document,alert,window});let carSaveBusy=false,carEventSaveInProgress=false;let toolyaCloudReady=true,toolyaCloudController=controller,toolyaCloudUserId='fixture';"+
 section('        let carDetailMutationBusy=false;','        // Reserve the form')+
 section('        async function updateEvent()','        async function deleteEvent')+
 "return {saveTireSet,deleteTireSet,updateEvent,busy:()=>carDetailMutationBusy,changeOwner:()=>{toolyaCloudUserId='other';toolyaCloudController={ready:true}}};"
 )({getElementById:id=>fields[id]},()=>structuredClone(initial),async data=>{writes.push(structuredClone(data));return pending},m=>alerts.push(m),m=>{dialogs.push(m);return accept},()=>rendered++,()=>closed++,controller,{__toolyaUILocale:locale});
 return {...api,fields,writes,alerts,dialogs,resolve,rendered:()=>rendered,closed:()=>closed,deny:()=>{accept=false}};
}
test('tyre save preserves zero depth, new draft, and blocks overlapping edits',async()=>{
 const f=fixture(),p=f.saveTireSet();await f.saveTireSet();await f.updateEvent();assert.equal(f.writes.length,1);assert.equal(f.writes[0].tires.at(-1).tread,0);
 f.fields.tireLocation.value='new draft';f.resolve(true);await p;assert.equal(f.fields.tireLocation.value,'new draft');assert.equal(f.fields.carSaveTireSet.disabled,false);assert.equal(f.rendered(),1);
});
test('tyre invalid depth is rejected in both languages',async()=>{
 for(const lang of ['de','en']){const f=fixture(lang);f.fields.tireTread.value='-2';await f.saveTireSet();assert.equal(f.writes.length,0);assert.equal(f.alerts[0],lang==='en'?'Enter a valid non-negative tread depth.':'Bitte eine gültige, nichtnegative Profiltiefe eingeben.')}
});
test('tyre deletion needs explicit DE/EN confirmation',async()=>{
 for(const lang of ['de','en']){const f=fixture(lang);f.deny();await f.deleteTireSet(5);assert.equal(f.writes.length,0);assert.equal(f.dialogs[0],lang==='en'?'Delete this tyre set?':'Diesen Reifensatz wirklich löschen?')}
});
test('tyre confirmed deletion removes only selected record',async()=>{
 const f=fixture(),p=f.deleteTireSet(5);await f.deleteTireSet(5);assert.equal(f.writes.length,1);assert.deepEqual(f.writes[0].tires,[]);assert.equal(f.writes[0].events.length,1);f.resolve(true);await p;assert.equal(f.busy(),false);
});
test('event edit preserves private receipt and newer modal draft',async()=>{
 const f=fixture(),p=f.updateEvent();await f.updateEvent();assert.equal(f.writes.length,1);assert.equal(f.writes[0].events[0].receipt,'private receipt');f.fields.editTitle.value='New draft';f.resolve(true);await p;assert.equal(f.closed(),0);assert.equal(f.rendered(),1);
});
test('event missing record does not close modal or write',async()=>{
 const f=fixture();f.fields.editId.value='999';await f.updateEvent();assert.equal(f.writes.length,0);assert.equal(f.closed(),0);assert.equal(f.alerts.length,1);
});
test('event failed confirmation and changed session retain draft',async()=>{
 for(const changed of [false,true]){const f=fixture(),p=f.updateEvent();if(changed)f.changeOwner();f.resolve(changed);await p;assert.equal(f.closed(),0);assert.equal(f.rendered(),0);assert.equal(f.fields.carUpdateEvent.disabled,false)}
});
