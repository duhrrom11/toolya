import {test} from 'node:test';
import assert from 'node:assert/strict';
import {partialReturn,partialReturnHtml} from '../tools/loans/partial-return.mjs';
test('unchecked is separate from missing and returned; blank lines do not count',()=>{
 assert.deepEqual(partialReturn([{name:' cable ',state:'returned'},{name:' charger',state:'unchecked'},
  {name:'Case',state:'missing'},{name:' ',state:'missing'}]).totals,{returned:1,missing:1,unchecked:1});
 assert.equal(partialReturn([{name:'Cable',state:'lost'}]),null);
});
test('printable checklist does not include unrelated data or execute titles',()=>{
 const html=partialReturnHtml('<x>',partialReturn([{name:'<script>',state:'missing',contact:'PRIVATE'}]),true);
 assert.match(html,/&lt;x&gt;/);assert.match(html,/&lt;script&gt; · Still missing/);
 assert.doesNotMatch(html,/<script>|PRIVATE/);
});
test('private drafts only apply to the selected loan and preserve all three states',async()=>{
 const {readReturnDraft}=await import('../tools/loans/partial-return.mjs');
 const item={id:1,title:'Projector'};
 const draft={format:'toolya-return-draft-v1',loan:1,title:'Projector',
  parts:[{name:'Plug',state:'missing'},{name:'Case',state:'returned'},{name:'Remote',state:'unchecked'}]};
 const open=(data,item)=>readReturnDraft(JSON.stringify(data),item);
 assert.deepEqual(open(draft,item).parts,draft.parts);
 assert.equal(open(draft,{...item,id:2}),null);
 assert.equal(open(draft,{...item,title:'Other'}),null);
 assert.equal(open({...draft,parts:[null]},item),null);
 assert.equal(open({...draft,parts:[{name:'x',state:'lost'}]},item),null);
 assert.equal(open({...draft,parts:Array(31).fill(draft.parts[0])},item),null);
});
test('four of five returned, only the missing part crosses into the move',async()=>{
 const {movingParts}=await import('../tools/loans/partial-return.mjs');
 const {readMissingParts}=await import('../tools/moving/moving-helper-sheet.mjs');
 const receipt=partialReturn(['Camera','Case','Lens','Plug','Cable'].map((name,i)=>({name,state:i===4?'missing':'returned'})));
 assert.equal(receipt.totals.returned,4);
 const file=movingParts({...receipt,title:'PRIVATE',deposit:250});
 assert.deepEqual(readMissingParts(file),['Cable']);
 assert.doesNotMatch(file,/PRIVATE|Camera|deposit|250/);
 assert.equal(readMissingParts('{"format":"toolya-return-draft-v1","names":["private"]}'),null);
 assert.equal(readMissingParts('{"format":"toolya-missing-parts-v1","names":[null]}'),null);
 assert.equal(movingParts(partialReturn([{name:'Camera',state:'unchecked'}])),null);
});
