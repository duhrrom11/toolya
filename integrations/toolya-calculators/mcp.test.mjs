import test from 'node:test';
import assert from 'node:assert/strict';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {createWorker} from './worker.mjs';
import remote from './remote-draft.mjs';
const host='toolya-test.invalid',url='https://'+host+'/mcp';
const m={kind:'electricity',readings:[{date:'2026-01-01',value:100},{date:'2026-01-11',value:150}],priceEURPerBillingUnit:.3};
const c={previousOdometerKm:10000,currentOdometerKm:10500,litres:35,fullTankToFullTank:true,fuelPriceEURPerLitre:1.8,tripKm:200};
async function verify(client){
 const {tools}=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name).sort(),['calculate_budget_reserve','calculate_car_fuel_cost','calculate_household_settlement','calculate_meter_consumption']);
 for(const t of tools){assert.equal(t.annotations.readOnlyHint,true);assert.equal(t.annotations.destructiveHint,false);assert.equal(t.annotations.idempotentHint,true);assert.equal(t.annotations.openWorldHint,false);assert.equal(t.inputSchema.additionalProperties,false);}
 const a=await client.callTool({name:'calculate_meter_consumption',arguments:m});assert.notEqual(a.isError,true);assert.equal(a.structuredContent.projectedConsumption,1825);assert.equal(a.structuredContent.projectedCostEUR,547.5);
 const b=await client.callTool({name:'calculate_car_fuel_cost',arguments:c});assert.notEqual(b.isError,true);assert.equal(b.structuredContent.litresPer100Km,7);assert.equal(b.structuredContent.tripLitres,14);
 const wg={memberCount:3,expenses:[{payer:1,amountCents:10000}]};
 const saving={targetCents:100000,savedCents:20000,asOf:'2026-12-11',due:'2027-03-01'};
 const d=await client.callTool({name:'calculate_household_settlement',arguments:wg});assert.notEqual(d.isError,true);assert.deepEqual(d.structuredContent.transfers,[{from:2,to:1,amountCents:3333},{from:3,to:1,amountCents:3333}]);
 const e=await client.callTool({name:'calculate_budget_reserve',arguments:saving});assert.notEqual(e.isError,true);assert.equal(e.structuredContent.monthlyCents,20000);
 for(const [name,args] of [['calculate_household_settlement',{...wg,expenses:[{payer:4,amountCents:1}]}],['calculate_budget_reserve',{...saving,due:'2026-02-29'}],['calculate_budget_reserve',{...saving,accountId:'synthetic'}]]){
  assert.equal((await client.callTool({name,arguments:args})).isError,true);
 }
 for(const [name,args] of [['calculate_meter_consumption',{...m,kind:'gas'}],['calculate_meter_consumption',{...m,secret:'synthetic'}],['calculate_car_fuel_cost',{...c,fullTankToFullTank:false}],['calculate_car_fuel_cost',{...c,currentOdometerKm:10000}]]){
  const res=await client.callTool({name,arguments:args});assert.equal(res.isError,true);
 }
}
test('real SDK HTTP client, in-process only',async()=>{
 const worker=createWorker(host),client=new Client({name:'calculator-test',version:'1.0.0'},{versionNegotiation:{mode:'auto'}});
 try{await client.connect(new StreamableHTTPClientTransport(new URL(url),{fetch:(u,i)=>worker.fetch(new Request(u,i))}));await verify(client);}finally{await client.close();}
});
test('real SDK stdio client, disposable process',async()=>{
 const client=new Client({name:'calculator-test',version:'1.0.0'},{versionNegotiation:{mode:'auto'}});
 try{await client.connect(new StdioClientTransport({command:process.execPath,args:[new URL('./stdio.mjs',import.meta.url).pathname]}));await verify(client);}finally{await client.close();}
});
const post=(body='{}',headers={},target=url)=>new Request(target,{method:'POST',headers:{'content-type':'application/json',...headers},body});
test('HTTP guard denies wrong host, path, query, origin, credentials, content type, size and methods',async()=>{
 const worker=createWorker(host);
 for(const [req,status] of [[post('{}',{},'https://wrong.invalid/mcp'),404],[post('{}',{},url+'?x=1'),404],[post('{}',{},'https://'+host+'/other'),404],[post('{}',{origin:'https://other.invalid'}),403],[post('{}',{authorization:'Bearer synthetic'}),400],[post('{}',{cookie:'synthetic=1'}),400],[post('{}',{'content-type':'text/plain'}),415],[post(' '.repeat(16385)),413],[new Request(url),405]])assert.equal((await worker.fetch(req)).status,status);
});
test('remote adapter refuses missing configuration, quota rejection or quota failure',async()=>{
 assert.equal((await remote.fetch(post(),{})).status,503);
 const env={TOOLYA_CALCULATORS_HOST:host,CALCULATORS_LIMIT:{limit:async()=>({success:false})}};
 assert.equal((await remote.fetch(post(),env)).status,429);
 assert.equal((await remote.fetch(post('{}',{},'https://wrong.invalid/mcp'),env)).status,404);
 env.CALCULATORS_LIMIT.limit=async()=>{throw Error('synthetic')};assert.equal((await remote.fetch(post(),env)).status,503);
});
