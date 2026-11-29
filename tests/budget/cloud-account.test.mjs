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

import {createHouseholdApi} from '../../tools/budget/budget-household.mjs';
test('household requests retain the verified account token during a session switch',async()=>{
 const owner='10000000-0000-4000-8000-000000000001';
 const member='10000000-0000-4000-8000-000000000002';
 const household='10000000-0000-4000-8000-000000000003';
 let active=owner,authorization;
 const actorTokens=[];
 const client={
  auth:{
   async getSession(){return {data:{session:{access_token:active}},error:null};},
   async getUser(token){return {data:{user:{id:token??active,is_anonymous:false}},error:null};}
  },
  from(){
   const query={
    delete(){return query;},eq(){return query;},select(){return query;},single(){return query;},
    setHeader(name,value){assert.equal(name,'Authorization');authorization=value;return query;},
    then(resolve,reject){
     active=member;
     actorTokens.push(authorization??'Bearer '+active);
     return Promise.resolve({data:{household_id:household},error:null}).then(resolve,reject);
    }
   };
   return query;
  }
 };
 const api=createHouseholdApi(client);
 await assert.rejects(api.revokeMember(owner,household,member),/account changed/);
 assert.deepEqual(actorTokens,['Bearer '+owner]);
 await assert.rejects(api.revokeMember(owner,household,member),/account changed/);
 assert.deepEqual(actorTokens,['Bearer '+owner]);
});

test('household mutations fail closed on missing or mismatched confirmation',async()=>{
 const uid='10000000-0000-4000-8000-000000000001',hid='10000000-0000-4000-8000-000000000002';let response=null,calls=0;
 const client={auth:{getSession:async()=>({data:{session:{access_token:uid}}}),getUser:async()=>({data:{user:{id:uid,is_anonymous:false}}})},from(){calls++;const q={insert(){return q},update(){return q},eq(){return q},select(){return q},single(){return q},async setHeader(){return {data:response};}};return q;}};
 const api=createHouseholdApi(client);await assert.rejects(api.invite(uid,hid,uid),/self invitation/);assert.equal(calls,0);
 await assert.rejects(api.accept(uid,hid),/not confirmed/);response={household_id:uid};await assert.rejects(api.accept(uid,hid),/not confirmed/);response={household_id:hid};assert.deepEqual(await api.accept(uid,hid),response);
});
