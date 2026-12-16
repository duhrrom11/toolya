import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimatedBill,costDifference,tariffDifference} from '../tools/meters/tariff-preview.mjs';
test('compares only the days on the changed rate, with explicit no-change result',()=>{
 const row={annualUnits:3650,price:.30};
 assert.equal(costDifference(row,'0,35',90),4500);
 assert.equal(costDifference(row,'0.20',90),-9000);
 assert.equal(costDifference(row,'0.30',365),0);
});
test('refuses missing rates, invalid dates and unavailable forecasts',()=>{
 const row={annualUnits:3650,price:.30};
 for(const option of ['', 'NaN','1.2.3','-1','1e2'])assert.equal(costDifference(row,option,90),null);
 assert.equal(costDifference(row,'0.35',366),null);
 assert.equal(costDifference(null,'0.35',180),null);
});

test('includes fixed charges for the same period, preserving the usage-only view when omitted',()=>{
 const row={annualUnits:3650,price:.30};
 assert.deepEqual(tariffDifference(row,'0,35',90,'70','10'),{usage:4500,fixed:-6000,total:-1500});
 assert.deepEqual(tariffDifference(row,'0,35',90,'',''),{usage:4500,fixed:null,total:4500});
 assert.equal(tariffDifference(row,'0,35',90,'','10'),null);
 assert.equal(tariffDifference(row,'0,35',90,'0','-10'),null);
});
test('annual bill distinguishes actual payments, credit, explicit zero and missing data',()=>{
 const row={annualUnits:100,price:.30};
 assert.deepEqual(estimatedBill(row,'10','35'),{usage:3000,total:4000,balance:500});
 assert.equal(estimatedBill(row,'10','45').balance,-500);
 assert.equal(estimatedBill(row,'0','30').balance,0);
 assert.equal(estimatedBill(row,'0',''),null);
 assert.equal(estimatedBill({...row,price:null},'0','0'),null);
 assert.equal(estimatedBill({annualUnits:1,price:1.005},'0','0').total,101);
});
