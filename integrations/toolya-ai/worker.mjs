// Review-only remote adapter. No deployment configuration or automatic deploy.
// Each request receives a fresh SDK server; no credentials, persistence or LLM.
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './server.mjs';
const handler = createMcpHandler(createServer, {responseMode:'json'});
const MAX_BYTES = 16384;
export function createWorker(allowedHost) {
  if (!allowedHost || !/^[a-z0-9.-]+$/.test(allowedHost)) throw new Error('Explicit host required');
  return {async fetch(request) {
    const url = new URL(request.url);
    if (url.protocol !== 'https:' || url.host !== allowedHost || url.pathname !== '/mcp' || url.search) return new Response('Not found',{status:404});
    // Browser origins are not required for server-to-server use. Reject all
    // cross-origin browser traffic; no wildcard CORS and no token handling.
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return new Response('Forbidden',{status:403});
    if (request.headers.has('authorization') || request.headers.has('cookie')) return new Response('Credentials not accepted',{status:400});
    if (request.method !== 'POST') return new Response(null,{status:405,headers:{Allow:'POST'}});
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return new Response('Unsupported media type',{status:415});
    const reader = request.body?.getReader();
    if (!reader) return new Response('Missing body',{status:400});
    const chunks = [];
    let size = 0;
    try {
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); return new Response('Too large',{status:413}); }
        chunks.push(value);
      }
    } catch { return new Response('Invalid body',{status:400}); }
    const body = new Uint8Array(size);
    let offset=0;
    for (const chunk of chunks) {body.set(chunk,offset);offset+=chunk.byteLength;}
    const guarded = new Request(request.url,{method:'POST',headers:request.headers,body,signal:request.signal});
    return handler.fetch(guarded);
  }};
}
// Fail closed until an operator has verified a real HTTPS host and Free plan.
export default {fetch(request,env) {
  if (!env?.TOOLYA_MCP_HOST) return new Response('Not configured',{status:503});
  return createWorker(env.TOOLYA_MCP_HOST).fetch(request);
}};
