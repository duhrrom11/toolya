import test from 'node:test';
import assert from 'node:assert/strict';
import {createDispatchMonitor,sendDispatchHeartbeat} from '../supabase/functions/_shared/calendar-dispatch-monitor.mjs';
const config={DASHBOARD_HEARTBEAT_URL:'https://heartbeat.example.test/check',DASHBOARD_HEARTBEAT_SECRET:'x'.repeat(32)};
const env=k=>config[k];
test('heartbeat is authenticated, aggregate-only and rejects redirects',async()=>{
 let calls=0;
 await sendDispatchHeartbeat({env,send:async(url,options)=>{calls++;assert.equal(url,config.DASHBOARD_HEARTBEAT_URL);assert.equal(options.headers.Authorization,'Bearer '+config.DASHBOARD_HEARTBEAT_SECRET);assert.equal(options.redirect,'error');assert.deepEqual(JSON.parse(options.body),{service:'dashboard-push-dispatch'});return new Response(null,{status:204});}});
 assert.equal(calls,1);
});
test('heartbeat only follows successful durable record',async()=>{
 for(const [status,recordError,expected] of [[200,false,1],[503,false,0],[403,false,0],[200,true,0]]){
  let calls=0;
  const monitor=createDispatchMonitor({env,db:{rpc:async()=>({error:recordError?{}:null,data:[]})},send:async()=>{calls++;return new Response(null,{status:204});},warn:()=>{}});
  assert.equal((await monitor(null,async()=>Response.json({}, {status}))).status,status);
  assert.equal(calls,expected);
 }
});
test('heartbeat failure does not alter dispatcher response',async()=>{
 let warnings=0;
 const monitor=createDispatchMonitor({env,db:{rpc:async()=>({data:[]})},send:async()=>{throw Error('offline');},warn:()=>warnings++});
 assert.equal((await monitor(null,async()=>Response.json({}))).status,200);
 assert.equal(warnings,1);
});
test('invalid targets fail closed and absent configuration is optional',async()=>{
 let calls=0;const send=async()=>{calls++;};
 await sendDispatchHeartbeat({env:()=>undefined,send});
 for(const target of ['http://example.test','https://user@example.test','https://example.test/?secret=x']){
  await assert.rejects(sendDispatchHeartbeat({env:k=>k==='DASHBOARD_HEARTBEAT_URL'?target:config[k],send}));
 }
 assert.equal(calls,0);
});
