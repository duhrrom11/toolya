import {test} from 'node:test';
import assert from 'node:assert/strict';
import {euroCents,giftBudget,giftBudgetDetails} from '../tools/wishes/budget-preview.mjs';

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

test('unpriced gifts yield a conservative cap rather than a false remaining total',()=>{
 const r=giftBudgetDetails(['14.90'],4000,'3,99',2,3);
 assert.deepEqual(r,{total:1889,balance:2111,shippingKnown:true,missing:2,contributors:3,remainingAverage:1055,split:null});
 const absent=giftBudgetDetails(['14.90'],4000,'',0,3);
 assert.equal(absent.shippingKnown,false);
 assert.equal(absent.split,null);
 assert.equal(giftBudgetDetails(['14.90'],4000,'oops',0,3),null);
});
test('group budget accounts for every cent after shipping and never suggests a cap over budget',()=>{
 const m=giftBudgetDetails(['15'],1000,'0,01',0,3);
 assert.deepEqual(m.split,{lower:500,extra:1}); assert.equal(m.balance,-501);
 assert.equal(giftBudgetDetails(['15'],1000,'0,01',1,3).remainingAverage,null);
});
