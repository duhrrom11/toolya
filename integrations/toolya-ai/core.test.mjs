import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {spawnSync} from 'node:child_process';
import {scaleRecipe} from './skills/toolya-backstudio/scripts/scale.mjs';
const round=diameter=>({shape:'round',diameter});
const rect=(length,width)=>({shape:'rect',length,width});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b)),String(a)+' != '+b);
test('26 to 20 cm, original units, zero and fractional amounts',()=>{
 const input={source:round(26),target:round(20),amounts:[300,200,150,0,0.5]};
 const before=JSON.stringify(input);const r=scaleRecipe(input);
 close(r.factor,400/676);close(r.percentage,100*400/676);
 input.amounts.forEach((v,i)=>close(r.scaledAmounts[i],v*400/676));
 assert.equal(r.equalDepthAssumed,true);assert.equal(JSON.stringify(input),before);
 assert.equal(r.toolUrl,'https://toolya.app/tools/baking/');
});
test('existing website panArea parity for all combinations',()=>{
 const source=readFileSync(new URL('../../backform-rechner/rechner.js',import.meta.url),'utf8');
 const start=source.indexOf('function panArea(');const end=source.indexOf('\n}',start)+2;
 assert.ok(start>=0&&end>start);
 const existing=runInNewContext(source.slice(start,end)+'\npanArea');
 const area=p=>existing(p.shape,p.shape==='round'?p.diameter:p.length,p.width);
 for(const a of [round(26),rect(30,20),round(15.5)])for(const b of [round(20),rect(22,17.5),round(26)])close(scaleRecipe({source:a,target:b}).factor,area(b)/area(a));
});
test('explicit depths, both required, identity',()=>{
 close(scaleRecipe({source:{...rect(20,30),depth:4},target:{...rect(30,20),depth:6}}).factor,1.5);
 assert.equal(scaleRecipe({source:{...round(26),depth:5},target:{...round(26),depth:5}}).equalDepthAssumed,false);
 assert.equal(scaleRecipe({source:round(20),target:round(20)}).factor,1);
 assert.throws(()=>scaleRecipe({source:{...round(26),depth:5},target:round(20)}));
});
test('strict validation rejects malformed, unknown, nonfinite and excessive values',()=>{
 const valid={source:round(26),target:round(20)};
 for(const source of [null,round(0),round(-1),round(101),round(Infinity),round(NaN),round('26'),{shape:'oval',diameter:26},{...round(26),width:20},rect(20,undefined),{...round(26),depth:undefined}])assert.throws(()=>scaleRecipe({...valid,source}));
 for(const amounts of [null,[null],[-1],[Infinity],[NaN],['5'],[1000001],new Array(51).fill(1),new Array(1)])assert.throws(()=>scaleRecipe({...valid,amounts}));
 assert.throws(()=>scaleRecipe({...valid,account:'not allowed'}));
 assert.throws(()=>scaleRecipe(JSON.parse('{"source":{"shape":"round","diameter":26,"__proto__":{}},"target":{"shape":"round","diameter":20}}')));
});
test('local skill CLI works and invalid data produces no result',()=>{
 const cli=new URL('./skills/toolya-backstudio/scripts/scale-cli.mjs',import.meta.url);
 const run=input=>spawnSync(process.execPath,[cli.pathname],{input,encoding:'utf8',timeout:5000});
 const result=run(JSON.stringify({source:round(26),target:round(20),amounts:[300]}));
 assert.equal(result.status,0,result.stderr);close(JSON.parse(result.stdout).scaledAmounts[0],300*400/676);
 for(const invalid of ['not json','{"source":null}', ' '.repeat(8193)]){const r=run(invalid);assert.equal(r.status,1);assert.equal(r.stdout,'');}
});
test('skill metadata, no dependency or external service required for core',()=>{
 const skill=readFileSync(new URL('./skills/toolya-backstudio/SKILL.md',import.meta.url),'utf8');
 assert.match(skill,/^---\nname: toolya-backstudio\ndescription: .+\n/);
 assert.match(skill,/https:\/\/toolya\.app\/tools\/baking\//);
});
