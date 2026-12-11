// Explicit fail-closed adapter for future review; no deployment configuration.
import {createWorker} from './worker.mjs';
export default {async fetch(request,env){
 const host=env?.TOOLYA_CALCULATORS_HOST;
 if(!host||!env?.CALCULATORS_LIMIT?.limit)return new Response('Not configured',{status:503});
 const url=new URL(request.url);
 if(url.protocol!=='https:'||url.host!==host||url.pathname!=='/mcp'||url.search)return new Response('Not found',{status:404});
 try{if(!(await env.CALCULATORS_LIMIT.limit({key:'calculators-draft-v1'})).success)return new Response('Rate limited',{status:429,headers:{'Retry-After':'60','Cache-Control':'no-store'}});}
 catch{return new Response('Unavailable',{status:503});}
 return createWorker(host).fetch(request);
}};
