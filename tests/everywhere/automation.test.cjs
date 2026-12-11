const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const readAsset=n=>read('everywhere/automation/'+n);
const parse=n=>JSON.parse(readAsset(n));
const offline=parse('Toolya-n8n-Offline-1.0.json');
const zap=readAsset('Toolya-Zapier-Code-1.0.txt');
const code=offline.nodes[1].parameters.jsCode;
const sample=parse('Toolya-Recipe-Example-1.0.json');
const base={source:{shape:'round',diameter:26},target:{shape:'round',diameter:20},amounts:[300,200,150]};
const scale=(recipe)=>JSON.parse(JSON.stringify(vm.runInNewContext('(function(){'+zap+'})()', {inputData:{recipe_json:JSON.stringify(recipe)}},{timeout:1000})));
const localCore=(recipe)=>JSON.parse(JSON.stringify(vm.runInNewContext(code.split('// Replace this sample array')[0]+';scaleRecipe(recipe)', {recipe},{timeout:1000})));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
test('MCP download is unchanged, and offline workflow is inert and uses exactly the same core as Zapier',()=>{
 assert.equal(readAsset('Toolya-n8n-MCP-1.0.json'),read('ops/mcp-registry/backstudio/clients/n8n-backstudio.json'));
 assert.deepEqual(sample,base);
 assert.equal(offline.active,false);
 assert.deepEqual(offline.nodes.map(n=>n.type),['n8n-nodes-base.manualTrigger','n8n-nodes-base.code']);
 assert.equal(offline.nodes[1].typeVersion,2);
 assert.equal(offline.nodes[1].parameters.mode,'runOnceForAllItems');
 assert.equal(offline.settings.saveManualExecutions,false);
 assert.equal(offline.settings.saveDataErrorExecution,'none');
 assert.equal(offline.settings.saveDataSuccessExecution,'none');
 assert.equal(offline.settings.saveExecutionProgress,false);
 assert.ok(offline.nodes.every(n=>!n.credentials&&!n.continueOnFail&&!n.retryOnFail));
 assert.deepEqual(offline.connections,{'Manual Trigger':{main:[[{node:'Scale recipes offline',type:'main',index:0}]]}});
 assert.equal(code.split('// Replace this sample array')[0].trim(),zap.split('// Code by Zapier')[0].trim());
 assert.doesNotMatch(code+zap,/\b(fetch|require|import|eval|process|XMLHttpRequest)\b|https?:\/\//);
});
test('Both exact shipped offline code bodies calculate six valid recipes and reject ten invalid recipes',()=>{
 const round={shape:'round',diameter:20},rect={shape:'rectangle',length:20,width:30};
 const cases=[
 [base,(20/26)**2],
 [{source:round,target:rect,amounts:[100]},6/Math.PI],
 [{source:rect,target:round,amounts:[300]},Math.PI/6],
 [{source:{shape:'rectangle',length:20,width:20,depth:4},target:{shape:'rectangle',length:10,width:20,depth:6},amounts:[100,0,50]},.75],
 [{source:{shape:'rectangle',length:1,width:1},target:{shape:'rectangle',length:100,width:100},amounts:[0,1e6]},10000],
 [{...base,amounts:Array(50).fill(0)},(20/26)**2]];
 for(const [recipe,factor] of cases){
  const n=localCore(recipe),z=scale(recipe);
  near(n.factor,factor);near(z.factor,factor);
  const a=JSON.parse(z.amounts_json);
  assert.equal(a.length,recipe.amounts.length);
  a.forEach((v,i)=>{near(v,recipe.amounts[i]*factor);near(n.amounts[i],v)});
 }
 const invalid=[null,{...base,source:{shape:'round',diameter:0}},{...base,target:{shape:'round',diameter:101}},{...base,source:{...base.source,depth:3}},{...base,source:{shape:'oval'}},{...base,amounts:[]},{...base,amounts:Array(51).fill(1)},{...base,amounts:[-1]},{...base,amounts:[1000001]},{...base,amounts:['100']}];
 for(const recipe of invalid){assert.throws(()=>localCore(recipe));assert.throws(()=>scale(recipe))}
 assert.throws(()=>vm.runInNewContext('(function(){'+zap+'})()', {inputData:{recipe_json:'not json'}},{timeout:1000}));
 console.log('Both offline code bodies: 6 valid / 10 invalid cases + malformed Zapier JSON rejected');
});
test('Exact n8n batch script produces two items and rejects malformed batch without partial result',()=>{
 const run=s=>JSON.parse(JSON.stringify(vm.runInNewContext('(function(){'+s+'})()',{}, {timeout:1000})));
 const out=run(code);assert.equal(out.length,2);
 near(out[0].json.factor,400/676);near(out[1].json.factor,.75);
 assert.deepEqual(out[1].json.amounts,[75,0,37.5]);assert.deepEqual(out.map(x=>x.json.index),[0,1]);
 assert.throws(()=>run(code.replace(/const recipes = \[[\s\S]*?\];/,'const recipes = [];')));
 assert.throws(()=>run(code.replace(/const recipes = \[[\s\S]*?\];/,'const recipes = [{},{}];')));
});
test('Make clipboard module layout and sample arithmetic independently checked, not native import',()=>{
 const m=parse('Toolya-Make-Clipboard-1.0.json'), flow=m.subflows[0].flow;
 assert.deepEqual(Object.keys(m).sort(),['metadata','subflows']);
 assert.equal(flow.length,2);assert.equal(m.metadata.version,1);
 for(const x of flow){assert.equal(x.module,'util:SetVariable2');assert.equal(x.version,1);assert.deepEqual(x.parameters,{});assert.equal(x.mapper.scope,'roundtrip');assert.ok(!x.filter&&!x.credentials)}
 assert.equal(flow[0].mapper.value,'{{20 * 20 / (26 * 26)}}');
 assert.equal(flow[1].mapper.value,'{{300 * 20 * 20 / (26 * 26)}};{{200 * 20 * 20 / (26 * 26)}};{{150 * 20 * 20 / (26 * 26)}}');
 const f=20*20/(26*26);assert.deepEqual(base.amounts.map(v=>Math.round(v*f*100)/100),[177.51,118.34,88.76]);
});
test('All five automation files are linked in both languages and status limitations remain explicit',()=>{
 for(const page of ['everywhere/index.html','en/everywhere/index.html']){
  const html=read(page);
  for(const name of ['Toolya-n8n-MCP-1.0.json','Toolya-n8n-Offline-1.0.json','Toolya-Zapier-Code-1.0.txt','Toolya-Make-Clipboard-1.0.json','Toolya-Recipe-Example-1.0.json'])assert.ok(html.includes('href="/everywhere/automation/'+name+'" download'),name);
  assert.match(html,/native Make|nativer Make/i);assert.match(html,/native Zapier|nativer Zapier/i);
 }
});
