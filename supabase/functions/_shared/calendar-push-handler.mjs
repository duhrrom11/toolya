import {readApprovedEvents,pushSources,dueConnectedEvents,connectedDeliveryId} from './calendar-source-adapter.mjs';
import {safeSubscription,dueReminder} from './calendar-delivery.mjs';
import {discoverPushBatch} from './calendar-push-discovery.mjs';
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function equalSecret(a,b){const enc=new TextEncoder();const [x,y]=await Promise.all([a,b].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));let diff=0;const u=new Uint8Array(x),v=new Uint8Array(y);for(let i=0;i<u.length;i++)diff|=u[i]^v[i];return diff===0;}
async function rpc(db,name,args={}){const {data,error}=await db.rpc(name,args);if(error)throw error;return data;}
async function connected(db,sub,now){
 const sources=pushSources(sub.sources);if(!sources.length)return [];
 const events=dueConnectedEvents(await readApprovedEvents(db,sub.user_id,sources,sub.locale),now);
 return Promise.all(events.map(async e=>({event_id:await connectedDeliveryId(sub.user_id+':'+e.id),due_at:e.dueAt})));
}
const sameInstant=(a,b)=>Number.isFinite(Date.parse(a))&&Date.parse(a)===Date.parse(b);
export function createPushHandler({db,env,webpush}){
 return async req=>{
 const secret=env('DASHBOARD_PUSH_JOB_SECRET');
 if(req.method!=='POST'||!secret||secret.length<32||!await equalSecret(req.headers.get('Authorization')||'','Bearer '+secret))return reply(403,{error:'forbidden'});
 try{
  const pub=env('DASHBOARD_VAPID_PUBLIC_KEY'),priv=env('DASHBOARD_VAPID_PRIVATE_KEY'),subject=env('DASHBOARD_VAPID_SUBJECT');
  if(!pub||!priv||!subject)return reply(503,{error:'unconfigured'});
  webpush.setVapidDetails(subject,pub,priv);
  const now=new Date();
  await rpc(db,'dashboard_push_cleanup');
  let discovery={queued:0,failed:0,scan_advanced:false};
  try{discovery=await discoverPushBatch(db,(sub,date)=>connected(db,sub,date),now,10);}catch{discovery.failed++;}
  const jobs=await rpc(db,'dashboard_push_claim',{p_limit:12});
  let sent=0,failed=discovery.failed,retry=0;
  async function process(job){
   let outcome='dead';
   try{
    if(!job.lease_token||Date.parse(job.lease_until)<=Date.now())return;
    const {data:sub,error}=await db.from('dashboard_push_subscriptions').select('id,user_id,endpoint,keys,locale,sources').eq('id',job.subscription_id).maybeSingle();
    if(error)throw error;
    if(!sub||sub.id!==job.subscription_id||!sub.user_id)return;
    const valid=safeSubscription(sub);if(!valid)return;
    if(job.source_kind==='own'){
     const {data:row,error:e}=await db.from('dashboard_reminders').select('id,user_id,due_at,completed,deleted_at').eq('id',job.event_id).eq('user_id',sub.user_id).maybeSingle();
     if(e)throw e;
     if(!row||row.user_id!==sub.user_id||!sameInstant(row.due_at,job.due_at)||!dueReminder(row))return;
    }else if(job.source_kind==='connected'){
     const events=await connected(db,sub,new Date());
     if(!events.some(e=>e.event_id===job.event_id&&sameInstant(e.due_at,job.due_at)))return;
    }else return;
    const {data:current,error:check}=await db.from('dashboard_push_subscriptions').select('id,user_id,endpoint,keys,locale,sources').eq('id',sub.id).eq('user_id',sub.user_id).maybeSingle();
    if(check)throw check;
    if(!current||JSON.stringify(current.sources)!==JSON.stringify(sub.sources)||current.endpoint!==sub.endpoint||JSON.stringify(current.keys)!==JSON.stringify(sub.keys))return;
    // Do not start a provider request close to lease expiry.
    if(Date.parse(job.lease_until)-Date.now()<15000)return;
    try{
     await webpush.sendNotification(valid,JSON.stringify({kind:'toolya-reminder',locale:current.locale==='en'?'en':'de'}),{TTL:300,timeout:10000});
     outcome='sent';sent++;
    }catch(e){
     if(e?.statusCode===429){outcome='retry';retry++;}
     else {failed++;if(e?.statusCode===404||e?.statusCode===410)await db.from('dashboard_push_subscriptions').delete().eq('id',sub.id).eq('user_id',sub.user_id);}
    }
   }catch{failed++;}finally{
    try{await rpc(db,'dashboard_push_finish',{p_id:job.id,p_token:job.lease_token,p_outcome:outcome});}catch{failed++;}
   }
  }
  for(let i=0;i<(jobs||[]).length;i+=3)await Promise.all(jobs.slice(i,i+3).map(process));
  return reply(failed?503:200,{sent,failed,retry,queued:discovery.queued,claimed:(jobs||[]).length,scan_advanced:discovery.scan_advanced===true});
 }catch{return reply(503,{error:'unavailable'});}
 };
}
