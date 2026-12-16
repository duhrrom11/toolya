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
