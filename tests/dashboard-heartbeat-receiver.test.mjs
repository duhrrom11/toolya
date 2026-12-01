import test from 'node:test';
import assert from 'node:assert/strict';
import {transition} from '../ops/dashboard-heartbeat/worker.mjs';
test('missing heartbeat emits one durable event at five minutes',()=>{
 let s=transition(null,0,true);
 s=transition(s,299999);assert.equal(s.pending.length,0);
 s=transition(s,300000);assert.equal(s.pending[0].kind,'missing');
 const id=s.pending[0].id;
 s=transition(JSON.parse(JSON.stringify(s)),360000);
 assert.equal(s.pending.length,1);assert.equal(s.pending[0].id,id);
});
test('recovery emits once and subsequent outage has new identity',()=>{
 let s=transition(transition(null,0,true),300000);
 s=transition(s,310000,true);assert.equal(s.pending[1].kind,'recovered');
 s=transition(s,320000,true);assert.equal(s.pending.length,2);
 s=transition(s,620000);assert.equal(s.pending.length,3);
 assert.equal(new Set(s.pending.map(e=>e.id)).size,3);
});

test('pending delivery alarm is not postponed by another tick',async()=>{
 const {Monitor}=await import('../ops/dashboard-heartbeat/worker.mjs');
 let state=transition(transition(null,0,true),300000),alarm=123,scheduled=0;
 const storage={get:async()=>state,put:async(k,v)=>{state=v;},transaction:async fn=>fn(storage),getAlarm:async()=>alarm,setAlarm:async v=>{alarm=v;scheduled++;}};
 const monitor=new Monitor({storage},{});
 await monitor.fetch(new Request('https://internal/tick',{method:'POST'}));
 assert.equal(scheduled,0);
 assert.equal(alarm,123);
 alarm=null;
 await monitor.fetch(new Request('https://internal/tick',{method:'POST'}));
 assert.equal(scheduled,1);
});

test('watchdog and dispatcher alarms have distinct identities',()=>{
 const a=transition(transition(null,0,true),300000,false,'dashboard-push-dispatch');
 const b=transition(transition(null,0,true),300000,false,'dashboard-monitor-watchdog');
 assert.notEqual(a.pending[0].id,b.pending[0].id);
 assert.equal(b.pending[0].service,'dashboard-monitor-watchdog');
});
test('receiver routes watchdog only with its separate credential',async()=>{
 const {default:worker}=await import('../ops/dashboard-heartbeat/worker.mjs');
 const calls=[];
 const env={HEARTBEAT_SECRET:'a'.repeat(32),WATCHDOG_HEARTBEAT_SECRET:'b'.repeat(32),MONITOR:{idFromName:n=>n,get:n=>({fetch:async()=>{calls.push(n);return new Response(null,{status:204});}})}};
 const req=secret=>new Request('https://example.test/heartbeat',{method:'POST',headers:{Authorization:'Bearer '+secret,'X-Heartbeat-Service':'dashboard-monitor-watchdog'},body:JSON.stringify({service:'dashboard-monitor-watchdog'})});
 assert.equal((await worker.fetch(req(env.HEARTBEAT_SECRET),env)).status,403);
 assert.equal((await worker.fetch(req(env.WATCHDOG_HEARTBEAT_SECRET),env)).status,204);
 assert.deepEqual(calls,['watchdog']);
});
