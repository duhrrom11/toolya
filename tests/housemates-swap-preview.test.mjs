import test from 'node:test';
import assert from 'node:assert/strict';
import {timeChanges,openHouseholdTasks,swapPreview} from '../tools/housemates/swap-preview.mjs';
test('uses only open named assignments and does not change task records',()=>{
 const snapshot=[
  {id:1,task:'Bins',assignee:'Kim',private:'do not copy'},
  {id:2,task:'Kitchen',assignee:'Kai'},
  {id:3,task:'Dog duty',assignee:'Kim'},
  {id:4,task:'Already done',assignee:'Kai',done:true},
  {id:5,task:'Unassigned',assignee:''}
 ],before=structuredClone(snapshot),tasks=openHouseholdTasks(snapshot);
 assert.deepEqual(tasks.map(t=>t.id),[1,2,3]);
 assert.equal(swapPreview(tasks,1,1),null);
 assert.equal(swapPreview(tasks,1,3),null);
 assert.equal(swapPreview(tasks,1,4),null);
 assert.deepEqual(swapPreview(tasks,1,2),[{task:'Bins',before:'Kim',after:'Kai'},{task:'Kitchen',before:'Kai',after:'Kim'}]);
 assert.deepEqual(snapshot,before);
 assert.doesNotMatch(JSON.stringify(tasks),/private|Already done|Unassigned/);
});
test('time gained and spent cancels out and missing durations stay unknown',()=>{
 assert.deepEqual(timeChanges('60','15'),[-45,45]);
 assert.deepEqual(timeChanges('15','60'),[45,-45]);
 assert.deepEqual(timeChanges('5','5'),[0,0]);
 assert.deepEqual(timeChanges('',''),[]);
 for(const x of ['','0','-1','1.5','2e1'])assert.equal(timeChanges(x,'60'),null);
});
