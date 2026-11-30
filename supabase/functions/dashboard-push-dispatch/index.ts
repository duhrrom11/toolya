import {createClient} from 'npm:@supabase/supabase-js@2.57.0';
import webpush from 'npm:web-push@3.6.7';
import {safeSubscription,dueReminder} from '../_shared/calendar-delivery.mjs';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function equalSecret(a:string,b:string){const enc=new TextEncoder();const [x,y]=await Promise.all([a,b].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));let diff=0;const u=new Uint8Array(x),v=new Uint8Array(y);for(let i=0;i<u.length;i++)diff|=u[i]^v[i];return diff===0;}
Deno.serve(async req=>{
 const secret=Deno.env.get('DASHBOARD_PUSH_JOB_SECRET');
 if(req.method!=='POST'||!secret||secret.length<32||!await equalSecret(req.headers.get('Authorization')||'','Bearer '+secret))return reply(403,{error:'forbidden'});
 try{
  const pub=Deno.env.get('DASHBOARD_VAPID_PUBLIC_KEY'),priv=Deno.env.get('DASHBOARD_VAPID_PRIVATE_KEY'),subject=Deno.env.get('DASHBOARD_VAPID_SUBJECT');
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
    }catch(e){failed++;const status=(e as {statusCode?:number}).statusCode;if(status===404||status===410)await db.from('dashboard_push_subscriptions').delete().eq('id',sub.id).eq('user_id',row.user_id);}
   }
  }
  return reply(200,{sent,failed});
 }catch{return reply(503,{error:'unavailable'});}
});
