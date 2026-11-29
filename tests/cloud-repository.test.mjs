import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCloudRepository} from '../shared/toolya/cloud-repository.mjs';

function fakeClient() {
  let row=null, version=0, identity='owner', calls=0;
  const client={
    auth:{async getSession(){return {data:{session:{access_token:'fixture-token:'+identity}},error:null};},async getUser(token){if(token!==undefined&&token!=='fixture-token:'+identity)return {data:{user:null},error:{message:'invalid token'}};return {data:{user:{id:identity,is_anonymous:false}},error:null};}},
    from(table){
      assert.equal(table,'user_data');
      const filters={};
      return {
        select(){return this;},
        eq(k,v){filters[k]=v;return this;},
        async maybeSingle(){
          return {data:row&&row.user_id===filters.user_id&&row.tool===filters.tool?
            structuredClone(row):null,error:null};
        }
      };
    },
    rpc(name,args){return {setHeader:async(header,value)=>{
      assert.equal(header,'Authorization');assert.equal(value,'Bearer fixture-token:'+identity);
      assert.equal(name,'toolya_save_snapshot');calls++;
      if(args.p_expected_revision!==version && !(args.p_expected_revision===null && !row))
        return {data:null,error:{code:'40001',message:'conflict'}};
      if(args.p_expected_revision===null && row)
        return {data:null,error:{code:'40001',message:'exists'}};
      version++;row={id:'row',user_id:identity,tool:args.p_tool,
        data:structuredClone(args.p_data),revision:version};
      return {data:[{data:structuredClone(row.data),revision:version}],error:null};
    }};}
  };
  return {client,setUser(id){identity=id;},get calls(){return calls;}};
}
test('RPC creates and updates with integer revisions',async()=>{
  const fake=fakeClient(),repo=createCloudRepository(fake.client,'autokosten-reifenwechsel');
  assert.equal((await repo.read()).revision,null);
  const a=await repo.save({cars:[],events:[],tires:[]},null);
  assert.equal(a.revision,1);
  assert.equal((await repo.read()).revision,1);
  const b=await repo.save({cars:[{id:1}],events:[],tires:[]},1);
  assert.equal(b.revision,2);
});
test('stale revision and duplicate insert are rejected',async()=>{
  const fake=fakeClient(),repo=createCloudRepository(fake.client,'haushaltsbuch-kassenbon');
  await repo.save({entries:[],budgets:{},goals:[]},null);
  await assert.rejects(repo.save({entries:[],budgets:{},goals:[]},null),/Konflikt/);
  await assert.rejects(repo.save({entries:[],budgets:{},goals:[]},999),/Konflikt/);
});
test('account switch after write rejects confirmation',async()=>{
  const fake=fakeClient(),repo=createCloudRepository(fake.client,'autokosten-reifenwechsel');
  const rpc=fake.client.rpc.bind(fake.client);
  fake.client.rpc=(...args)=>{const request=rpc(...args);return {async setHeader(...header){const result=await request.setHeader(...header);fake.setUser('other');return result;}};};
  await assert.rejects(repo.save({cars:[],events:[],tires:[]},null),/bestätigt/);
});

test('multibyte UTF-8 snapshots are rejected before RPC when oversized',async()=>{
  const fake=fakeClient(),repo=createCloudRepository(fake.client,'autokosten-reifenwechsel');
  await assert.rejects(repo.save({cars:[],events:[],tires:[],note:'😀'.repeat(1_000_001)},null),/zu große/);
  assert.equal(fake.calls,0);
});
test('multibyte UTF-8 snapshots below conservative limit are accepted',async()=>{
  const fake=fakeClient(),repo=createCloudRepository(fake.client,'autokosten-reifenwechsel');
  const result=await repo.save({cars:[],events:[],tires:[],note:'😀'.repeat(100)},null);
  assert.equal(result.revision,1);
  assert.equal(fake.calls,1);
});

test('cyclic and BigInt snapshots fail cleanly without contacting RPC',async()=>{
  const fake=fakeClient(),repo=createCloudRepository(fake.client,'autokosten-reifenwechsel');
  const cyclic={cars:[],events:[],tires:[]};
  cyclic.self=cyclic;
  await assert.rejects(repo.save(cyclic,null),/Cloud-Datenformat/);
  await assert.rejects(repo.save({cars:[],events:[],tires:[],count:1n},null),/Cloud-Datenformat/);
  assert.equal(fake.calls,0);
});

test('account switch between token verification and RPC creation never writes into the new account',async()=>{
 const fake=fakeClient(),repo=createCloudRepository(fake.client,'haushaltsbuch-kassenbon');
 const getUser=fake.client.auth.getUser;
 fake.client.auth.getUser=async token=>{const result=await getUser(token);if(token)fake.setUser('other');return result;};
 await assert.rejects(repo.save({entries:[],budgets:{},goals:[]},null),/Konto gewechselt/);
 assert.equal(fake.calls,0);
});
test('RPC dispatch uses the captured token even when active session changes at dispatch',async()=>{
 const actors=[];let uid='A';
 const client={auth:{getUser:async token=>({data:{user:{id:token||uid,is_anonymous:false}},error:null}),getSession:async()=>({data:{session:{access_token:uid}},error:null})},from(){throw Error('unexpected read');},rpc(){return {async setHeader(name,value){uid='B';actors.push([name,value]);return {data:[{revision:1,data:{entries:[]}}]};}}}};
 await assert.rejects(createCloudRepository(client,'haushaltsbuch-kassenbon').save({entries:[]},null),/bestätigt/);
 assert.deepEqual(actors,[['Authorization','Bearer A']]);
});
