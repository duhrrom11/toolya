// Dedicated public pilot adapter, no model API, storage or outbound fetch.
import { createWorker } from './worker.mjs';
export default { async fetch(request, env) {
  const url = new URL(request.url);
  const host = env?.TOOLYA_MCP_HOST;
  if (!host || !env?.PILOT_LIMIT?.limit) return new Response('Not configured', {status:503});
  if (url.protocol !== 'https:' || url.host !== host || url.search) return new Response('Not found', {status:404});
  if (url.pathname === '/.well-known/openai-apps-challenge') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, {status:405, headers:{Allow:'GET, HEAD'}});
    }
    const token = env.OPENAI_APPS_CHALLENGE;
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]+$/.test(token)) {
      return new Response('Not found', {status:404});
    }
    return new Response(request.method === 'HEAD' ? null : token, {
      headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
    });
  }
  // A fixed non-personal key limits all requests per location, not globally.
  // Cloudflare's account-wide Free quota is a separate hard limit.
  if (!['/','/mcp'].includes(url.pathname)) return new Response('Not found',{status:404});
  try {
    if (!(await env.PILOT_LIMIT.limit({key:'backstudio-pilot-v1'})).success)
      return new Response('Pilot temporarily rate limited',{status:429,headers:{'Retry-After':'60','Cache-Control':'no-store'}});
  } catch {
    return new Response('Pilot unavailable',{status:503});
  }
  if (url.pathname === '/' && request.method === 'GET') {
    return Response.json({service:'Toolya Backstudio MCP',version:'0.1.0',endpoint:'/mcp',status:'pilot'}, {headers:{'Cache-Control':'no-store'}});
  }
  return createWorker(host).fetch(request);
}};
