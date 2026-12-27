import test from 'node:test';
import assert from 'node:assert/strict';
import { createDownloadHandler } from '../supabase/functions/premium-download/access.mjs';

const origin='https://toolya.app';
const bytes=new Uint8Array([0,1,2,127,128,255]);
function fixture(overrides={}) {
  const calls=[];
  const base={
    released:format=>format==='html'?['budget']:['budget','estate'],
    connect(token){
      calls.push(['connect',token]);
      return {
        identity(){calls.push(['identity',token]);return token==='active'?{id:'owner',email_confirmed_at:'confirmed'}:null;},
        status(){calls.push(['status',token]);return {active:true};},
      };
    },
    read(path){calls.push(['read',path]);return new Blob([bytes]);},
  };
  return {handler:createDownloadHandler({...base,...overrides}),calls};
}
function request(body,opts={}) {
  const {headers={},method='POST',...other}=opts;
  return new Request('https://fixture.invalid/premium-download',{
    method,headers:{origin,authorization:'Bearer active',...headers},
    ...(body===undefined?{}:{body}),...other,
  });
}
const json=value=>request(JSON.stringify(value));
async function deny(f,req,status) {
  const res=await f.handler(req);
  assert.equal(res.status,status);
  assert.equal(res.headers.get('cache-control'),'private, no-store');
  assert.equal(res.headers.get('x-content-type-options'),'nosniff');
  assert.equal(res.headers.get('content-disposition'),null);
  assert.equal(await res.text(),'');
  assert.ok(!f.calls.some(c=>c[0]==='read'));
}

test('exact permitted origin, methods and bearer token before any backend call',async()=>{
  const f=fixture();
  await deny(f,request(undefined,{method:'OPTIONS',headers:{origin:'https://other.invalid'}}),403);
  const preflight=await f.handler(request(undefined,{method:'OPTIONS'}));
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
  await deny(f,request(undefined,{method:'GET'}),405);
  await deny(f,request('{}',{headers:{authorization:'Bearer'}}),401);
  assert.deepEqual(f.calls,[]);
});
test('body is bounded by bytes even with missing or false Content-Length',async()=>{
  const f=fixture();
  for(const headers of [{},{'content-length':'10'},{'content-length':'1000'}])
    await deny(f,request(JSON.stringify({tool:'budget',pad:'ä'.repeat(600)}),{headers}),413);
  const body=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{"tool":"budget"'));c.enqueue(new Uint8Array(1000));c.close();}});
  await deny(f,request(body,{duplex:'half',headers:{'content-length':'20'}}),413);
  await deny(f,request('{"tool":"budget"}',{headers:{'content-length':'1'}}),400);
  assert.deepEqual(f.calls,[]);
});
test('malformed, non-UTF8 or noncanonical JSON cannot select an object or account',async()=>{
  const f=fixture();
  for(const body of ['','{','null','[]','"budget"','{}','{"tool":"budget","path":"secret.zip"}','{"tool":"budget","account":"other"}'])
    await deny(f,request(body),400);
  await deny(f,request(new Uint8Array([0xC0,0xAF])),400);
  assert.deepEqual(f.calls,[]);
});
test('release lists are independent and only fixed slugs/formats may be read',async()=>{
  const f=fixture();
  for(const val of [{tool:'../budget'},{tool:'budget.zip'},{tool:'budget',format:null},{tool:'budget',format:'../html'},{tool:'estate',format:'html'},{tool:'moving'}])
    await deny(f,json(val),404);
  assert.deepEqual(f.calls,[]);
});
test('no file after invalid identity or missing, expired or revoked entitlement',async()=>{
  for(const [identity,pass,expected] of [
    [null,{active:true},401],[{id:'a',is_anonymous:true,email_confirmed_at:'x'},{active:true},401],
    [{id:'a'},{active:true},401],[{id:'a',email_confirmed_at:'x'},null,403],
    [{id:'a',email_confirmed_at:'x'},{active:false,reason:'expired'},403],
    [{id:'a',email_confirmed_at:'x'},{active:false,reason:'revoked'},403],
    [{id:'a',email_confirmed_at:'x'},{active:'true'},403]
  ]) {
    let reads=0,statusCalls=0;
    const f=fixture({connect:()=>({identity:()=>identity,status:()=>{statusCalls++;return pass}}),
      read:()=>{reads++;throw Error('must not read')}});
    await deny(f,json({tool:'budget'}),expected);
    assert.equal(reads,0);
    if(expected===401)assert.equal(statusCalls,0);
  }
});
test('per-request caller token, exact bytes and safe attachment headers',async()=>{
  const f=fixture();
  for(const [val,path] of [[{tool:'budget'},'budget.zip'],[{tool:'budget',format:'html'},'budget.html']]){
    const res=await f.handler(json(val));
    assert.equal(res.status,200);
    assert.equal(res.headers.get('content-type'),'application/octet-stream');
    assert.equal(res.headers.get('content-disposition'),'attachment; filename="Toolya-'+path+'"');
    assert.equal(res.headers.get('cache-control'),'private, no-store');
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()),bytes);
  }
  await deny(fixture(),request('{"tool":"budget"}',{headers:{authorization:'Bearer other'}}),401);
  assert.deepEqual(f.calls,[['connect','active'],['identity','active'],['status','active'],['read','budget.zip'],
    ['connect','active'],['identity','active'],['status','active'],['read','budget.html']]);
});
test('dependency failures, empty storage or wrong response shape fail closed',async()=>{
  for(const overrides of [
    {connect:()=>{throw Error('secret')}},
    {connect:()=>({identity:()=>{throw Error('secret')}})},
    {connect:()=>({identity:()=>({id:'a',email_confirmed_at:'x'}),status:()=>{throw Error('secret')}})},
    {read:()=>{throw Error('secret')}},
    {read:()=>null},{read:()=>({size:1})},{read:()=>new Blob([])}
  ]) await deny(fixture(overrides),json({tool:'budget'}),503);
});
