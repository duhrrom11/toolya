// Aggregate-only monitoring. No user identifiers, tokens, URLs or response bodies are emitted.
const kinds=new Set(['three_failed_runs','overdue_pending','stalled_scan','slow_dispatch']);
const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
export function createDispatchMonitor({db,env,send=fetch,clock=()=>performance.now(),warn=()=>console.warn('dashboard_monitor_unavailable')}){
 return async function monitor(req,dispatch){
  const start=clock();
  const result=await dispatch(req);
  // A rejected caller must never trigger monitoring writes or notifications.
  if(![200,503].includes(result.status))return result;
  try{
   const body=await result.clone().json();
   const {data,error}=await db.rpc('dashboard_push_monitor_record',{
    p_status:result.status,p_ms:Math.max(0,Math.round(clock()-start)),
    p_sent:count(body.sent),p_failed:count(body.failed),p_retry:count(body.retry),
    p_queued:count(body.queued),p_claimed:count(body.claimed),p_scan_advanced:body.scan_advanced===true
   });
   if(error)throw Error('monitor_record');
   const target=env('DASHBOARD_MONITOR_WEBHOOK_URL'),secret=env('DASHBOARD_MONITOR_WEBHOOK_SECRET');
   if(!target||!secret||secret.length<32)return result;
   const url=new URL(target);
   if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search||url.port)throw Error('monitor_target');
   for(const kind of new Set(Array.isArray(data)?data:[])){
    if(!kinds.has(kind))continue;
    const reserve=await db.rpc('dashboard_push_monitor_reserve',{p_kind:kind});
    if(reserve.error)throw Error('monitor_reserve');
    if(!reserve.data)continue;
    const response=await send(url.href,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','Authorization':'Bearer '+secret},body:JSON.stringify({service:'dashboard-push-dispatch',kind}),signal:AbortSignal.timeout(3000)});
    if(!response.ok)throw Error('monitor_delivery');
   }
  }catch{warn();}
  return result;
 };
}
