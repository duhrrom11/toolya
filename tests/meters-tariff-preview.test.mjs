import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimatedBill,costDifference,tariffDifference,reconcileBill} from '../tools/meters/tariff-preview.mjs';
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

const invoice={from:'2026-01-01',to:'2026-01-31',units:'100',rate:'0,30',standing:'10',payments:[{proof:'A1',amount:'20'},{proof:'A2',amount:'15'}]};
test('billing period uses actual consumption, fixed charge and confirmed individual receipts',()=>{
 assert.deepEqual(reconcileBill(invoice),{days:31,usage:3000,total:4000,paid:3500,balance:500,count:2});
 assert.equal(reconcileBill({...invoice,from:'2024-02-01',to:'2024-02-29'}).days,29);
 assert.equal(reconcileBill({...invoice,units:'1',rate:'1.005',standing:'0',payments:[],noPayments:true}).balance,101);
 assert.equal(reconcileBill({...invoice,payments:[{proof:'X',amount:'45'}]}).balance,-500);
});
test('receipt labels must be unique, even with whitespace/case or compatibility characters',()=>{
 assert.deepEqual(reconcileBill({...invoice,payments:[{proof:'A1',amount:'20'},{proof:' Ａ１ ',amount:'20'}]}),{error:'duplicate-proof'});
 assert.equal(reconcileBill({...invoice,payments:[{proof:'a',amount:'20'},{proof:'b',amount:'20'}]}).balance,0);
});
test('invalid periods, incomplete receipts and unspecified zero payments cannot give a result',()=>{
 for(const bad of [{from:'2026-02-30'},{to:'2025-12-31'},{units:''},{units:'-1'},{rate:'1e2'},{standing:''},{payments:[]},
  {noPayments:true},{payments:[{proof:'',amount:'2'}]},{payments:[{proof:'x',amount:'0'}]}])assert.equal(reconcileBill({...invoice,...bad}),null);
 assert.equal(reconcileBill({...invoice,payments:[],noPayments:true}).balance,4000);
});
