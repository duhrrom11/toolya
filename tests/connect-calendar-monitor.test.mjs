import test from 'node:test';
import assert from 'node:assert/strict';
import {createDispatchMonitor} from '../supabase/functions/_shared/calendar-dispatch-monitor.mjs';
test('records only aggregate metrics and sends deduplicated configured alarm',async()=>{
 const rpc=[],sent=[];let t=0;
 const monitor=createDispatchMonitor({db:{async rpc(name,args){rpc.push([name,args]);return {data:name.endsWith('record')?['overdue_pending','overdue_pending','untrusted']:true};}},env:k=>k.endsWith('URL')?'https://alerts.example.invalid/hook':'x'.repeat(32),clock:()=>t+=12,send:async(url,opts)=>{sent.push([url,JSON.parse(opts.body)]);return new Response(null,{status:204});}});
 const result=await monitor(new Request('https://fixture.invalid'),async()=>Response.json({sent:2,failed:0,scan_advanced:true,token:'never-log',owner:'never-log'}));
 assert.equal(result.status,200);assert.equal(rpc.length,2);assert.equal(rpc[0][1].p_sent,2);assert.equal(rpc[0][1].p_scan_advanced,true);assert.equal(JSON.stringify(rpc).includes('never-log'),false);assert.deepEqual(sent,[['https://alerts.example.invalid/hook',{service:'dashboard-push-dispatch',kind:'overdue_pending'}]]);
});
test('forbidden caller causes no writes; unavailable monitoring preserves dispatch result',async()=>{
 let calls=0,warnings=0;const monitor=createDispatchMonitor({db:{async rpc(){calls++;throw Error('private');}},env:()=>undefined,warn:()=>warnings++});
 const req=new Request('https://fixture.invalid');
 assert.equal((await monitor(req,async()=>new Response(null,{status:403}))).status,403);assert.equal(calls,0);
 assert.equal((await monitor(req,async()=>Response.json({failed:1},{status:503}))).status,503);assert.equal(calls,1);assert.equal(warnings,1);
});
