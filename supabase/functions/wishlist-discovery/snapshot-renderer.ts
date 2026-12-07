import {createClient} from 'npm:@supabase/supabase-js@2.57.0';
import {verifyWorkflowToken} from './snapshot-oidc.mjs';
import {previewTargets,sourceUrl,homepageUrl,listLink,snapshotImage,blockedSource,normalizeBlockedHosts} from './guided-model.mjs';
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const uuid=(s:unknown)=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
const must=(r:any)=>{if(r.error)throw Error('Database operation failed');return r.data};
async function keys(){
 const response=await fetch('https://token.actions.githubusercontent.com/.well-known/jwks',{redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)throw Error('OIDC unavailable');
 const data=await response.json();if(!Array.isArray(data.keys)||data.keys.length>30)throw Error('Invalid keys');
 return data.keys;
}
async function requestBody(req:Request){
 const reader=req.body?.getReader();if(!reader)throw Error('No body');let n=0,text='';const decoder=new TextDecoder();
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>280000)throw Error('Too large');text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}finally{await reader.cancel().catch(()=>{});}
}
function allowedFinal(target:any,actual:string){
 if(!sourceUrl(actual))return false;
 if(target.kind==='amazon')return !!listLink(actual)&&listLink(actual)?.key===listLink(target.url)?.key;
 if(!homepageUrl(actual,{preservePath:true}))return false;
 return new URL(actual).hostname.replace(/^www\./i,'')===new URL(target.url).hostname.replace(/^www\./i,'');
}
Deno.serve(async req=>{
 if(req.method!=='POST')return reply(405,{error:'Method not allowed'});
 const run=await verifyWorkflowToken(req.headers.get('authorization')?.replace(/^Bearer /i,'')||'',keys);
 if(!run)return reply(401,{error:'Workflow authorization required'});
 try{
  const body=await requestBody(req);
  if(body.action==='status')return reply(200,{ok:true});
  if(!['claim','finish'].includes(body.action))return reply(400,{error:'Invalid action'});
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
  const blocked=normalizeBlockedHosts(must(await db.from('wishlist_finder_source_preferences').select('hostname').eq('blocked',true).limit(100)).map((r:any)=>r.hostname));
  const targets=(c:any)=>previewTargets(c).filter(t=>!blockedSource(t.url,blocked));
  if(body.action==='claim'){
   const c=must(await db.rpc('wishlist_snapshot_claim',{p_run:run}));
   if(!c)return reply(200,{job:null});
   return reply(200,{job:{lease:c.lease,targets:targets(c),name:c.name,identity:sourceUrl(c.finder_details?.identity),confirmed:c.finder_review?.profileConfirmed===true&&!!c.finder_review?.homepage}});
  }
  if(!uuid(body.lease))return reply(400,{error:'Invalid lease'});
  const finish=async(kind:string|null,url:string|null,image:string|null)=>must(await db.rpc('wishlist_snapshot_finish',{p_run:run,p_lease:body.lease,p_kind:kind,p_url:url,p_image:image}));
  if(body.imageData===null)return reply(200,{state:await finish(null,null,null)});
  const image=snapshotImage(body.imageData),url=sourceUrl(body.url);
  if(!image||!url||blockedSource(url,blocked)||!['homepage','amazon'].includes(body.kind))return reply(400,{error:'Invalid snapshot'});
  const job=must(await db.from('wishlist_snapshot_jobs').select('candidate_id').eq('lease_id',body.lease).eq('run_key',run).eq('state','claimed').gt('expires_at',new Date().toISOString()).maybeSingle());
  if(!job)return reply(409,{error:'Lease expired or invalid'});
  const candidate=must(await db.from('wishlist_discovery_candidates').select('name,source_url,wishlist_url,finder_review,finder_details').eq('id',job.candidate_id).eq('status','new').maybeSingle());
  if(!candidate||!targets(candidate).some(t=>t.kind===body.kind&&allowedFinal(t,url)))return reply(409,{error:'Source changed'});
  const state=await finish(body.kind,url,image);
  return reply(state==='invalid'?409:200,{state});
 }catch{return reply(400,{error:'Renderer request failed'});}
});
