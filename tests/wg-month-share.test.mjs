import {test} from 'node:test';
import assert from 'node:assert/strict';
import {billingDays,monthShare} from '../tools/housemates/month-share.mjs';
test('uses the right calendar month, including leap century rules',()=>{
 assert.equal(billingDays('2024-02'),29);
 assert.equal(billingDays('2026-02'),28);
 assert.equal(billingDays('2000-02'),29);
 assert.equal(billingDays('2100-02'),28);
 assert.equal(billingDays('2026-11'),30);
 assert.equal(billingDays('2026-01'),31);
 assert.equal(billingDays('2026-13'),null);
});
test('a changing household divides equally on each day, not across the whole month by headcount',()=>{
 const split=monthShare(30000,30,[{from:1,to:30},{from:16,to:30}]);
 assert.deepEqual(split,{members:[22500,7500],unassigned:0,emptyDays:0});
 assert.deepEqual(monthShare(30000,30,[{from:1,to:10},{from:21,to:30},null]),{members:[10000,10000,0],unassigned:10000,emptyDays:10});
});
test('unassigned days and ties never create or lose a cent',()=>{
 const day={from:1,to:31};
 for(const value of [0,1,101,999999999]){
  const split=monthShare(value,31,[day,day,{from:12,to:21}]);
  assert.equal(split.members.reduce((a,b)=>a+b,split.unassigned),value);
 }
 assert.deepEqual(monthShare(1,31,[day,day]).members,[1,0]);
 assert.deepEqual(monthShare(123,31,[null]),{members:[0],unassigned:123,emptyDays:31});
 assert.equal(monthShare(120,30,[{from:31,to:31}]),null);
});
