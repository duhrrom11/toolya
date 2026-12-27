import test from 'node:test';
import assert from 'node:assert/strict';
import {createClaimHandler} from '../supabase/functions/premium-claim/handler.mjs';
import {accountKey} from '../supabase/functions/kofi-webhook/orders.mjs';

const origin='https://toolya.app',secret='only-synthetic-claim-http-fixture-123456';
const identity={id:'fixture-account',email:'buyer@example.invalid',email_confirmed_at:'confirmed'};
const req=(body,opts={})=>{
 const {headers={},method='POST',...other}=opts;
 return new Request('https://fixture.invalid/premium-claim',{method,headers:{
  origin,authorization:'Bearer fixture-token','content-type':'application/json',...headers
 },...(body===undefined?{}:{body}),...other});
};
const json=(value,opts)=>req(JSON.stringify(value),opts);
function fixture(overrides={}){
 const calls=[];let code,challenge;
 const deps={
  enabled:()=>true,receiptKey:()=>secret,mailReady:()=>true,salesEnabled:()=>false,catalog:()=>'{"one":1}',
  connect(token){calls.push(['connect',token]);return {
   identity(){calls.push(['identity',token]);return identity;},
   sessionValid(){calls.push(['session',token]);return true;}
  };},
  pending(args){calls.push(['pending',args]);return {data:'none'};},
  rpc(args){calls.push(['rpc',args]);if(args.issue){challenge=args.code_key;return {data:true};}
    const matched=challenge===args.code_key; if(matched)challenge=null;return {data:matched};},
  send(email,value){calls.push(['send',email]);code=value;},
  cancelDelivery(args){calls.push(['cancel',args]);challenge=null;},
  ...overrides
 };
 return {handler:createClaimHandler(deps),calls,code:()=>code};
}
async function deny(f,r,status){
 const res=await f.handler(r);
 assert.equal(res.status,status);
 assert.deepEqual(await res.json(),{claimed:false});
 assert.equal(res.headers.get('cache-control'),'private, no-store');
 assert.equal(res.headers.get('x-content-type-options'),'nosniff');
 assert.ok(!f.calls.some(c=>['pending','rpc','send','cancel'].includes(c[0])));
}
test('exact origin, methods, enabled switch and bearer before any authorization call',async()=>{
 const f=fixture();
 await deny(f,json({action:'status'},{headers:{origin:'https://other.invalid'}}),403);
 await deny(f,req(undefined,{method:'OPTIONS',headers:{origin:'null'}}),403);
 const pre=await f.handler(req(undefined,{method:'OPTIONS'}));
 assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),origin);
 await deny(f,req(undefined,{method:'GET'}),405);
 await deny(f,json({action:'status'},{headers:{authorization:'Bearer'}}),401);
 await deny(f,json({action:'status'},{headers:{authorization:'Bearer token extra'}}),401);
 assert.deepEqual(f.calls,[]);
 const disabled=fixture({enabled:()=>false});await deny(disabled,json({action:'request'}),503);assert.deepEqual(disabled.calls,[]);
});
test('byte bound including streamed multibyte and dishonest or missing length; no backend calls',async()=>{
 const f=fixture();
 const tooBig=JSON.stringify({action:'status',pad:'ä'.repeat(600)});
 for(const headers of [{},{'content-length':'10'},{'content-length':'1000'},{'content-length':'-1'}])
  await deny(f,req(tooBig,{headers}),413);
 const streamed=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{"action":"status"}'));c.enqueue(new Uint8Array(1000));c.close();}});
 await deny(f,req(streamed,{duplex:'half',headers:{'content-length':'18'}}),413);
 await deny(f,json({action:'status'},{headers:{'content-length':'1'}}),400);
 assert.deepEqual(f.calls,[]);
 const exact='{"action":"status"}'.padEnd(999,' ');
 const res=await f.handler(req(exact));assert.equal(res.status,200);
});
test('only JSON and exact permitted fields, no recipient/account/purchase injection',async()=>{
 const f=fixture();
 for(const body of ['','{','null','[]','"status"','{}','{"action":"unknown"}','{"action":"request","email":"other@example.invalid"}',
  '{"action":"status","buyer":"other"}','{"action":"confirm","code":"aabbccddeeff","consent":true,"purchase":"fake"}',
  '{"action":"confirm","code":"aabbccddeeff"}','{"action":"confirm","code":"aabbccddeeff","consent":false}','{"action":"confirm","code":"aabbccddeeff","consent":"true"}',
  '{"action":"confirm","code":12,"consent":true}','{"action":"confirm","code":"123","consent":true}','{"action":"confirm","code":"abcdefxyz000","consent":true}',
  '{"action":"request","code":"aabbccddeeff"}','{"action":"status","__proto__":{}}'])
  await deny(f,req(body),400);
 await deny(f,req(new Uint8Array([0xC0,0xAF])),400);
 await deny(f,json({action:'status'},{headers:{'content-type':'text/plain'}}),415);
 assert.deepEqual(f.calls,[]);
});
test('identity and session must be valid and bound to the same caller before privileged RPC',async()=>{
 for(const bad of [null,{...identity,email_confirmed_at:null},{...identity,is_anonymous:true},{...identity,id:null},{...identity,email:null}]){
  const f=fixture({connect:()=>({identity:()=>bad,sessionValid:()=>assert.fail('session after invalid identity')})});
  await deny(f,json({action:'request'}),401);
 }
 for(const v of [false,null,1,'true']){
  const f=fixture({connect:()=>({identity:()=>identity,sessionValid:()=>v})});
  await deny(f,json({action:'confirm',code:'aabbccddeeff',consent:true}),401);
 }
 const err=fixture({connect:()=>({identity:()=>identity,sessionValid:()=>{throw Error('private data')}})});
 await deny(err,json({action:'status'}),503);
 const f=fixture();assert.equal((await f.handler(json({action:'status'}))).status,200);
 assert.deepEqual(f.calls,[['connect','fixture-token'],['identity','fixture-token'],['session','fixture-token'],['pending',{address_key:accountKey(secret,identity.email)}]]);
});
test('sales switch is independent: offers only when no pending order, mail and sales both enabled',async()=>{
 for(const state of ['none','pending','sent','delivery_failed','review']){
  for(const [mail,sales] of [[false,false],[false,true],[true,false],[true,true]]){
   const f=fixture({mailReady:()=>mail,salesEnabled:()=>sales,pending:()=>({data:state})});
   const res=await f.handler(json({action:'status'}));assert.equal(res.status,200);
   assert.deepEqual(await res.json(),{state,products:state==='none'&&mail&&sales?[{url:'https://ko-fi.com/s/one',months:1,price:5}]:[]});
  }
 }
 for(const bad of [null,{data:'unknown'},{data:'none',error:true}]){
  await deny(fixture({pending:()=>bad}),json({action:'status'}),503);
 }
});
test('new mail disabled but valid existing code confirmation is not blocked by sales toggle',async()=>{
 const f=fixture({mailReady:()=>false,rpc:args=>{assert.equal(args.issue,false);return {data:true};}});
 await deny(f,json({action:'request'}),503);
 const res=await f.handler(json({action:'confirm',code:'AABBCCDDEEFF',consent:true}));
 assert.equal(res.status,200);assert.deepEqual(await res.json(),{claimed:true});
});
test('verified address only, one-time confirmation, failed delivery cancels exact challenge',async()=>{
 const f=fixture();
 assert.equal((await f.handler(json({action:'request'}))).status,202);
 assert.match(f.code(),/^[a-f0-9]{12}$/);
 assert.equal((await f.handler(json({action:'confirm',code:f.code(),consent:true}))).status,200);
 assert.equal((await f.handler(json({action:'confirm',code:f.code(),consent:true}))).status,409);
 assert.ok(f.calls.some(c=>c[0]==='send'&&c[1]===identity.email));
 const issued=f.calls.find(c=>c[0]==='rpc')[1];
 assert.equal(issued.buyer,identity.id);assert.equal(issued.address_key,accountKey(secret,identity.email));
 assert.match(issued.code_key,/^[a-f0-9]{64}$/);assert.ok(!JSON.stringify(issued).includes(identity.email));
 let sentArgs,cancelled;
 const bad=fixture({rpc:args=>{sentArgs=args;return {data:true};},send:()=>{throw Error('fixture mail failure');},cancelDelivery:args=>{cancelled=args;}});
 assert.equal((await bad.handler(json({action:'request'}))).status,503);
 assert.deepEqual(cancelled,{address_key:sentArgs.address_key,code_key:sentArgs.code_key});
});
test('dependency failures return generic no-store response without leaking secrets',async()=>{
 for(const overrides of [{receiptKey:()=>null},{connect:()=>{throw Error('secret')}},{pending:()=>{throw Error('secret')}}]){
  await deny(fixture(overrides),json({action:'status'}),503);
 }
 const f=fixture({rpc:()=>({error:'secret'})});
 const res=await f.handler(json({action:'confirm',code:'aabbccddeeff',consent:true}));assert.equal(res.status,503);assert.deepEqual(await res.json(),{claimed:false});
});
test('a receipt follows a linked purchase only; its failure never undoes the pass',async()=>{
 const receipts=[];
 const f=fixture({confirmAccess:email=>{receipts.push(email);}});
 assert.equal((await f.handler(json({action:'confirm',code:'aabbccddeeff',consent:true}))).status,409);
 assert.equal((await f.handler(json({action:'request'}))).status,202);assert.deepEqual(receipts,[]);
 assert.equal((await f.handler(json({action:'confirm',code:f.code(),consent:true}))).status,200);assert.deepEqual(receipts,[identity.email]);
 const bad=fixture({confirmAccess:()=>{throw Error('fixture mail failure');}});
 await bad.handler(json({action:'request'}));
 const res=await bad.handler(json({action:'confirm',code:bad.code(),consent:true}));
 assert.equal(res.status,200);assert.deepEqual(await res.json(),{claimed:true});
});
