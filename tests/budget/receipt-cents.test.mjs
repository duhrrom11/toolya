import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptCents} from '../../tools/budget/budget-capture-ui.mjs';
test('templates accept receipt decimal formats',()=>{
 for(const [raw,cents] of [['42,80',4280],['42.80',4280],['1.234,56',123456],['1,234.56',123456],['42',4200],['1234,5',123450]])assert.equal(receiptCents(raw),cents,raw);
});
test('templates reject ambiguous, nonpositive and invalid amounts',()=>{
 for(const raw of ['1.234','1,234','1.234.567','','1e3','42,805','abc','0','-5','+5','9007199254740992'])assert.throws(()=>receiptCents(raw),RangeError,raw);
});
