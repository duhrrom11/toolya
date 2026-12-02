import test from 'node:test';
import assert from 'node:assert/strict';
import {inferAmountFormat,inferDateFormat} from '../tools/budget/bank-format.mjs';
test('amount formats',()=>{
 assert.equal(inferAmountFormat(['1.234,56','-12,30']),'de');
 assert.equal(inferAmountFormat(['1,234.56','-12.30']),'en');
 assert.equal(inferAmountFormat(['12','-20']),'de');
 assert.equal(inferAmountFormat(['12,30','12.30']),null);
 assert.equal(inferAmountFormat(['']),null);
});
test('date formats',()=>{
 assert.equal(inferDateFormat(['2026-12-01']),'ISO');
 assert.equal(inferDateFormat(['13/12/2026','01/12/2026']),'DMY');
 assert.equal(inferDateFormat(['12/13/2026']),'MDY');
 assert.equal(inferDateFormat(['01/12/2026']),null);
 assert.equal(inferDateFormat(['31/02/2026']),null);
});