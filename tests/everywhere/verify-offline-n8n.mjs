import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const raw=readFileSync(process.argv[2],'utf8');
let execution;
for(const line of raw.split('\n').map(s=>s.trim())){if(!line.startsWith('{'))continue;try{const x=JSON.parse(line);if(x.data?.resultData||x.resultData||x.data?.data?.resultData)execution=x;}catch{}}
if(!execution){const start=raw.indexOf('{'),end=raw.lastIndexOf('}');assert.ok(start>=0&&end>start,'No execution JSON');execution=JSON.parse(raw.slice(start,end+1));}
const result=execution.data?.resultData??execution.resultData??execution.data?.data?.resultData;
assert.ok(result,'Missing execution result');assert.ok(!result.error,'Workflow failed');
const runs=result.runData?.['Scale recipes offline'];assert.equal(runs?.length,1);assert.ok(!runs[0].error);
const items=runs[0].data?.main?.[0];assert.equal(items?.length,2);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
assert.equal(items[0].json.index,0);near(items[0].json.factor,400/676);
items[0].json.amounts.forEach((x,i)=>near(x,[300,200,150][i]*400/676));
assert.deepEqual(items[1].json,{index:1,factor:.75,amounts:[75,0,37.5]});
console.log('Native offline n8n execution verified: two recipe items, round factor 400/676, different-depth factor 0.75, zero preserved.');
