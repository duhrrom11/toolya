import {approvedSources,readApprovedEvents,pushSources} from './calendar-source-adapter.mjs';
import {newToken,tokenHash,tokenPattern,reminderEvents,safeSubscription} from './calendar-delivery.mjs';
import {serializeCalendar} from './calendar-ics.mjs';
export function createCalendarHandler({db,env}){
// Exact single HTTPS origin. Invalid explicit configuration fails closed.
const configured=env('DASHBOARD_ALLOWED_ORIGIN');
let origin=null;
try{
 const value=configured===undefined?'https://toolya.app':configured;
 const parsed=new URL(value);
 if(parsed.protocol==='https:'&&parsed.origin===value&&!parsed.username&&!parsed.password&&parsed.hostname.includes('.')&&!parsed.hostname.includes('*'))origin=value;
}catch{/* Invalid origin is never reflected. */}
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',...(origin?{'Access-Control-Allow-Origin':origin}:{}),'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
const json=(status,value)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json'}});
const fail=()=>json(404,{error:'not_found'});
return async req=>{
 try{
  if(req.method==='OPTIONS')return new Response(null,{status:origin&&req.headers.get('Origin')===origin?204:403,headers});
  if(req.method==='GET'){
   const token=new URL(req.url).searchParams.get('token')||'';
   if(!tokenPattern.test(token))return fail();
   const hash=await tokenHash(token);
   const {data:feed,error}=await db.from('dashboard_calendar_feeds').select('user_id,sources,locale').eq('token_hash',hash).maybeSingle();
   if(error)return json(503,{error:'unavailable'});
   if(!feed)return fail();
   const {data:rows,error:readError}=await db.from('dashboard_reminders').select('id,user_id,title,due_at,deleted_at').eq('user_id',feed.user_id).is('deleted_at',null).order('due_at').limit(1001);
   if(readError||!rows||rows.length>1000)return json(503,{error:'unavailable'});
   const connected=await readApprovedEvents(db,feed.user_id,feed.sources,feed.locale);
   const {data:still,error:checkError}=await db.from('dashboard_calendar_feeds').select('user_id,sources,locale').eq('token_hash',hash).maybeSingle();
   if(checkError)return json(503,{error:'unavailable'});
   if(still?.user_id!==feed.user_id||JSON.stringify(still.sources)!==JSON.stringify(feed.sources))return fail();
   return new Response(serializeCalendar([...reminderEvents(rows,feed.user_id),...connected]),{headers:{...headers,'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':'inline; filename="toolya.ics"','X-Robots-Tag':'noindex, nofollow'}});
  }
  if(req.method!=='POST'||!origin||req.headers.get('Origin')!==origin)return json(403,{error:'forbidden'});
  const jwt=/^Bearer (\S+)$/.exec(req.headers.get('Authorization')||'')?.[1];
  if(!jwt)return json(401,{error:'login_required'});
  const {data,error}=await db.auth.getUser(jwt);
  if(error||!data.user||data.user.is_anonymous||!data.user.email_confirmed_at)return json(401,{error:'login_required'});
  const uid=data.user.id;
  const raw=await req.text();if(raw.length>8192)return json(413,{error:'too_large'});
  const body=JSON.parse(raw);
  if(body.action==='rotate'){
   const token=newToken(),token_hash=await tokenHash(token);
   const {error}=await db.from('dashboard_calendar_feeds').upsert({user_id:uid,token_hash,sources:approvedSources(body.sources),locale:body.locale==='en'?'en':'de',created_at:new Date().toISOString()},{onConflict:'user_id'});
   if(error)return json(503,{error:'unavailable'});
   return json(200,{token});
  }
  if(body.action==='revoke'){
   const {error}=await db.from('dashboard_calendar_feeds').delete().eq('user_id',uid);
   return error?json(503,{error:'unavailable'}):json(200,{ok:true});
  }
  if(body.action==='push-key'){
   const publicKey=env('DASHBOARD_VAPID_PUBLIC_KEY');
   return publicKey?json(200,{publicKey}):json(503,{error:'push_unconfigured'});
  }
  if(body.action==='push-register'){
   const sub=safeSubscription(body.subscription);if(!sub)return json(400,{error:'invalid_subscription'});
   const {data:existing,error:lookup}=await db.from('dashboard_push_subscriptions').select('id,user_id').eq('endpoint',sub.endpoint).maybeSingle();
   if(lookup)return json(503,{error:'unavailable'});
   if(existing&&existing.user_id!==uid)return json(409,{error:'subscription_conflict'});
   const row={user_id:uid,...sub,sources:pushSources(body.sources),locale:body.locale==='en'?'en':'de'};
   const result=existing?await db.from('dashboard_push_subscriptions').update(row).eq('id',existing.id).eq('user_id',uid):await db.from('dashboard_push_subscriptions').insert(row);
   return result.error?json(409,{error:'subscription_unavailable'}):json(200,{ok:true});
  }
  if(body.action==='push-revoke'){
   if(typeof body.endpoint!=='string'||body.endpoint.length>2048)return json(400,{error:'invalid_endpoint'});
   const {error}=await db.from('dashboard_push_subscriptions').delete().eq('user_id',uid).eq('endpoint',body.endpoint);
   return error?json(503,{error:'unavailable'}):json(200,{ok:true});
  }
  return json(400,{error:'invalid_action'});
 }catch{return json(503,{error:'unavailable'});}
};
}
