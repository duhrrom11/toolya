import test from 'node:test';
import assert from 'node:assert/strict';
import {createBudgetCloudController} from '../../shared/toolya/cloud-controller.mjs';
import {confirmCloudReplacement} from '../../shared/toolya/cloud-backup.mjs';
const snapshot=id=>({entries:[{id}],budgets:{},goals:[]});
function fixture(){
 let data=snapshot(1),revision=1,writes=0,loseAck=false;
 const repository={
  async read(){return {exists:true,data:structuredClone(data),revision};},
  async save(next,expected){writes++;if(expected!==revision)throw Error('conflict');data=structuredClone(next);revision++;if(loseAck)throw Error('connection lost');return {data:structuredClone(data),revision};}
 };
 return {repository,state:()=>({data,revision,writes}),loseAck:()=>{loseAck=true;}};
}
test('backup confirmation cannot authorize replacement after session invalidation',async()=>{
 const f=fixture(),c=createBudgetCloudController(f.repository);await c.load();
 let confirmations=0;
 await assert.rejects(confirmCloudReplacement({controller:c,incoming:snapshot(2),validate:x=>x,confirm:async()=>{if(++confirmations===2)c.invalidate();return true;},exportBackup:async original=>{assert.deepEqual(original,snapshot(1));return true;}}));
 assert.equal(f.state().writes,0);assert.deepEqual(f.state().data,snapshot(1));
});
test('competing controllers cannot overwrite a newer revision',async()=>{
 const f=fixture(),a=createBudgetCloudController(f.repository),b=createBudgetCloudController(f.repository);
 await Promise.all([a.load(),b.load()]);
 await a.replace(snapshot(2));await assert.rejects(b.replace(snapshot(3)));
 assert.equal(b.ready,false);assert.deepEqual(f.state().data,snapshot(2));
 assert.deepEqual(await b.load(),snapshot(2));
});
test('lost acknowledgement blocks blind retry and reload reveals committed state',async()=>{
 const f=fixture(),c=createBudgetCloudController(f.repository);await c.load();f.loseAck();
 await assert.rejects(c.replace(snapshot(2)));assert.equal(c.ready,false);
 await assert.rejects(c.replace(snapshot(3)));assert.equal(f.state().writes,1);
 assert.deepEqual(await c.load(),snapshot(2));assert.equal(c.revision,2);
});

test('switch during first backup confirmation prevents even exporting old-account data',async()=>{
 const f=fixture(),c=createBudgetCloudController(f.repository);await c.load();let current=true,exports=0;
 await assert.rejects(confirmCloudReplacement({controller:c,incoming:snapshot(2),validate:x=>x,isCurrent:()=>current,confirm:async()=>{current=false;return true;},exportBackup:async()=>{exports++;return true;}}),/Sitzung/);
 assert.equal(exports,0);assert.equal(f.state().writes,0);
});
test('switch during backup export prevents the second confirmation and write',async()=>{
 const f=fixture(),c=createBudgetCloudController(f.repository);await c.load();let current=true,confirms=0;
 await assert.rejects(confirmCloudReplacement({controller:c,incoming:snapshot(2),validate:x=>x,isCurrent:()=>current,confirm:async()=>{confirms++;return true;},exportBackup:async()=>{current=false;return true;}}),/Sitzung/);
 assert.equal(confirms,1);assert.equal(f.state().writes,0);
});
