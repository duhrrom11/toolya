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
