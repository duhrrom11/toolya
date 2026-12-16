import {test} from 'node:test';
import assert from 'node:assert/strict';
import {euroCents,giftBudget} from '../tools/wishes/budget-preview.mjs';

test('strict cent amounts do not interpret marketplace strings or missing prices as zero',()=>{
 assert.equal(euroCents('19,9'),1990);assert.equal(euroCents(0),0);
 for(const invalid of [null,'','1,000','12.345','$25','-3','1e2',NaN])assert.equal(euroCents(invalid),null);
});
test('count selected wishes once, multiply quantities and separate unknowns',()=>{
 const rows=[{id:'a',price:'12.20',quantity:2},{id:'a',price:99,quantity:1},
  {id:'b',price:null,quantity:1},{id:'c',price:99,quantity:1}];
 assert.deepEqual(giftBudget(rows,new Set(['a','b']),2000),{known:2440,unknown:1,balance:-440});
 assert.equal(giftBudget(rows,new Set(['missing']),2000),null);
});
