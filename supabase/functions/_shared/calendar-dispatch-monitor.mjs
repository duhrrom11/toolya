import {createBrevoAlertSender} from './calendar-monitor-brevo.mjs';
// Aggregate-only monitoring; failed notifications remain pending with capped backoff.
const kinds=new Set(['three_failed_runs','overdue_pending','stalled_scan','slow_dispatch','missing_dispatch']);
const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
async function rpc(db,name,args={}){const {data,error}=await db.rpc(name,args);if(error)throw Error('monitor_rpc');return data;}
export async function flushMonitorAlerts({db,env,send=fetch,warn=()=>console.warn('dashboard_monitor_unavailable')}){
 // Explicit selection prevents accidentally sending through an existing estate credential.
 const mode=env('DASHBOARD_MONITOR_CHANNEL')||'webhook';
 let deliver;
 if(mode==='brevo'){
  deliver=createBrevoAlertSender(env,send);
  if(!deliver){warn();return;}
 }else if(mode==='webhook'){
  const target=env('DASHBOARD_MONITOR_WEBHOOK_URL'),secret=env('DASHBOARD_MONITOR_WEBHOOK_SECRET');
  if(!target||!secret||secret.length<32)return;
  const url=new URL(target);
  if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search||url.port)throw Error('monitor_target');
  deliver=async job=>(await send(url.href,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','Authorization':'Bearer '+secret,'Idempotency-Key':job.event_id},body:JSON.stringify({service:'dashboard-push-dispatch',kind:job.kind}),signal:AbortSignal.timeout(3000)})).ok;
 }else{warn();return;}
 const claims=await rpc(db,'dashboard_push_monitor_claim');
 for(const job of claims||[]){
  if(!kinds.has(job.kind))continue;
  let ok=false;
  try{
   ok=await deliver(job);
  }catch{}
  try{if(!await rpc(db,'dashboard_push_monitor_finish',{p_kind:job.kind,p_token:job.lease_token,p_ok:ok}))warn();}catch{warn();}
  if(!ok)warn();
 }
}
// Optional independent dead-man heartbeat; no account or delivery data leaves the worker.
export async function sendDispatchHeartbeat({env,send=fetch,watchdog=false}){
 const healthcheck=env(watchdog?'DASHBOARD_WATCHDOG_HEALTHCHECK_URL':'DASHBOARD_HEALTHCHECK_URL');
 if(healthcheck){
  let url;
  try{url=new URL(healthcheck);}catch{throw Error('heartbeat_target');}
  if(url.origin!=='https://hc-ping.com'||url.username||url.password||url.search||url.hash||!/^\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.pathname))throw Error('heartbeat_target');
  try{
   const response=await send(url.href,{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000)});
   if(!response.ok)throw Error('heartbeat_delivery');
  }catch{throw Error('heartbeat_delivery');}
  return;
 }
 const prefix=watchdog?'DASHBOARD_WATCHDOG_HEARTBEAT':'DASHBOARD_HEARTBEAT';
 const target=env(prefix+'_URL'),secret=env(prefix+'_SECRET');
 if(!target&&!secret)return;
 if(!target||!secret||secret.length<32)throw Error('heartbeat_config');
 const url=new URL(target);
 if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search||url.port)throw Error('heartbeat_target');
 const response=await send(url.href,{method:'POST',redirect:'error',headers:{'Authorization':'Bearer '+secret,'Content-Type':'application/json',...(watchdog?{'X-Heartbeat-Service':'dashboard-monitor-watchdog'}:{})},body:JSON.stringify({service:watchdog?'dashboard-monitor-watchdog':'dashboard-push-dispatch'}),signal:AbortSignal.timeout(3000)});
 if(!response.ok)throw Error('heartbeat_delivery');
}
export function createDispatchMonitor({db,env,send=fetch,clock=()=>performance.now(),warn=()=>console.warn('dashboard_monitor_unavailable')}){
 return async function monitor(req,dispatch){
  const start=clock(),result=await dispatch(req);
  if(![200,503].includes(result.status))return result;
  try{
   const body=await result.clone().json();
   await rpc(db,'dashboard_push_monitor_record',{p_status:result.status,p_ms:Math.max(0,Math.round(clock()-start)),p_sent:count(body.sent),p_failed:count(body.failed),p_retry:count(body.retry),p_queued:count(body.queued),p_claimed:count(body.claimed),p_scan_advanced:body.scan_advanced===true});
   // Only a successful, durably recorded dispatch qualifies as a heartbeat.
   if(result.status===200){try{await sendDispatchHeartbeat({env,send});}catch{warn();}}
   // The database records and enqueues atomically.
   await flushMonitorAlerts({db,env,send,warn});
  }catch{warn();}
  return result;
 };
}
export function createMonitorWatchdog({db,env,send=fetch,warn=()=>console.warn('dashboard_monitor_unavailable')}){
 return async req=>{
  const secret=env('DASHBOARD_MONITOR_JOB_SECRET');
  if(req.method!=='POST'||!secret||secret.length<32)return new Response(null,{status:403});
  const enc=new TextEncoder(),[a,b]=await Promise.all([req.headers.get('Authorization')||'','Bearer '+secret].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));
  let diff=0;for(let i=0;i<32;i++)diff|=new Uint8Array(a)[i]^new Uint8Array(b)[i];
  if(diff)return new Response(null,{status:403});
  try{const missing=await rpc(db,'dashboard_push_monitor_watchdog');await flushMonitorAlerts({db,env,send,warn});try{await sendDispatchHeartbeat({env,send,watchdog:true});}catch{warn();}return Response.json({missing});}catch{warn();return Response.json({error:'unavailable'},{status:503});}
 };
}
