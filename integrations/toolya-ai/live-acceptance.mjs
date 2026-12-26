// Explicit one-time release acceptance only; not included in npm test.
// No personal data, no credentials, no writes, no analytics or Supabase.
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
const base='https://toolya-ai-backstudio.toolya.workers.dev';
const response=await fetch(base+'/',{redirect:'error',signal:AbortSignal.timeout(10000)});
assert.equal(response.status,200);
assert.deepEqual(await response.json(),{service:'Toolya Backstudio MCP',version:'0.1.0',endpoint:'/mcp',status:'pilot'});
console.log('Public HTTPS health response verified');
const client=new Client({name:'toolya-release-acceptance',version:'1.0.0'},{versionNegotiation:{mode:'auto'}});
try {
 await client.connect(new StreamableHTTPClientTransport(new URL(base+'/mcp')));
 const list=await client.listTools();
 assert.deepEqual(list.tools.map(t=>t.name),['scale_baking_recipe']);
 assert.equal(list.tools[0].annotations.readOnlyHint,true);
 const result=await client.callTool({name:'scale_baking_recipe',arguments:{source:{shape:'round',diameter:26},target:{shape:'round',diameter:20},amounts:[300]}});
 assert.notEqual(result.isError,true);
 assert.ok(Math.abs(result.structuredContent.factor-400/676)<1e-12);
 assert.ok(Math.abs(result.structuredContent.scaledAmounts[0]-300*400/676)<1e-10);
 assert.equal(result.structuredContent.toolUrl,'https://toolya.app/tools/baking/');
 console.log('Live MCP handshake, tool discovery and computation verified: 300 g -> '+result.structuredContent.scaledAmounts[0].toFixed(2)+' g');
} finally { await client.close(); }
