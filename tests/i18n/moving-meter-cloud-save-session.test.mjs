import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {createMovingCloudController,createMetersCloudController} from '../../shared/toolya/cloud-controller.mjs';

const tools=[
 ['moving',createMovingCloudController,{locations:[],boxes:[]},{locations:[{id:1,name:'Room'}],boxes:[]},'let movingSaveInProgress = false;','function checkDeepLink()'],
 ['meters',createMetersCloudController,{readings:[],tarifs:{}},{readings:[{id:1,type:'Strom',name:'Fixture',value:1,date:'2026-12-01'}],tarifs:{}},'async function saveData(data) {','function loadTarifs()']
];
for(const [tool,make,empty,incoming,start,end] of tools)for(const locale of ['de','en']){
 async function fixture(){
  const html=await readFile(new URL('../../tools/'+tool+'/index.html',import.meta.url),'utf8');
  const begin=html.indexOf(start),finish=html.indexOf(end,begin);assert.ok(begin>=0&&finish>begin);
  let row=structuredClone(empty),revision=1,writes=0,hook=()=>{},authHook=()=>{},anonymous=false;
  const controller=make({read:async()=>({exists:true,data:structuredClone(row),revision}),save:async(data,expected)=>{
   assert.equal(expected,revision);writes++;row=structuredClone(data);revision++;await hook();return {data:structuredClone(row),revision};
  }});
  await controller.load();
  const notices=[],blocks=[],events=[],auth={getUser:async()=>{await authHook();return {data:{user:{id:'A',is_anonymous:anonymous}},error:null};}};
  const ctx={window:{supabaseClient:{auth},__toolyaUILocale:locale,toolyaNotice:(...args)=>notices.push(args)},supabaseClient:{auth},
   console:{error(){}},Event,document:{dispatchEvent:e=>events.push(e.type)},
   [tool+'CloudReady']:true,[tool+'CloudUserId']:'A',[tool+'CloudController']:controller,
   [tool+'CloudBlock']:reason=>{blocks.push(reason);ctx[tool+'CloudReady']=false;controller.invalidate();}};
  const save=runInNewContext(html.slice(begin,finish)+';saveData',ctx);
  return {controller,notices,blocks,events,save,writes:()=>writes,hook:x=>hook=x,auth:x=>authHook=x,anonymous:()=>anonymous=true};
 }
 test(tool+' '+locale+' does not invalidate an unrelated in-flight cloud write',async()=>{
  const f=await fixture();let start,release;
  const started=new Promise(resolve=>start=resolve),delay=new Promise(resolve=>release=resolve);
  f.hook(()=>{start();return delay;});
  const first=f.controller.replace(incoming);await started;
  try{
   assert.equal(await f.save(empty),false);assert.equal(f.writes(),1);
   assert.deepEqual(f.blocks,[]);assert.equal(f.notices[0]?.[0],'error');
  }finally{release();await first;}
  assert.equal(f.controller.ready,true);assert.deepEqual(f.controller.snapshot(),incoming);
 });
 test(tool+' '+locale+' invalid auth still blocks after a changed revision',async()=>{
  const f=await fixture();f.auth(async()=>{await f.controller.replace(empty);f.anonymous();});
  assert.equal(await f.save(incoming),false);assert.equal(f.writes(),1);
  assert.deepEqual(f.blocks,['save-unconfirmed']);assert.equal(f.controller.ready,false);assert.deepEqual(f.notices,[]);
 });
}
