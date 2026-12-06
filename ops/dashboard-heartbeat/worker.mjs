// Cloudflare Durable Object: one instance per monitored service.
const threshold=300000;
export function transition(state,now,ping=false,service='dashboard-push-dispatch'){
 const s=structuredClone(state||{last:now,down:false,sequence:0,pending:[]});
 const down=!ping&&now-s.last>=threshold;
 if(ping)s.last=now;
 if(down!==s.down){s.down=down;s.sequence++;s.pending.push({id:service+'-'+s.last+'-'+s.sequence,service,kind:down?'missing':'recovered'});}
 return s;
}
async function authorized(request,secret){
 if(!secret||secret.length<32)return false;
 const enc=new TextEncoder();
 const [a,b]=await Promise.all([request.headers.get('Authorization')||'','Bearer '+secret].map(x=>crypto.subtle.digest('SHA-256',enc.encode(x))));
 let diff=0;for(let i=0;i<32;i++)diff|=new Uint8Array(a)[i]^new Uint8Array(b)[i];return diff===0;
}
export default {async fetch(request,env){
 if(request.method!=='POST'||new URL(request.url).pathname!=='/heartbeat')return new Response(null,{status:404});
 const watchdog=request.headers.get('X-Heartbeat-Service')==='dashboard-monitor-watchdog';
 if(!await authorized(request,watchdog?env.WATCHDOG_HEARTBEAT_SECRET:env.HEARTBEAT_SECRET))return new Response(null,{status:403});
 let body;try{body=await request.json();}catch{return new Response(null,{status:400});}
 if(body?.service!==(watchdog?'dashboard-monitor-watchdog':'dashboard-push-dispatch'))return new Response(null,{status:400});
 return env.MONITOR.get(env.MONITOR.idFromName(watchdog?'watchdog':'dashboard')).fetch('https://internal/ping?service='+(watchdog?'dashboard-monitor-watchdog':'dashboard-push-dispatch'),{method:'POST'});
},async scheduled(event,env){await Promise.all(['dashboard','watchdog'].map(name=>env.MONITOR.get(env.MONITOR.idFromName(name)).fetch('https://internal/tick?service='+(name==='watchdog'?'dashboard-monitor-watchdog':'dashboard-push-dispatch'),{method:'POST'})));}};
export class Monitor {
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(request){
  const ping=new URL(request.url).pathname==='/ping';
  await this.ctx.storage.transaction(async tx=>{await tx.put('state',transition(await tx.get('state'),Date.now(),ping,new URL(request.url).searchParams.get('service')||'dashboard-push-dispatch'));});
  const state=await this.ctx.storage.get('state');
  if(state.pending.length&&await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(Date.now()+1000);
  return new Response(null,{status:204});
 }
 async alarm(){await this.flush();const s=await this.ctx.storage.get('state');if(s?.pending.length)await this.ctx.storage.setAlarm(Date.now()+60000);}
 async flush(){
  const s=await this.ctx.storage.get('state');if(!s?.pending.length)return;
  const event=s.pending[0],secret=this.env.ALERT_SECRET,target=this.env.ALERT_URL;
  if(!secret||secret.length<32||!target)return;
  try{
   const url=new URL(target);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.port)return;
   const response=await fetch(url.href,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json','Idempotency-Key':event.id},body:JSON.stringify({service:event.service||'dashboard-push-dispatch',kind:event.kind}),signal:AbortSignal.timeout(3000)});
   if(response.ok)await this.ctx.storage.transaction(async tx=>{const current=await tx.get('state');if(current.pending[0]?.id===event.id){current.pending.shift();await tx.put('state',current);}});
  }catch{}
 }
}
