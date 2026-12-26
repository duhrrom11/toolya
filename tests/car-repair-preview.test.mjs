import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mileageThreshold,annualHistory,ownershipScenario,repairScenario,runningCostBreakdown,monthlyMileageCosts} from '../tools/car/repair-preview.mjs';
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

test('resale estimates can change the ownership comparison without changing cash out',()=>{
 const fields=['1200','1800','7000','4600','1200'];
 assert.deepEqual(ownershipScenario(fields,'4000','5600'),{
  cash:{keep:300000,change:360000,difference:60000},
  ownership:{keep:360000,change:260000,difference:-100000},incomplete:false});
 assert.equal(ownershipScenario(fields,'','').ownership,null);
 assert.equal(ownershipScenario(fields,'4000','').incomplete,true);
 assert.equal(ownershipScenario(['0','0','0','0'],'',''),null);
});
test('monthly distance crossover handles ties, missing inputs and parallel costs',()=>{
 assert.deepEqual(mileageThreshold(['200','0,20','300','0.10']),{distance:1000,lower:'replace'});
 assert.equal(mileageThreshold(['','0','300','0']),null);
 assert.deepEqual(mileageThreshold(['5','1','5','1']),{distance:null,lower:'equal'});
 assert.deepEqual(mileageThreshold(['9','1','5','1']),{distance:null,lower:'replace'});
 assert.deepEqual(mileageThreshold(['9','0','10','1']),{distance:null,lower:'keep'});
});

test('separate running expenses must be complete and sum exactly without the lump sums',()=>{
 assert.deepEqual(runningCostBreakdown(['300','225','100','150','225'],['400','100','0','0','0']),{keep:100000,replace:50000});
 assert.equal(runningCostBreakdown(['300','225','100','150',''],['400','100','0','0','0']),null);
 assert.equal(runningCostBreakdown(['0','0','0','0','0'],['0','0','0','0','-1']),null);
 assert.equal(runningCostBreakdown(['9999999','9999999','0','0','0'],['0','0','0','0','0']),null);
 assert.deepEqual(repairScenario(['1200','1000','7000','4600','500']),{keep:220000,change:290000,difference:70000});
});
test('monthly costs match exactly at the crossover and compare both sides at the planned distance',()=>{
 const values=['200','0,20','300','0.10'];
 assert.deepEqual(monthlyMileageCosts(values,'1000'),{keep:40000,replace:40000,difference:0});
 assert.deepEqual(monthlyMileageCosts(values,'1200'),{keep:44000,replace:42000,difference:-2000});
 assert.deepEqual(monthlyMileageCosts(values,'0'),{keep:20000,replace:30000,difference:10000});
 for(const bad of ['','-1','1.5','100000'])assert.equal(monthlyMileageCosts(values,bad),null);
});
