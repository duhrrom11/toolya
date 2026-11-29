import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/wishes/gift-planner.mjs',import.meta.url),'utf8');
function budgetFixture(){
 const start=source.indexOf("$('saveBudget').addEventListener");
 const end=source.indexOf("$('form').addEventListener",start);
 assert.ok(start>=0&&end>start);
 let handler,resolve,reject;
 const pending=new Promise((a,b)=>{resolve=a;reject=b});
 const fields={budgetOccasion:{value:'occasion'},budgetAmount:{value:'42'},saveBudget:{disabled:false}};
 fields.saveBudget.addEventListener=(_,fn)=>handler=fn;
 const occasion={budget_amount:10},messages=[],filters=[];
 const db={from:()=>({update:()=>({eq:(key,value)=>{filters.push([key,value]);return {eq:(key,value)=>{filters.push([key,value]);return {select:()=>({single:()=>pending})}}}}})})};
 const state=new Function('$','db','number','invalid','feedback','byId','render',"let user={id:'owner'};"+source.slice(start,end)+"return {switchOwner:()=>user={id:'other'}};")(id=>fields[id],db,()=>42,()=>{},(_,m)=>messages.push(m),()=>occasion,()=>{});
 return {run:handler,resolve,reject,fields,occasion,messages,filters,...state};
}
test('budget save requires confirmed row and unlocks after rejection',async()=>{
 const f=budgetFixture();const p=f.run();f.reject(Error('offline'));await p;
 assert.equal(f.fields.saveBudget.disabled,false);assert.equal(f.occasion.budget_amount,10);assert.match(f.messages[0],/nicht gespeichert/);
});
test('budget response for a previous owner does not change current state',async()=>{
 const f=budgetFixture();const p=f.run();f.switchOwner();f.resolve({data:{id:'occasion'}});await p;
 assert.equal(f.occasion.budget_amount,10);assert.deepEqual(f.messages,[]);assert.deepEqual(f.filters,[['id','occasion'],['user_id','owner']]);
});
test('budget confirmation preserves newer input',async()=>{
 const f=budgetFixture();const p=f.run();f.fields.budgetAmount.value='99';f.resolve({data:{id:'occasion'}});await p;
 assert.equal(f.occasion.budget_amount,42);assert.equal(f.fields.budgetAmount.value,'99');
});
test('coordination rejection is a recoverable failure',async()=>{
 const start=source.indexOf('async function loadCoordination()'),end=source.indexOf('async function importReservedWish()',start);
 const status={textContent:''};
 const run=new Function('$','db',"let user={id:'owner'},coordination=new Map();"+source.slice(start,end)+"return loadCoordination;")(()=>status,{rpc:async()=>{throw Error('offline')}});
 assert.equal(await run(),false);assert.match(status.textContent,/nicht verfügbar/);
});
