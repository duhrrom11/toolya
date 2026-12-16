import {test} from 'node:test';
import assert from 'node:assert/strict';
import {costDifference} from '../tools/meters/tariff-preview.mjs';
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
