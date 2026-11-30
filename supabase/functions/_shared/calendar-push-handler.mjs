import {readApprovedEvents,pushSources,dueConnectedEvents,connectedDeliveryId} from './calendar-source-adapter.mjs';
import {safeSubscription,dueReminder} from './calendar-delivery.mjs';
export function createPushHandler({db,env,webpush}){
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function equalSecret(a,b){const enc=new TextEncoder();const [x,y]=await Promise.all([a,b].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));let diff=0;const u=new Uint8Array(x),v=new Uint8Array(y);for(let i=0;i<u.length;i++)diff|=u[i]^v[i];return diff===0;}
return async req=>{
 const secret=env('DASHBOARD_PUSH_JOB_SECRET');
 if(req.method!=='POST'||!secret||secret.length<32||!await equalSecret(req.headers.get('Authorization')||'','Bearer '+secret))return reply(403,{error:'forbidden'});
 try{
  const pub=env('DASHBOARD_VAPID_PUBLIC_KEY'),priv=env('DASHBOARD_VAPID_PRIVATE_KEY'),subject=env('DASHBOARD_VAPID_SUBJECT');
  if(!pub||!priv||!subject)return reply(503,{error:'unconfigured'});
  webpush.setVapidDetails(subject,pub,priv);
  const now=new Date(),start=new Date(now.getTime()-86400000);
  const {data:rows,error}=await db.from('dashboard_reminders').select('id,user_id,due_at,completed,deleted_at').eq('completed',false).is('deleted_at',null).gt('due_at',start.toISOString()).lte('due_at',now.toISOString()).order('due_at').limit(100);
  if(error)return reply(503,{error:'unavailable'});
  let sent=0,failed=0;
  for(const row of rows||[]){
   if(!dueReminder(row,now.getTime()))continue;
   const {data:subs,error:subError}=await db.from('dashboard_push_subscriptions').select('id,user_id,endpoint,keys,locale').eq('user_id',row.user_id).limit(20);
   if(subError){failed++;continue;}
   for(const sub of subs||[]){
    if(sub.user_id!==row.user_id)continue;
    const valid=safeSubscription(sub);if(!valid)continue;
    const {error:claim}=await db.from('dashboard_push_deliveries').insert({subscription_id:sub.id,reminder_id:row.id,due_at:row.due_at});
    if(claim){if(claim.code!=='23505')failed++;continue;}
    const {data:current,error:check}=await db.from('dashboard_push_subscriptions').select('id').eq('id',sub.id).eq('user_id',row.user_id).maybeSingle();
    if(check||!current){failed++;continue;}
    const {data:reminder,error:reminderError}=await db.from('dashboard_reminders').select('id,user_id,due_at,completed,deleted_at').eq('id',row.id).eq('user_id',row.user_id).maybeSingle();
    if(reminderError||!reminder||reminder.due_at!==row.due_at||!dueReminder(reminder,Date.now()))continue;
    try{
     await webpush.sendNotification(valid,JSON.stringify({kind:'toolya-reminder',locale:sub.locale==='en'?'en':'de'}),{TTL:300,timeout:10000});
     sent++;
    }catch(e){failed++;const status=e?.statusCode;if(status===404||status===410)await db.from('dashboard_push_subscriptions').delete().eq('id',sub.id).eq('user_id',row.user_id);}
   }
  }
  // Connected reminders are read from source records, never copied into personal reminders.
  const {data:connectedSubs,error:connectedError}=await db.from('dashboard_push_subscriptions').select('id,user_id,endpoint,keys,locale,sources').order('id').limit(1000);
  if(connectedError)return reply(503,{error:'unavailable'});
  if((connectedSubs||[]).length===1000)return reply(503,{error:'subscription_limit'});
  for(const sub of connectedSubs||[]){
   const sources=pushSources(sub.sources);
   if(!sources.length||!sub.user_id)continue;
   try{
    const events=dueConnectedEvents(await readApprovedEvents(db,sub.user_id,sources,sub.locale),now);
    for(const event of events){
     const {data:current,error:check}=await db.from('dashboard_push_subscriptions').select('id,user_id,endpoint,keys,locale,sources').eq('id',sub.id).eq('user_id',sub.user_id).maybeSingle();
     if(check||!current||JSON.stringify(pushSources(current.sources))!==JSON.stringify(sources))break;
     const valid=safeSubscription(current);if(!valid)break;
     // Re-read authoritative records immediately before claiming, so completed,
     // moved or removed appointments cannot be sent from a stale projection.
     const refreshed=dueConnectedEvents(await readApprovedEvents(db,sub.user_id,sources,current.locale),new Date());
     if(!refreshed.some(e=>e.id===event.id&&e.dueAt===event.dueAt))continue;
     const id=await connectedDeliveryId(sub.user_id+':'+event.id);
     const {error:claim}=await db.from('dashboard_push_deliveries').insert({subscription_id:sub.id,reminder_id:id,due_at:event.dueAt});
     if(claim){if(claim.code!=='23505')failed++;continue;}
     try{await webpush.sendNotification(valid,JSON.stringify({kind:'toolya-reminder',locale:current.locale==='en'?'en':'de'}),{TTL:300,timeout:10000});sent++;}
     catch(e){failed++;if(e?.statusCode===404||e?.statusCode===410){await db.from('dashboard_push_subscriptions').delete().eq('id',sub.id).eq('user_id',sub.user_id);break;}}
    }
   }catch{failed++;}
  }
  return reply(200,{sent,failed});
 }catch{return reply(503,{error:'unavailable'});}
};
}
