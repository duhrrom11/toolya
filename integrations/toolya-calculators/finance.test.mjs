import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateHousehold as household,calculateReserve as reserve} from './finance.mjs';
import {reserveMonthly} from '../../tools/budget/budget-planning.mjs';
const a={memberCount:3,expenses:[{payer:1,amountCents:10000}]};
const b={targetCents:100000,savedCents:20000,asOf:'2026-12-11',due:'2027-03-01'};
test('equal split preserves every cent and is deterministic',()=>{
 const x=household(a);
 assert.equal(x.totalExpenseCents,10000);
 assert.deepEqual(x.netBalances,[{member:1,balanceCents:6666},{member:2,balanceCents:-3333},{member:3,balanceCents:-3333}]);
 assert.deepEqual(x.transfers,[{from:2,to:1,amountCents:3333},{from:3,to:1,amountCents:3333}]);
 const y={memberCount:3,expenses:[{payer:3,amountCents:1,splitWith:[3,2,1]}]};
 const before=JSON.stringify(y);
 assert.deepEqual(household(y).transfers,[{from:1,to:3,amountCents:1}]);
 assert.equal(JSON.stringify(y),before);
});
test('partial split, payer outside split, multiple expenses, self-only and empty',()=>{
 const x=household({memberCount:3,expenses:[{payer:1,amountCents:9000,splitWith:[2,3]},{payer:2,amountCents:3000},{payer:3,amountCents:100,splitWith:[3]}]});
 assert.deepEqual(x.netBalances.map(v=>v.balanceCents),[8000,-2500,-5500]);
 assert.deepEqual(x.transfers,[{from:3,to:1,amountCents:5500},{from:2,to:1,amountCents:2500}]);
 assert.equal(x.totalExpenseCents,12100);
 assert.deepEqual(household({memberCount:2,expenses:[]}).transfers,[]);
 assert.deepEqual(household({memberCount:2,expenses:[{payer:1,amountCents:0}]}).transfers,[]);
});
test('50 bounded synthetic expenses; every balance and transfer reconciles exactly',()=>{
 let seed=731;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let trial=0;trial<100;trial++){
  const memberCount=2+rand(19);
  const expenses=Array.from({length:50},()=>({payer:1+rand(memberCount),amountCents:rand(1000000001),splitWith:Array.from({length:memberCount},(_,i)=>i+1).filter(()=>rand(3)!==0)})).map(e=>({...e,splitWith:e.splitWith.length?e.splitWith:[e.payer]}));
  const result=household({memberCount,expenses});
  assert.equal(result.totalExpenseCents,expenses.reduce((s,e)=>s+e.amountCents,0));
  const balances=new Map(result.netBalances.map(v=>[v.member,v.balanceCents]));
  assert.equal([...balances.values()].reduce((s,v)=>s+v,0),0);
  assert.ok(result.transfers.length<=memberCount-1);
  for(const t of result.transfers){assert.ok(t.amountCents>0&&Number.isSafeInteger(t.amountCents)&&t.from!==t.to);balances.set(t.from,balances.get(t.from)+t.amountCents);balances.set(t.to,balances.get(t.to)-t.amountCents);}
  assert.ok([...balances.values()].every(v=>v===0));
  assert.deepEqual(result,household({memberCount,expenses}));
 }
 const max=household({memberCount:20,expenses:Array.from({length:50},()=>({payer:1,amountCents:1000000000}))});
 assert.equal(max.totalExpenseCents,50000000000);
});
test('invalid WG amounts, membership and unrelated fields rejected',()=>{
 for(const x of [null,{}, {...a,memberCount:1},{...a,memberCount:21},{...a,expenses:Array(51).fill(a.expenses[0])},{...a,expenses:[{payer:4,amountCents:1}]},{...a,expenses:[{payer:1,amountCents:-1}]},{...a,expenses:[{payer:1,amountCents:.5}]},{...a,expenses:[{payer:1,amountCents:1000000001}]},{...a,expenses:[{payer:1,amountCents:1,splitWith:[]}]},{...a,expenses:[{payer:1,amountCents:1,splitWith:[2,2]}]},{...a,expenses:[{payer:1,amountCents:1,splitWith:[4]}]},{...a,expenses:[{payer:1,amountCents:'100'}]},{...a,expenses:[{payer:1,amountCents:1,name:'synthetic'}]}])assert.throws(()=>household(x));
});
test('reserve uses inclusive months, ceiling cents and exact original function',()=>{
 const x=reserve(b);assert.deepEqual(x,{currency:'EUR',remainingCents:80000,months:4,monthlyCents:20000,status:'planned',convention:'inclusive_calendar_months_minimum_one',toolUrl:'https://toolya.app/tools/budget/'});
 const cases=[b,{...b,targetCents:100,savedCents:0,due:'2027-02-01'},{...b,due:'2026-12-10'},{...b,due:b.asOf},{...b,savedCents:b.targetCents},{...b,savedCents:b.targetCents+1},{...b,asOf:'2024-02-29',due:'2024-03-31'},{...b,asOf:'1900-01-01',due:'2200-12-31'}];
 for(const v of cases)assert.equal(reserve(v).monthlyCents,reserveMonthly({id:'mcp-reserve',title:'Reserve',target:v.targetCents,saved:v.savedCents,due:v.due},v.asOf));
 assert.equal(reserve(cases[1]).monthlyCents,34);assert.equal(reserve(cases[2]).status,'overdue');assert.equal(reserve(cases[2]).months,1);assert.equal(reserve(cases[3]).status,'due_today');assert.equal(reserve(cases[4]).monthlyCents,0);assert.equal(reserve(cases[5]).status,'funded');
});
test('reserve rejects bad dates, monetary fractions, invalid target and account fields',()=>{
 for(const x of [null,{}, {...b,targetCents:0},{...b,savedCents:-1},{...b,savedCents:.1},{...b,targetCents:1000000001},{...b,due:'2026-02-29'},{...b,asOf:'2026-13-01'},{...b,asOf:' 2026-12-11'},{...b,due:'2201-01-01'},{...b,savedCents:'100'},{...b,accountId:'synthetic'}])assert.throws(()=>reserve(x));
});
