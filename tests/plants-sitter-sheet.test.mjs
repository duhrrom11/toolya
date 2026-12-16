import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sitterTasks,sitterHtml} from '../tools/plants/sitter-sheet.mjs';
test('selected plants only, show dates due before cover, never invent repeat dates',()=>{
 const rows=[{id:1,name:'Palm',due:'2026-12-17',note:'SECRET'},
  {id:2,name:'Fern',due:'2026-12-22'},{id:3,name:'Mint',due:'2027-01-02'}];
 assert.deepEqual(sitterTasks(rows,new Set([1,3]),'2026-12-18','2026-12-25'),[{name:'Palm',due:'2026-12-17',early:true}]);
 assert.deepEqual(sitterTasks(rows,new Set([1]),'2026-12-32','2027-01-05'),[]);
});
test('offline checklist escapes the user-entered plant name and omits extra properties',()=>{
 const exportText=sitterHtml([{name:'<script>fern</script>',due:'2026-12-17',early:true,note:'SECRET'}],true);
 assert.match(exportText,/&lt;script&gt;fern&lt;\/script&gt;/);
 assert.match(exportText,/due before cover starts/);
 assert.doesNotMatch(exportText,/<script>|SECRET/);
});
test('optional shared labels distinguish plants without disclosing their original names or locations',()=>{
 const rows=[{id:1,name:'Same secret name',location:'SECRET',due:'2027-01-03'},{id:2,name:'Same secret name',due:'2027-01-03'}];
 const tasks=sitterTasks(rows,new Set([1,2]),'2027-01-02','2027-01-06',new Map([[1,' Blue pot '],[2,'Large pot']]));
 assert.deepEqual(tasks.map(row=>row.name),['Blue pot','Large pot']);
 assert.doesNotMatch(sitterHtml(tasks,false),/secret/i);
});
