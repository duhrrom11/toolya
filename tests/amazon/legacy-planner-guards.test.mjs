import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../tools/wishes/gift-planner.mjs',import.meta.url),'utf8');
test('blank amounts are not silently zero',()=>{
 const line=source.match(/^const number=.*;$/m)[0];
 let value='';
 const number=new Function('$',line+'return number;')(()=>({value}));
 for(const [input,expected] of [['',null],['  ',null],['0',0],['12.5',12.5],['-1',null],['abc',null]]){value=input;assert.equal(number('amount'),expected)}
});
function fixture(){
 const start=source.indexOf('let productSearchRevision=0;');
 const end=source.indexOf("$('searchProducts').addEventListener",start);
 assert.ok(start>=0&&end>start);
 const fields={productQuery:{value:'book'},productResults:{items:['previous'],replaceChildren(){this.items=[]}},productSearchStatus:{textContent:''},searchProducts:{disabled:false}};
 let finish;
 const pending=new Promise(resolve=>{finish=resolve});
 const db={from:()=>({select:()=>({ilike:()=>({order:()=>({limit:()=>pending})})})})};
 const search=new Function('$','db','document',"let user={id:'owner'};"+source.slice(start,end)+"return searchProducts;")(id=>fields[id],db,{});
 return {fields,finish,search};
}
test('in-flight search cannot erase a newer query or previous results',async()=>{
 const {fields,finish,search}=fixture();const p=search();fields.productQuery.value='new query';finish({data:[],error:null});await p;
 assert.equal(fields.productQuery.value,'new query');assert.deepEqual(fields.productResults.items,['previous']);assert.equal(fields.searchProducts.disabled,false);
});
test('failed search preserves previous results',async()=>{
 const {fields,finish,search}=fixture();const p=search();finish({error:Error('offline')});await p;
 assert.deepEqual(fields.productResults.items,['previous']);assert.match(fields.productSearchStatus.textContent,/fehlgeschlagen/);assert.equal(fields.searchProducts.disabled,false);
});
