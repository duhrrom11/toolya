import {numberInputFor} from './number-input-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../tools/moving/index.html',import.meta.url),'utf8');
const flush=()=>new Promise(r=>setImmediate(r));
function fixture({deferModule=false,photo=true}={}){
 const draftFields=['boxLocationSelect','boxName','boxDesc','boxValue','boxBarcode','boxExpiry','boxTag'];
 const fields=Object.fromEntries([...draftFields,'boxPhotoInput','movingNewUnboxed'].map(id=>[id,{value:'',checked:false,files:[],dispatchEvent(){}}]));
 fields.boxName.value='Private box';fields.boxLocationSelect.value='1';if(photo)fields.boxPhotoInput.files=[{name:'original.png'}];
 let releaseModule,releaseImage,releaseSave,rendered=0,staged=0;
 const reads=[],writes=[],clears=[],controller={ready:true,revision:7,sessionGeneration:1};
 const mod={resizeMovingPhoto:f=>{reads.push(f.name);return new Promise(r=>releaseImage=()=>r('photo:'+f.name));}};
 const c={movingCloudReady:true,movingCloudUserId:'A',movingCloudController:controller,addingBox:false,draftFields,boxDraft:null,sessionStorage:{},
  document:{getElementById:id=>fields[id]},movingField:id=>fields[id],navigator:{onLine:true},window:{},Event:class{},alert(){},boxFormText:de=>de,
  movingInventoryTools:deferModule?new Promise(r=>releaseModule=()=>r(mod)):Promise.resolve(mod),
  stageBoxDraft:owner=>c.boxDraft={owner,requestId:'request-'+(++staged),values:{boxName:fields.boxName.value}},
  draftTools:{clearBoxDraft:(_,owner)=>clears.push(owner)},updateBoxDraftNotice(){},updateMovingPhotoPreview(){},
  getData:()=>({locations:[{id:1}],boxes:[]}),saveData:data=>{writes.push({owner:c.movingCloudUserId,data:structuredClone(data)});return new Promise(r=>releaseSave=r);},renderInventory:()=>rendered++};
 const start=source.indexOf(source.includes('function movingBoxFormDraft()')?'function movingBoxFormDraft()':'async function saveBox()'),end=source.indexOf('const movingField =',start);
 assert.ok(start>=0&&end>start);
 c.toolyaNumberInput=numberInputFor(c);
 const api=runInNewContext(source.slice(start,end)+'\n({save:saveBox})',c);
 function change(kind){
  if(kind==='account'){c.movingCloudUserId='B';c.movingCloudController={...controller};}
  if(kind==='controller')c.movingCloudController={...controller};
  if(kind==='reauth')controller.sessionGeneration++;
  if(kind==='revision')controller.revision++;
 }
 return {c,api,fields,reads,writes,clears,change,finishModule:()=>releaseModule(),finishImage:()=>releaseImage(),finishSave:ok=>{if(ok)controller.revision++;releaseSave(ok);},rendered:()=>rendered};
}
for(const kind of ['account','controller','reauth','revision']){
 test('moving module resolution never starts obsolete photo after '+kind,async()=>{
  const f=fixture({deferModule:true});const work=f.api.save();f.change(kind);f.finishModule();await flush();assert.deepEqual(f.reads,[]);await work;assert.equal(f.writes.length,0);assert.equal(f.c.addingBox,false);
 });
 test('moving photo completion never writes after '+kind,async()=>{
  const f=fixture();const work=f.api.save();await flush();assert.deepEqual(f.reads,['original.png']);f.change(kind);f.finishImage();await flush();assert.equal(f.writes.length,0);await work;assert.equal(f.c.addingBox,false);assert.equal(f.clears.length,0);
 });
}
for(const kind of ['account','controller','reauth']){
 test('moving confirmation never clears other account or session draft after '+kind,async()=>{
  const f=fixture({photo:false});const work=f.api.save();assert.equal(f.writes.length,1);f.change(kind);f.fields.boxName.value='new draft';f.finishSave(true);await work;
  assert.equal(f.fields.boxName.value,'new draft');assert.equal(f.clears.length,0);assert.equal(f.rendered(),0);
 });
}
test('moving file and fields captured before module load, newer draft gets a fresh request ID',async()=>{
 const f=fixture({deferModule:true});const work=f.api.save();f.fields.boxName.value='New box';f.fields.boxPhotoInput.files=[{name:'new.png'}];f.finishModule();await flush();assert.deepEqual(f.reads,['original.png']);f.finishImage();await flush();
 assert.equal(f.writes[0].data.boxes[0].name,'Private box');assert.equal(f.writes[0].data.boxes[0].photo,'photo:original.png');assert.equal(f.writes[0].data.boxes[0].addRequestId,'request-1');f.finishSave(true);await work;
 assert.equal(f.fields.boxName.value,'New box');assert.equal(f.c.boxDraft.requestId,'request-2');assert.equal(f.c.boxDraft.values.boxName,'New box');assert.equal(f.rendered(),1);
});
test('moving confirmed unchanged draft clears once, even with revision advanced',async()=>{
 const f=fixture({photo:false});const work=f.api.save();f.finishSave(true);await work;assert.equal(f.fields.boxName.value,'');assert.deepEqual(f.clears,['A']);assert.equal(f.rendered(),1);
});
