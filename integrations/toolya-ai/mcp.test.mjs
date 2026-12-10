import test from 'node:test';
import assert from 'node:assert/strict';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {createWorker} from './worker.mjs';
const host='toolya-test.invalid',url='https://'+host+'/mcp';
const input={source:{shape:'round',diameter:26},target:{shape:'round',diameter:20},amounts:[300]};
async function verify(client) {
 const listed=await client.listTools();
 assert.deepEqual(listed.tools.map(t=>t.name),['scale_baking_recipe']);
 assert.equal(listed.tools[0].annotations.readOnlyHint,true);
 const r=await client.callTool({name:'scale_baking_recipe',arguments:input});
 assert.notEqual(r.isError,true);
 assert.ok(Math.abs(r.structuredContent.factor-400/676)<1e-12);
 assert.ok(Math.abs(r.structuredContent.scaledAmounts[0]-300*400/676)<1e-10);
 assert.equal(r.structuredContent.toolUrl,'https://toolya.app/tools/baking/');
 const invalid=await client.callTool({name:'scale_baking_recipe',arguments:{...input,source:{shape:'round',diameter:0}}});
 assert.equal(invalid.isError,true);
}
test('real SDK client via guarded in-process HTTP, no external socket',async()=>{
 const worker=createWorker(host);
 const client=new Client({name:'toolya-pilot-test',version:'1.0.0'},{versionNegotiation:{mode:'auto'}});
 try{await client.connect(new StreamableHTTPClientTransport(new URL(url),{fetch:(u,i)=>worker.fetch(new Request(u,i))}));await verify(client);}
 finally{await client.close();}
});
test('real SDK client via local stdio',async()=>{
 const client=new Client({name:'toolya-pilot-test',version:'1.0.0'},{versionNegotiation:{mode:'auto'}});
 try{await client.connect(new StdioClientTransport({command:process.execPath,args:[new URL('./stdio.mjs',import.meta.url).pathname]}));await verify(client);}
 finally{await client.close();}
});
test('HTTP rejects unconfigured hosts, browser origins, credentials, oversized payloads and unrelated methods',async()=>{
 const worker=createWorker(host);const post=(body='{}',headers={},target=url)=>new Request(target,{method:'POST',headers:{'content-type':'application/json',...headers},body});
 assert.equal((await worker.fetch(post('{}',{},'https://wrong.invalid/mcp'))).status,404);
 assert.equal((await worker.fetch(post('{}',{origin:'https://other.invalid'}))).status,403);
 assert.equal((await worker.fetch(post('{}',{authorization:'Bearer synthetic'}))).status,400);
 assert.equal((await worker.fetch(post('{}',{cookie:'synthetic=1'}))).status,400);
 assert.equal((await worker.fetch(post('{}',{'content-type':'text/plain'}))).status,415);
 assert.equal((await worker.fetch(post(' '.repeat(16385)))).status,413);
 assert.equal((await worker.fetch(new Request(url))).status,405);
});
