import {test} from 'node:test';
import assert from 'node:assert/strict';
import {annualHistory,repairScenario} from '../tools/car/repair-preview.mjs';
test('compares cents without silently treating unfilled values as zero',()=>{
 assert.deepEqual(repairScenario(['1200','1800','7000','4600','1200']),{keep:300000,change:360000,difference:60000});
 assert.deepEqual(repairScenario(['0','50,55','800','1000','0']),{keep:5055,change:-20000,difference:-25055});
 assert.equal(repairScenario(['','1800','7000','4600','1200']),null);
});
test('uses only recorded positive costs in the selected car’s last 365 days',()=>{
 assert.deepEqual(annualHistory([
  {carId:1,date:'2026-02-31',cost:900},{carId:1,date:'2026-12-17',cost:500},
  {carId:2,date:'2026-12-15',cost:55},{carId:1,date:'2025-12-16',cost:300},
  {carId:1,date:'2025-12-17',cost:10.20},{carId:1,date:'2026-12-16',cost:15.10}
 ],1,'2026-12-16'),{count:2,total:2530});
});
