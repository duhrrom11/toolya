const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../../supabase/functions/_shared/calendar-dispatch-monitor.mjs');
const url='https://hc-ping.com/12345678-1234-1234-1234-123456789abc';
test('healthchecks sends empty POST with no credentials or redirects',async()=>{
 const {sendDispatchHeartbeat}=await load();
 for(const watchdog of [false,true]){
 let calls=0;
 await sendDispatchHeartbeat({watchdog,env:k=>k===(watchdog?'DASHBOARD_WATCHDOG_HEALTHCHECK_URL':'DASHBOARD_HEALTHCHECK_URL')?url:undefined,send:async(u,o)=>{calls++;assert.equal(u,url);assert.equal(o.method,'POST');assert.equal(o.redirect,'error');assert.equal(o.headers,undefined);assert.equal(o.body,undefined);assert.ok(o.signal);return {ok:true};}});
 assert.equal(calls,1);
 }
});
test('rejects unsafe URLs and failed requests',async()=>{
 const {sendDispatchHeartbeat}=await load();
 for(const bad of ['http://hc-ping.com/123','https://evil.example/123','https://hc-ping.com/123','https://hc-ping.com/12345678-1234-1234-1234-123456789abc/fail',url+'?x=1']){
 await assert.rejects(sendDispatchHeartbeat({env:()=>bad,send:()=>assert.fail('unexpected request')}),/heartbeat_target/);
 }
 await assert.rejects(sendDispatchHeartbeat({env:()=>url,send:async()=>({ok:false})}),/heartbeat_delivery/);
});
