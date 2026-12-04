import { DOMParser } from 'npm:linkedom@0.18.12';
import { amazonHost, compact, listLink, matchResult, normalizeSearch, regions, searchPlan, sameSite, sourceUrl } from './guided-model.mjs';
import { inspectList, inspectSource, websiteDetails } from './guided-source.mjs';
import { FinderHttpError, networkForStep } from './guided-network.ts';

const parseDocument=(html:string)=>new DOMParser().parseFromString(html,'text/html');
const MARKETS=['amazon.de','amazon.com','amazon.fr','amazon.co.uk','amazon.es','amazon.it','amazon.nl','amazon.pl','amazon.se','amazon.co.jp','amazon.ca','amazon.com.au','amazon.com.be'];
const RUNS='wishlist_finder_runs', PRESETS='wishlist_finder_presets', PREFS='wishlist_finder_source_preferences';
const MAX_RESULTS=240, PAGE_SIZE=25;
const EMPTY_COUNTS={queries:0,sources:0,failed:0,lists:0,match:0,excluded:0,terms:0,country:0,countryUnknown:0,category:0,occasion:0,items:0,itemsUnknown:0,unavailable:0};
const uuid=(value: unknown)=>typeof value==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/iu.test(value);
const must=(result: any)=>{
 if(result.error)throw Error('Der Finder konnte die Datenbankabfrage nicht abschließen.');
 return result.data;
};
const unique=(values: string[])=>[...new Set(values)];
const host=(url:string)=>new URL(url).hostname.replace(/^www\./u,'');
const detailsFor=(result:any)=>({
 identity:result.identity, language:result.language, categories:result.categories, occasions:result.occasions,
 evidence:result.evidence, sources:result.sources, countryCode:result.countryCode, countryEvidence:result.countryEvidence,
 imageOptions:result.imageOptions, market:result.market, listTitle:result.listTitle, items:result.items, health:result.health,
 official:result.official, resultSource:result.source, checkedAt:result.checkedAt,
});
const signature=(x:any)=>JSON.stringify([x.name,x.health,x.countryCode,x.imageOptions?.[0]?.url,x.categories,x.occasions,x.listTitle,x.items]);
const byRun=(state:any)=>Object.values(state.findings) as any[];

function summary(run:any) {
 return {id:run.id,status:run.status,startedAt:run.created_at,filters:run.filters,profileId:run.profile_id,
  counts:run.state.counts,planned:run.state.plan.length,lastQuery:run.state.lastQuery,
  truncated:run.state.truncated===true,message:run.state.message||'',previous:run.state.previous?{id:run.state.previous.id,startedAt:run.state.previous.startedAt}:null};
}

async function sourceSearch(query:any,filters:any,key:string) {
 const response=await fetch('https://api.tavily.com/search',{
  method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({query:query.query,search_depth:'basic',max_results:12,topic:'general',
   include_answer:false,include_raw_content:false,exclude_domains:MARKETS,
   ...(filters.source?{include_domains:[new URL(filters.source).hostname]}
    :query.alternative?{include_domains:['throne.com','giftster.com']}:{}),
  }),
  signal:AbortSignal.timeout(10500),
 });
 if(!response.ok){await response.body?.cancel();throw new FinderHttpError(response.status);}
 const payload=await response.json();
 return unique((Array.isArray(payload.results)?payload.results:[]).slice(0,20)
  .map((item:any)=>sourceUrl(item.url)).filter((url:string)=>url&&!amazonHost(url)))
  .filter(url=>!filters.source||sameSite(new URL(url),new URL(filters.source)));
}

async function inspectAvailability(result:any, network:ReturnType<typeof networkForStep>) {
 try {
  const page=await network.page(result.url,'list');
  return inspectList(parseDocument(page.html),result.platform);
 }catch(error){
  return {health:error instanceof FinderHttpError&&[404,410].includes(error.status)?'unavailable':'unknown',items:[],listTitle:''};
 }
}

async function getOfficialImages(network:ReturnType<typeof networkForStep>, links:string[]) {
 const result=await Promise.all(links.slice(0,2).map(async url=>{
  try {
   const page=await network.page(url,'source');
   const {imageOptions}=websiteDetails(parseDocument(page.html),page.url);
   return imageOptions.filter((option:any)=>option.kind!=='icon');
  }catch{return [];}
 }));
 return result.flat();
}

async function scanSource(url:string,filters:any) {
 const network=networkForStep();
 // A result hosted by a gift platform must show a readable public list before it is accepted as its own source.
 const direct=listLink(url,filters.alternatives);
 if(direct&&direct.platform!=='Amazon'){
  const page=await network.page(direct.url,'list');
  const document=parseDocument(page.html);
  const availability=inspectList(document,direct.platform);
  if(availability.health!=='public')return {candidates:[],related:[]};
  const details=websiteDetails(document,page.url);
  return {candidates:[{...direct,...details,...availability,name:availability.listTitle||details.name,
   evidence:availability.listTitle,context:availability.listTitle,categories:[],occasions:[],source:page.url}],related:[]};
 }
 const page=await network.page(url,'source');
 const result=await inspectSource({document:parseDocument(page.html),base:page.url,filters,
  resolveRedirect:(value:string,base:string)=>network.resolveAlias(value,base)});
 const official=new Map<string,Promise<any[]>>();
 for(const candidate of result.candidates){
  if(candidate.imageOptions.some((option:any)=>option.kind!=='icon')||!candidate.explicitOwner)continue;
  const links=[...candidate.official,...result.related.filter((link:string)=>sameSite(new URL(link),new URL(page.url))&&/press|presse/iu.test(new URL(link).pathname))];
  if(links.length&&!official.has(links[0])&&official.size<2)official.set(links[0],getOfficialImages(network,links));
  if(official.has(links[0]))candidate.enrichment=official.get(links[0]);
 }
 const availability=await Promise.all(result.candidates.map(async (candidate:any)=>{
  const {enrichment,...finding}=candidate;
  const [checked,images]=await Promise.all([inspectAvailability(finding,network),enrichment||[]]);
  if(images.length)finding.imageOptions=[...new Map([...finding.imageOptions.filter((x:any)=>x.kind!=='icon'),...images,...finding.imageOptions].map(x=>[x.url,x])).values()].slice(0,10);
  return {...finding,...checked};
 }));
 return {candidates:availability,related:result.related};
}

async function stage(db:any,result:any) {
 if(result.platform!=='Amazon'||result.health==='unavailable')return null;
 return must(await db.rpc('wishlist_finder_record',{
  p_candidate:{list_key:result.key,name:result.name,type:result.ownerType,source_url:result.source,
   wishlist_url:result.url,country:result.countryCode&&result.countryEvidence?.kind!=='domain'?regions[result.countryCode as keyof typeof regions][0]:''},
  p_details:detailsFor(result),
 }));
}

function track(state:any,result:any,filters:any,fromSearch:boolean) {
 const previous=state.findings[result.key];
 const checkedAt=new Date().toISOString();
 const entry={...result,checkedAt,
  sources:[{url:result.source,evidence:result.evidence},...(previous?.sources||[]).filter((source:any)=>source.url!==result.source)].slice(0,6)};
 // A generic duplicate source should not erase a more specific identity or country proof.
 if(previous?.identity&&!entry.identity)Object.assign(entry,{identity:previous.identity,ownerType:previous.ownerType,name:previous.name,
  source:previous.source,evidence:previous.evidence,imageOptions:previous.imageOptions,official:previous.official});
 if(previous?.countryCode&&(!entry.countryCode||entry.countryEvidence?.kind==='domain'&&previous.countryEvidence?.kind==='address')&&previous.identity&&entry.identity===previous.identity){
  entry.countryCode=previous.countryCode;entry.countryEvidence=previous.countryEvidence;
 }
 if(previous?.reason==='match'&&previous.source!==result.source){
  entry.categories=unique([...previous.categories,...entry.categories]);
  entry.occasions=unique([...previous.occasions,...entry.occasions]);
 }
 for(const field of ['context','label','explicitOwner'])delete entry[field];
 const reason=entry.health==='unavailable'?'unavailable':matchResult({...entry,context:result.context},filters,{fromSearch});
 if(previous===undefined)state.counts.lists++;
 else state.counts[previous.reason]--;
 state.counts[reason]++;
 const prior=state.previous?.findings?.[entry.key];
 const change=!prior?'new':prior.health!=='public'&&entry.health==='public'?'reachable':prior.signature!==signature(entry)?'changed':'same';
 return Object.assign(entry,{reason,change,id:previous?.id??null});
}

export async function guidedAction(db:any, actor:string, body:any, key:string, reply:(status:number,body:unknown)=>Response) {
 const userRuns=()=>db.from(RUNS).select('*').eq('actor_id',actor);
 const getRun=async(id:unknown)=>{
  if(!uuid(id))throw Error('Ungültiger Suchlauf.');
  const result=must(await userRuns().eq('id',id).maybeSingle());
  if(!result)throw Error('Suchlauf wurde nicht gefunden.');
  return result;
 };
 const getCandidate=async(id:unknown)=>{
  if(!uuid(id))throw Error('Ungültiger Fund.');
  const result=must(await db.from('wishlist_discovery_candidates').select('*').eq('id',id).maybeSingle());
  if(!result)throw Error('Fund wurde nicht gefunden.');
  return result;
 };
 switch(body.action){
  case 'guided_overview':{
   const [presets,runs]=await Promise.all([
    db.from(PRESETS).select('id,name,filters').eq('actor_id',actor).order('updated_at',{ascending:false}).limit(30),
    db.from(RUNS).select('id,status,created_at,filters,profile_id').eq('actor_id',actor).order('created_at',{ascending:false}).limit(20),
   ]);
   return reply(200,{presets:must(presets),runs:must(runs)});
  }
  case 'guided_preview':{
   const filters=normalizeSearch(body.filters);
   return reply(200,{plan:searchPlan(filters)});
  }
  case 'guided_preset_save':{
   const name=compact(body.name,80);
   if(!name)return reply(400,{error:'Name für das Suchprofil fehlt.'});
   const filters=normalizeSearch(body.filters);
   const fields={name,filters,updated_at:new Date().toISOString()};
   if(body.id&&!uuid(body.id))return reply(400,{error:'Ungültiges Suchprofil.'});
   const table=db.from(PRESETS);
   if(!body.id){
    const existing=must(await table.select('id').eq('actor_id',actor).limit(30));
    if(existing.length>=30)return reply(409,{error:'Maximal 30 Suchprofile.'});
   }
   const save=body.id?db.from(PRESETS).update(fields).eq('id',body.id).eq('actor_id',actor):db.from(PRESETS).insert({...fields,actor_id:actor});
   const preset=must(await save.select('id,name,filters').single());
   return reply(200,{preset});
  }
  case 'guided_preset_delete':{
   if(!uuid(body.id))return reply(400,{error:'Ungültiges Suchprofil.'});
   must(await db.from(PRESETS).delete().eq('id',body.id).eq('actor_id',actor));
   return reply(200,{ok:true});
  }
  case 'guided_start':{
   const filters=normalizeSearch(body.filters);
   let profileId=null;
   if(body.profileId){
    if(!uuid(body.profileId))return reply(400,{error:'Ungültiges Suchprofil.'});
    const profile=must(await db.from(PRESETS).select('id,filters').eq('id',body.profileId).eq('actor_id',actor).maybeSingle());
    if(!profile||JSON.stringify(normalizeSearch(profile.filters))!==JSON.stringify(filters))return reply(400,{error:'Suchprofil wurde verändert. Bitte erneut auswählen.'});
    profileId=profile.id;
   }
   const supplied=Array.isArray(body.urls)?unique(body.urls.slice(0,3).map(sourceUrl).filter((url:string)=>url&&!amazonHost(url))):[];
   if(Array.isArray(body.urls)&&!supplied.length)return reply(400,{error:'Bitte eine öffentliche HTTPS-Quellseite außerhalb Amazons eingeben.'});
   if(!key&&!supplied.length)return reply(503,{error:'Bitte zuerst einen Tavily-API-Schlüssel hinterlegen.'});
   let prior=userRuns().eq('status','complete');
   prior=profileId?prior.eq('profile_id',profileId):prior.is('profile_id',null).eq('filters',JSON.stringify(filters));
   const previousRun=supplied.length?null:must(await prior.order('created_at',{ascending:false}).limit(1))[0];
   const plan=supplied.length?[]:searchPlan(filters);
   const revisits=previousRun?unique(byRun(previousRun.state).filter(x=>x.reason==='match').map(x=>x.source)).slice(0,8):[];
   const queue=(supplied.length?supplied:unique([...(filters.source?[filters.source]:[]),...revisits])).map(url=>({url,depth:0}));
   const previous=previousRun?{id:previousRun.id,startedAt:previousRun.created_at,findings:Object.fromEntries(byRun(previousRun.state)
    .map(x=>[x.key,{health:x.health,signature:signature(x)}]))}:null;
   const state={plan,queue,seen:[],findings:{},counts:{...EMPTY_COUNTS},targeted:!!filters.source||supplied.length>0,previous};
   const run=must(await db.from(RUNS).insert({actor_id:actor,profile_id:profileId,filters,state}).select().single());
   return reply(200,{run:summary(run)});
  }
  case 'guided_view':{
   const run=await getRun(body.id);
   const kind=['changes','unknown','rejected','all'].includes(body.view)?body.view:'matches';
   const entries=byRun(run.state).filter(x=>kind==='all'||(kind==='changes'?x.reason==='match'&&x.change!=='same'
    :kind==='unknown'?x.reason==='countryUnknown':kind==='rejected'?x.reason!=='match':x.reason==='match'));
   entries.sort((a,b)=>a.reason.localeCompare(b.reason)||a.name.localeCompare(b.name,'de')||a.key.localeCompare(b.key));
   const groups=new Map<string,any[]>();
   for(const entry of entries){
    const group=entry.identity?'profile:'+entry.identity:'list:'+entry.key;
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group)!.push(entry);
   }
   const offset=Math.min(groups.size,Math.max(0,Math.floor(Number(body.offset)||0)));
   const page=[...groups.values()].slice(offset,offset+PAGE_SIZE).flat();
   const keys=page.filter(x=>x.platform==='Amazon'&&['match','countryUnknown'].includes(x.reason)).map(x=>x.key);
   const staged=keys.length?must(await db.from('wishlist_discovery_candidates').select('*').in('list_key',keys)):[];
   const linked=new Map(staged.map((row:any)=>[row.list_key,row]));
   return reply(200,{run:summary(run),total:groups.size,offset,rows:page.map(x=>({...x,candidate:linked.get(x.key)||null}))});
  }
  case 'guided_step':{
   const run=await getRun(body.id);
   if(run.status==='complete')return reply(200,{run:summary(run)});
   const now=new Date(), lease=crypto.randomUUID();
   const claim=must(await db.from(RUNS).update({lease_id:lease,lease_until:new Date(now.getTime()+30000).toISOString()})
    .eq('id',run.id).eq('actor_id',actor).eq('status','active').lt('lease_until',now.toISOString()).select('*').maybeSingle());
   if(!claim)return reply(200,{run:summary(run),busy:true});
   const state=claim.state,filters=claim.filters;
   try {
    state.message='';
    if(state.queue.length){
     const current=state.queue.shift();
     state.seen.push(current.url);state.counts.sources++;
     let result;
     try {result=await scanSource(current.url,filters);}
     catch(error){state.counts.failed++;state.message='Quelle nicht lesbar: '+(error instanceof FinderHttpError?error.message:'Netzwerk, Zeitlimit, robots.txt oder Dokumentformat.');}
     if(result){
      const keys=result.candidates.filter((x:any)=>x.platform==='Amazon').map((x:any)=>x.key);
      const prior=keys.length?must(await db.from('wishlist_discovery_candidates').select('list_key,finder_review').in('list_key',keys)):[];
      const reviews=new Map<string,any>(prior.map((row:any)=>[row.list_key,row.finder_review]));
      for(const finding of result.candidates){
       const review=reviews.get(finding.key);
       if(Array.isArray(review?.categories))finding.categories=review.categories;
       if(!state.findings[finding.key]&&Object.keys(state.findings).length>=MAX_RESULTS){state.truncated=true;break;}
       const entry=track(state,finding,filters,current.fromSearch===true);
       if(entry.reason==='match'&&entry.platform==='Amazon')entry.id=await stage(db,entry);
       state.findings[entry.key]=entry;
      }
      if(state.targeted&&current.depth<1&&state.counts.sources<20){
       for(const url of result.related){
        if(!state.seen.includes(url)&&!state.queue.some((item:any)=>item.url===url)&&state.queue.length<12)state.queue.push({url,depth:1});
       }
      }
     }
    }else if(state.plan.length>state.counts.queries&&!state.truncated){
     if(!key)return reply(503,{error:'Tavily ist nicht eingerichtet.'});
     const credit=must(await db.rpc('wishlist_tavily_quota',{claim:true}));
     if(!credit.allowed)return reply(200,{run:summary(claim),paused:'Tavily-Monatslimit erreicht. Der Lauf kann nach einer Freigabe des Kontingents fortgesetzt werden.'});
     const query=state.plan[state.counts.queries];
     const urls=await sourceSearch(query,filters,key);
     const preferred=must(await db.from(PREFS).select('hostname').eq('actor_id',actor).limit(100));
     const ranks=new Set(preferred.map((row:any)=>row.hostname));
     urls.sort((a,b)=>Number(ranks.has(host(b)))-Number(ranks.has(host(a))));
     state.queue=urls.filter(url=>!state.seen.includes(url)).slice(0,6).map(url=>({url,depth:0,fromSearch:true}));
     state.lastQuery=query.query;state.counts.queries++;
    }
    const status=state.queue.length===0&&(state.plan.length===state.counts.queries||state.truncated)?'complete':'active';
    const saved=must(await db.from(RUNS).update({state,status,lease_id:null,lease_until:'-infinity'})
     .eq('id',run.id).eq('actor_id',actor).eq('lease_id',lease).select('*').single());
    return reply(200,{run:summary(saved)});
   }catch(error){
    if(error instanceof FinderHttpError)return reply(error.status===429?429:502,{error:'Tavily-Suche '+error.message+'. Der Suchschritt ist noch offen.'});
    throw error;
   }finally{
    await db.from(RUNS).update({lease_id:null,lease_until:'-infinity'}).eq('id',run.id).eq('actor_id',actor).eq('lease_id',lease);
   }
  }
  case 'guided_stage':{
   const run=await getRun(body.id);
   const result=typeof body.key==='string'&&Object.hasOwn(run.state.findings,body.key)?run.state.findings[body.key]:null;
   if(!result||result.reason!=='countryUnknown'||result.platform!=='Amazon')return reply(400,{error:'Dieser Fund kann nicht übernommen werden.'});
   const id=await stage(db,result);
   return reply(200,{id});
  }
  case 'guided_feedback':{
   const candidate=await getCandidate(body.id);
   if(body.kind==='preferSource'){
    const url=sourceUrl(candidate.finder_details.resultSource||candidate.source_url);
    if(!url)return reply(400,{error:'Keine passende Quelle.'});
    must(await db.from(PREFS).upsert({actor_id:actor,hostname:host(url)},{onConflict:'actor_id,hostname',ignoreDuplicates:true}));
    return reply(200,{ok:true});
   }
   if(candidate.status!=='new')return reply(409,{error:'Nur neue Funde können bearbeitet werden.'});
   const review={...candidate.finder_review};
   if(body.kind==='category'){
    review.categories=normalizeSearch({categories:body.categories}).categories;
   }else if(body.kind==='image'||body.kind==='rejectImage'){
    const image=sourceUrl(body.url);
    const options=[...(candidate.finder_details.imageOptions||[]),...(review.extraImages||[])];
    if(!image||!options.some(option=>option.url===image))return reply(400,{error:'Bild stammt nicht aus den geprüften Vorschlägen.'});
    if(body.kind==='image'){
     review.image=image;review.imageApproved=body.approved===true;
     review.rejectedImages=(review.rejectedImages||[]).filter((url:string)=>url!==image);
    }else{
     review.rejectedImages=unique([image,...(review.rejectedImages||[])]).slice(0,16);
     if(review.image===image){delete review.image;delete review.imageApproved;}
    }
   }else return reply(400,{error:'Unbekannte Korrektur.'});
   const changes:any={finder_review:review};
   if(body.kind==='image'||(body.kind==='rejectImage'&&candidate.logo_url===body.url))changes.logo_url=review.imageApproved?review.image:'';
   const rows=must(await db.from('wishlist_discovery_candidates').update(changes).eq('id',candidate.id).eq('status','new')
    .eq('finder_review',JSON.stringify(candidate.finder_review)).select('id'));
   return rows.length?reply(200,{ok:true}):reply(409,{error:'Der Fund wurde parallel verändert. Bitte neu laden.'});
  }
  case 'guided_images':{
   const candidate=await getCandidate(body.id);
   if(candidate.status!=='new')return reply(409,{error:'Nur neue Funde können bearbeitet werden.'});
   const url=sourceUrl(candidate.finder_details.resultSource||candidate.source_url);
   if(!url)return reply(400,{error:'Keine Bildquelle vorhanden.'});
   const network=networkForStep();
   const page=await network.page(url,'source');
   const document=parseDocument(page.html);
   const scanned=await inspectSource({document,base:page.url,filters:normalizeSearch(),resolveRedirect:(value:string,base:string)=>network.resolveAlias(value,base)});
   const owner=scanned.candidates.find(result=>result.key===candidate.list_key);
   const local=owner?.imageOptions||[];
   const links=(owner?.official||[]).concat(owner?scanned.related.filter((link:string)=>sameSite(new URL(link),new URL(page.url))&&/press|presse|about|ueber|über/iu.test(new URL(link).pathname)):[]);
   const extras=await getOfficialImages(network,links);
   const images=[...new Map([...local,...extras].map(option=>[option.url,option])).values()].slice(0,12);
   const review={...candidate.finder_review,extraImages:images};
   const rows=must(await db.from('wishlist_discovery_candidates').update({finder_review:review}).eq('id',candidate.id).eq('status','new')
    .eq('finder_review',JSON.stringify(candidate.finder_review)).select('id'));
   return rows.length?reply(200,{count:images.length}):reply(409,{error:'Der Fund wurde parallel verändert. Bitte neu laden.'});
  }
  default:return reply(400,{error:'Unbekannte Finder-Aktion.'});
 }
}
