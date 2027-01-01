// Entry point of the separate Edge Function "wishlist-weekly-search". Finds and stages only; it has no publishing action.
import {createClient} from 'npm:@supabase/supabase-js@2.57.0';
import {verifyWorkflowToken,weeklyAccess} from './snapshot-oidc.mjs';
import {guidedAction} from './guided-actions.ts';
import {weeklyPlan} from './guided-model.mjs';
import {isoWeek} from './finder-quality.mjs';
const actor='53d185ba-d248-4e8e-899e-836e4090e87f';
const MANUAL_RESERVE=300;
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const must=(r:any)=>{if(r.error)throw Error('Database operation failed');return r.data};
async function keys(){
 const response=await fetch('https://token.actions.githubusercontent.com/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)throw Error('OIDC unavailable');
 const data=await response.json();if(!Array.isArray(data.keys)||data.keys.length>30)throw Error('Invalid keys');
 return data.keys;
}
Deno.serve(async req=>{
 if(req.method!=='POST')return reply(405,{error:'Method not allowed'});
 const caller=await verifyWorkflowToken(req.headers.get('authorization')?.replace(/^Bearer /i,'')||'',keys,Math.floor(Date.now()/1000),weeklyAccess);
 if(!caller)return reply(401,{error:'Workflow authorization required'});
 try{
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
  const week=isoWeek();
  const existing=must(await db.from('wishlist_finder_runs').select('id,status').eq('actor_id',actor).eq('state->>weekly',week.label).order('created_at').limit(1))[0];
  if(existing?.status==='complete')return reply(200,{state:'complete',week:week.label});
  const quota=must(await db.rpc('wishlist_tavily_quota',{claim:false}));
  if(Number(quota.remaining)<=MANUAL_RESERVE)return reply(200,{state:'paused',week:week.label});
  const key=must(await db.rpc('wishlist_tavily_key'));
  const result=existing
   ?await guidedAction(db,actor,{action:'guided_step',id:existing.id},key,reply)
   :await guidedAction(db,actor,{action:'guided_start',filters:{}},key,reply,{label:week.label,plan:weeklyPlan(week.index)});
  const body=await result.json();
  if(!result.ok)return reply(result.status,{error:'Weekly step failed'});
  // The caller's log is public: counts only, never names, addresses or links.
  const {queries=0,sources=0,failed=0,lists=0,match=0}=body.run.counts;
  return reply(200,{state:body.paused?'paused':body.run.status,week:week.label,counts:{queries,sources,failed,lists,match}});
 }catch{return reply(500,{error:'Weekly search failed'})}
});
