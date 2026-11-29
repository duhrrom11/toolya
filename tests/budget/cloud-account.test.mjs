import test from 'node:test';
import assert from 'node:assert/strict';
import {createCloudRepository} from '../../shared/toolya/cloud-repository.mjs';
test('repository cannot reuse account A revision on account B',async()=>{
 let uid='A',reads=0,writes=0;
 const client={auth:{getUser:async()=>({data:{user:{id:uid,is_anonymous:false}},error:null})},
 from(){reads++;return {select(){return this},eq(){return this},async maybeSingle(){return {data:{user_id:uid,tool:'budget',data:{entries:[]},revision:1}}}}},
 async rpc(){writes++;return {data:[{revision:2,data:{entries:[]}}]}}};
 const repo=createCloudRepository(client,'budget');
 assert.equal((await repo.read()).revision,1);
 uid='B';
 await assert.rejects(repo.save({entries:[]},1),/Konto gewechselt/);
 await assert.rejects(repo.read(),/Konto gewechselt/);
 assert.equal(writes,0);assert.equal(reads,1);
 assert.equal((await createCloudRepository(client,'budget').read()).revision,1);
});

import {validateBudgetSnapshot} from '../../shared/toolya/cloud-controller.mjs';
test('cloud snapshot rejects malformed entry and goal rows',()=>{
 const base={entries:[],goals:[],budgets:{}};
 for(const field of ['entries','goals'])for(const value of [null,1,'bad',[]])assert.throws(()=>validateBudgetSnapshot({...base,[field]:[value]}));
 assert.deepEqual(validateBudgetSnapshot({...base,entries:[{id:1}],goals:[{id:2}]}),{...base,entries:[{id:1}],goals:[{id:2}]});
});
