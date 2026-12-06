import test from 'node:test';
import assert from 'node:assert/strict';
import {createDispatchMonitor,createMonitorWatchdog,flushMonitorAlerts} from '../supabase/functions/_shared/calendar-dispatch-monitor.mjs';
import {discoverPushBatch} from '../supabase/functions/_shared/calendar-push-discovery.mjs';
const env=k=>k==='DASHBOARD_MONITOR_CHANNEL'?undefined:k==='DASHBOARD_MONITOR_WEBHOOK_URL'?'https://alerts.example.invalid/hook':['DASHBOARD_MONITOR_WEBHOOK_SECRET','DASHBOARD_MONITOR_JOB_SECRET'].includes(k)?'x'.repeat(32):undefined;
test('aggregate recording, failed delivery and stable retry key',async()=>{
 const calls=[],keys=[];let fail=true;
 const db={async rpc(name,args){calls.push([name,args]);return {data:name.endsWith('record')?['overdue_pending','overdue_pending','untrusted']:name.endsWith('claim')?[{kind:'overdue_pending',event_id:'event',lease_token:'lease'}]:true};}};
 const send=async(url,opts)=>{keys.push(opts.headers['Idempotency-Key']);assert.deepEqual(JSON.parse(opts.body),{service:'dashboard-push-dispatch',kind:'overdue_pending'});return new Response(null,{status:fail?503:204});};
 const monitor=createDispatchMonitor({db,env,send,warn:()=>{}});
 const req=new Request('https://fixture.invalid');
 assert.equal((await monitor(req,async()=>Response.json({sent:2,scan_advanced:true,token:'never-log'}))).status,200);
 assert.equal(JSON.stringify(calls).includes('never-log'),false);assert.equal(calls.find(c=>c[0].endsWith('finish'))[1].p_ok,false);
 fail=false;await flushMonitorAlerts({db,env,send});assert.deepEqual(keys,['event','event']);assert.equal(calls.at(-1)[1].p_ok,true);
});
test('unauthorized watchdog and dispatch do not write; authorized watchdog independent',async()=>{
 let calls=[];const db={async rpc(name){calls.push(name);return {data:name.endsWith('watchdog')?true:[]};}};
 const watchdog=createMonitorWatchdog({db,env});const req=new Request('https://fixture.invalid',{method:'POST'});
 assert.equal((await watchdog(req)).status,403);assert.equal(calls.length,0);
 const monitor=createDispatchMonitor({db,env});assert.equal((await monitor(req,async()=>new Response(null,{status:403}))).status,403);assert.equal(calls.length,0);
 const res=await watchdog(new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer '+'x'.repeat(32)}}));assert.deepEqual(await res.json(),{missing:true});
 assert.deepEqual(calls,['dashboard_push_monitor_watchdog','dashboard_push_monitor_claim']);
});
test('empty scan is not progress, successful full small scan is',async()=>{
 for(const size of [0,1]){
 const db={async rpc(name){return {data:name.endsWith('cursor')?(name.includes('advance')?true:null):0};},from(){const q={select:()=>q,order:()=>q,limit:()=>Promise.resolve({data:Array.from({length:size},()=>({id:'s',user_id:'u'}))})};return q;}};
 const res=await discoverPushBatch(db,async()=>[],new Date(),10);assert.equal(res.scan_advanced,size===1);
 }
});
