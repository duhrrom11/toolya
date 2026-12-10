import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import entry from './cloudflare-entry.mjs';
const host='toolya-ai-backstudio.toolya.workers.dev';
const url='https://'+host;
test('entry fails closed and rate limiter does not collect identifiers', async()=>{
 const req=new Request(url+'/');
 assert.equal((await entry.fetch(req,{})).status,503);
 let key;
 const env={TOOLYA_MCP_HOST:host,PILOT_LIMIT:{limit:async p=>{key=p.key;return {success:false}}}};
 assert.equal((await entry.fetch(req,env)).status,429);
 assert.equal(key,'backstudio-pilot-v1');
 assert.equal((await entry.fetch(new Request('https://other.invalid/'),env)).status,404);
});
test('bundled Cloudflare worker in local workerd: SDK handshake, list, call, validation, no live request',async()=>{
 const require=createRequire(process.env.TOOLYA_BUILD_TOOLS+'/package.json');
 const {Miniflare}=require('miniflare');
 const mf=new Miniflare({modules:true,scriptPath:process.env.TOOLYA_BUNDLE,
   compatibilityDate:'2026-12-07',compatibilityFlags:['nodejs_compat'],cf:false,
   bindings:{TOOLYA_MCP_HOST:host},
   rateLimits:{PILOT_LIMIT:{namespaceId:'26121001',simple:{limit:60,period:60}}},
   outboundService:async()=>new Response('Unexpected outbound request',{status:503})});
 const client=new Client({name:'toolya-worker-test',version:'1.0.0'},{versionNegotiation:{mode:'auto'}});
 try {
   const status=await mf.dispatchFetch(url+'/');
   assert.equal(status.status,200);assert.equal((await status.json()).service,'Toolya Backstudio MCP');
   await client.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp'),{fetch:(u,i)=>mf.dispatchFetch(String(u),i)}));
   const tools=await client.listTools();assert.deepEqual(tools.tools.map(t=>t.name),['scale_baking_recipe']);
   const r=await client.callTool({name:'scale_baking_recipe',arguments:{source:{shape:'round',diameter:26},target:{shape:'round',diameter:20},amounts:[300]}});
   assert.notEqual(r.isError,true);assert.ok(Math.abs(r.structuredContent.factor-400/676)<1e-12);
   assert.equal(r.structuredContent.toolUrl,'https://toolya.app/tools/baking/');
   const invalid=await client.callTool({name:'scale_baking_recipe',arguments:{source:{shape:'round',diameter:0},target:{shape:'round',diameter:20}}});
   assert.equal(invalid.isError,true);
   const blocked=await mf.dispatchFetch(url+'/mcp',{method:'POST',headers:{origin:'https://other.invalid','content-type':'application/json'},body:'{}'});
   assert.equal(blocked.status,403);
 } finally {await client.close();await mf.dispose();}
});
