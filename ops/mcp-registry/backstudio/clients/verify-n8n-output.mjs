import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const raw=readFileSync(process.argv[2],'utf8');
let execution;
for(const line of raw.split('\n').map(s=>s.trim())){if(!line.startsWith('{'))continue;try{const x=JSON.parse(line);if(x.data?.resultData||x.resultData||x.data?.data?.resultData)execution=x;}catch{}}
if(!execution){const start=raw.indexOf('{'),end=raw.lastIndexOf('}');assert.ok(start>=0&&end>start,'No execution JSON');execution=JSON.parse(raw.slice(start,end+1));}
const result=execution.data?.resultData??execution.resultData??execution.data?.data?.resultData;
assert.ok(result,'Missing execution result');assert.ok(!result.error,'Workflow failed');
const runs=result.runData?.['Scale ingredients with Toolya'];assert.ok(Array.isArray(runs)&&runs.length===1,'Missing actual MCP node run');
assert.ok(!runs[0].error,'MCP node failed');
const items=runs[0].data?.main?.[0];assert.ok(items?.length===1,'Expected one result item');
const candidates=[];function visit(v){if(!v||typeof v!=='object')return;assert.notEqual(v.isError,true,'MCP tool reported error');if(typeof v.factor==='number')candidates.push(v);for(const x of Object.values(v)){if(typeof x==='string'&&x.trim().startsWith('{')){try{visit(JSON.parse(x));}catch(e){if(e instanceof assert.AssertionError)throw e;}}else if(typeof x==='object')visit(x);}}
visit(items[0].json);const expected=[177.51,118.34,88.76];assert.ok(candidates.some(x=>Math.abs(x.factor-400/676)<1e-8&&Object.values(x).some(a=>Array.isArray(a)&&a.length===3&&a.every((v,i)=>typeof v==='number'&&Math.abs(v-expected[i])<0.011))),'Unexpected MCP calculation output');
console.log('Native n8n MCP node executed successfully: factor 400/676; amounts 177.51, 118.34, 88.76.');
