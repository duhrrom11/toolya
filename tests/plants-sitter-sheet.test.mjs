import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sitterTasks,sitterHtml,tasksForHelper} from '../tools/plants/sitter-sheet.mjs';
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
test('checked and moist never means watered or a second outstanding task',()=>{
 const rows=[{id:1,name:'Palm',due:'2026-12-17'},{id:2,name:'Fern',due:'2026-12-18'}];
 const tasks=sitterTasks(rows,new Set([1,2]),'2026-12-17','2026-12-20',new Map(),new Map([[1,'moist'],[2,'invalid']]));
 const html=sitterHtml(tasks,true);
 assert.match(html,/still moist/);
 assert.doesNotMatch(html,/Already watered/);
 assert.equal(html.match(/type="radio"/g).length,3);
 assert.equal(html.match(/<fieldset>/g).length,1);
 assert.equal(html.match(/Palm/g).length,1);
 assert.equal(rows[0].checked,undefined);
});

test('two helper copies partition unique selected tasks without leaking other plants or original IDs',()=>{
 const rows=[{id:1,name:'PRIVATE ALPHA',due:'2026-12-17',location:'SECRET'},
  {id:1,name:'PRIVATE ALPHA',due:'2026-12-18'},{id:2,name:'PRIVATE BETA',due:'2026-12-18'},{id:3,name:'Unassigned pot',due:'2026-12-18'}];
 const tasks=sitterTasks(rows,new Set([1,2,3]),'2026-12-17','2026-12-20',new Map([[1,'Blue pot'],[2,'Tall pot']]),new Map([[1,'moist']]),new Map([[1,'A'],[2,'B']]));
 assert.equal(tasks.length,3);assert.equal(tasksForHelper(tasks,'A').length,1);assert.equal(tasksForHelper(tasks,'B').length,1);
 const first=sitterHtml(tasks,true,'A'),second=sitterHtml(tasks,true,'B');
 assert.match(first,/Blue pot.*still moist/);assert.doesNotMatch(first,/Tall pot|Unassigned pot|PRIVATE|SECRET|type="radio"/);
 assert.match(second,/Tall pot/);assert.doesNotMatch(second,/Blue pot|Unassigned pot|PRIVATE|SECRET/);
 assert.equal(second.match(/type="radio"/g).length,3);
 assert.equal(second.match(/name="check-1"/g).length,3);
 assert.match(second,/value="moist"/);assert.match(second,/value="watered"/);
 assert.match(sitterHtml(tasks,true),/Unassigned pot/);
 assert.throws(()=>sitterHtml(tasks,true,'<script>'));
});
