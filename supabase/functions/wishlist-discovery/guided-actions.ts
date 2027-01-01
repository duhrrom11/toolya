import { parseDocument } from './safe-document.ts';
import { amazonHost, compact, listLink, matchResult, normalizeSearch, regions, searchPlan, sameSite, sourceUrl, domainCountry, countryName, snapshotImage, blockedSource, normalizeBlockedHosts, defaultBlockedHosts, homepageUrl, previewTargets, canonicalCountry } from './guided-model.mjs';
import { inspectList, inspectSource, websiteDetails, inspectHomepage, imprintLocation } from './guided-source.mjs';
import { duplicateGroups, restingSource, unreadableHosts, unreadableSource } from './finder-quality.mjs';
import { FinderHttpError, networkForStep } from './guided-network.ts';

const MARKETS=['amazon.de','amazon.com','amazon.fr','amazon.co.uk','amazon.es','amazon.it','amazon.nl','amazon.pl','amazon.se','amazon.co.jp','amazon.ca','amazon.com.au','amazon.com.be','amazon.ie','amazon.in','amazon.sg','amazon.com.br','amazon.com.mx','amazon.com.tr','amazon.ae','amazon.sa','amazon.eg','amazon.co.za'];
const RUNS='wishlist_finder_runs', PRESETS='wishlist_finder_presets', PREFS='wishlist_finder_source_preferences';
const MEMORY='wishlist_finder_source_memory';
const MAX_RESULTS=240, PAGE_SIZE=25, HITS_PER_QUERY=12, MAX_SOURCES=300;
const EMPTY_COUNTS={queries:0,sources:0,failed:0,resting:0,helpPages:0,lists:0,match:0,known:0,excluded:0,terms:0,country:0,countryUnknown:0,category:0,occasion:0,items:0,itemsUnknown:0,unavailable:0};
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
 homepage:result.homepage||'',description:result.description||'',city:result.city||'',postcode:result.postcode||'',
});
const signature=(x:any)=>JSON.stringify([x.name,x.health,x.countryCode,x.imageOptions?.[0]?.url,x.categories,x.occasions,x.listTitle,x.items]);
const byRun=(state:any)=>Object.values(state.findings) as any[];

function summary(run:any) {
 return {id:run.id,status:run.status,startedAt:run.created_at,filters:run.filters,profileId:run.profile_id,
  counts:run.state.counts,planned:run.state.plan.length,lastQuery:run.state.lastQuery,
  truncated:run.state.truncated===true,message:run.state.message||'',previous:run.state.previous?{id:run.state.previous.id,startedAt:run.state.previous.startedAt}:null};
}

async function sourceSearch(query:any,filters:any,key:string,blocked:string[]) {
 const response=await fetch('https://api.tavily.com/search',{
  method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({query:query.query,search_depth:'basic',max_results:12,topic:'general',
   include_answer:false,include_raw_content:false,exclude_domains:unique([...MARKETS,...blocked,...(filters.source?[]:unreadableHosts)]).slice(0,150),
   ...(filters.source?{include_domains:[new URL(filters.source).hostname]}
    :query.alternative?{include_domains:['throne.com','giftster.com']}:{}),
  }),
  signal:AbortSignal.timeout(10500),
 });
 if(!response.ok){await response.body?.cancel();throw new FinderHttpError(response.status);}
 const payload=await response.json();
 return unique((Array.isArray(payload.results)?payload.results:[]).slice(0,20)
  .map((item:any)=>sourceUrl(item.url)).filter((url:string)=>url&&!amazonHost(url)&&!blockedSource(url,blocked)&&(filters.source||!unreadableSource(url))))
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

async function scanSource(url:string,filters:any,blocked:string[]) {
 if(blockedSource(url,blocked))return {candidates:[],related:[]};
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
 if(blockedSource(page.url,blocked))return {candidates:[],related:[]};
 const result=await inspectSource({document:parseDocument(page.html),base:page.url,filters,
  resolveRedirect:(value:string,base:string)=>network.resolveAlias(value,base)});
 const official=new Map<string,Promise<any[]>>();
 for(const candidate of result.candidates){
  if(candidate.imageOptions.some((option:any)=>option.kind!=='icon')||!candidate.explicitOwner)continue;
  const links=[...candidate.official,...result.related.filter((link:string)=>sameSite(new URL(link),new URL(page.url))&&/press|presse/iu.test(new URL(link).pathname))];
  if(links.length&&!official.has(links[0])&&official.size<2)official.set(links[0],getOfficialImages(network,links));
  if(official.has(links[0]))candidate.enrichment=official.get(links[0]);
 }
 const needsPlace=result.candidates.filter((candidate:any)=>candidate.ownerType==='organization'&&candidate.homepage&&!candidate.city);
 if(needsPlace.length&&result.imprint&&!blockedSource(result.imprint,blocked)){
  const place=await network.page(result.imprint,'source').then(found=>imprintLocation(parseDocument(found.html),found.url,needsPlace[0].countryCode)).catch(()=>null);
  if(place?.city)for(const candidate of needsPlace){
   Object.assign(candidate,{city:place.city,postcode:place.postcode});
   if(place.country&&!candidate.countryCode)Object.assign(candidate,{countryCode:place.country,countryEvidence:{kind:'address',value:countryName(place.country),source:result.imprint}});
  }
 }
 const availability=await Promise.all(result.candidates.map(async (candidate:any)=>{
  const {enrichment,...finding}=candidate;
  const [checked,images]=await Promise.all([inspectAvailability(finding,network),enrichment||[]]);
  if(images.length)finding.imageOptions=[...new Map([...finding.imageOptions.filter((x:any)=>x.kind!=='icon'),...images,...finding.imageOptions].map(x=>[x.url,x])).values()].slice(0,10);
  return {...finding,...checked};
 }));
 return {candidates:availability,related:result.related,help:result.help};
}

async function stage(db:any,result:any) {
 if(result.platform!=='Amazon'||result.health==='unavailable')return null;
 return must(await db.rpc('wishlist_finder_record',{
  p_candidate:{list_key:result.key,name:result.name,type:result.ownerType,source_url:result.source,
   wishlist_url:result.url,country:countryName(result.countryCode)},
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
  source:previous.source,evidence:previous.evidence,imageOptions:previous.imageOptions,official:previous.official,homepage:previous.homepage,description:previous.description,city:previous.city,postcode:previous.postcode});
 if(previous?.countryCode&&(!entry.countryCode||entry.countryEvidence?.kind==='domain'&&previous.countryEvidence?.kind==='address')&&previous.identity&&entry.identity===previous.identity){
  entry.countryCode=previous.countryCode;entry.countryEvidence=previous.countryEvidence;
 }
 if(previous?.reason==='match'&&previous.source!==result.source){
  entry.categories=unique([...previous.categories,...entry.categories]);
  entry.occasions=unique([...previous.occasions,...entry.occasions]);
 }
 for(const field of ['context','label','explicitOwner'])delete entry[field];
 const reason=result.known===true?'known':entry.health==='unavailable'?'unavailable':matchResult({...entry,context:result.context},filters,{fromSearch});
 if(previous===undefined)state.counts.lists++;
 else state.counts[previous.reason]=(state.counts[previous.reason]||0)-1;
 state.counts[reason]=(state.counts[reason]||0)+1;
 const prior=state.previous?.findings?.[entry.key];
 const change=!prior?'new':prior.health!=='public'&&entry.health==='public'?'reachable':prior.signature!==signature(entry)?'changed':'same';
 return Object.assign(entry,{reason,change,id:previous?.id??null});
}

export async function guidedAction(db:any, actor:string, body:any, key:string, reply:(status:number,body:unknown)=>Response, weekly?:{label:string,plan:any[]}) {
 const userRuns=()=>db.from(RUNS).select('*').eq('actor_id',actor);
 const sourceSettings=async()=>must(await db.from(PREFS).select('hostname,blocked').eq('actor_id',actor).limit(100));
 const blockedHosts=async()=>normalizeBlockedHosts((await sourceSettings()).filter((row:any)=>row.blocked).map((row:any)=>row.hostname));
 const getRun=async(id:unknown)=>{
  if(!uuid(id))throw Error('Ungültiger Suchlauf.');
  const result=must(await userRuns().eq('id',id).maybeSingle());
  if(!result)throw Error('Suchlauf wurde nicht gefunden.');
  return result;
 };
 const remember=async(url:string,outcome:string,lists:number)=>
  must(await db.from(MEMORY).upsert({source_url:url,outcome,lists,checked_at:new Date().toISOString()},{onConflict:'source_url'}));
 const getCandidate=async(id:unknown)=>{
  if(!uuid(id))throw Error('Ungültiger Fund.');
  const result=must(await db.from('wishlist_discovery_candidates').select('*').eq('id',id).maybeSingle());
  if(!result)throw Error('Fund wurde nicht gefunden.');
  return result;
 };
 const eligibleTarget=async(target:any,candidate:any)=>{
  try{
   const page=await networkForStep().page(target.url,target.kind==='amazon'?'list':'source');
   const doc=parseDocument(page.html);
   if(target.kind==='amazon')return inspectList(doc,'Amazon').health==='public'?{...target,url:page.url}:null;
   if(!inspectHomepage(doc,page.url))return null;
   const review=candidate.finder_review||{},details=candidate.finder_details||{};
   const actual=websiteDetails(doc,page.url);
   const normalize=(value:any)=>compact(value,160).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
   const expected=normalize(candidate.name),observed=normalize(actual.name);
   const confirmed=review.profileConfirmed===true&&!!review.homepage;
   const matched=expected.length>=4&&observed.length>=4&&(expected.includes(observed)||observed.includes(expected));
   const evidence=sourceUrl(details.identity)&&actual.identity&&sameSite(new URL(details.identity),new URL(actual.identity));
   return confirmed||matched||evidence?{...target,url:page.url}:null;
  }catch{return null;}
 };
 const publicProfileFor=async(candidate:any)=>{
  if(candidate.status!=='published')return null;
  const imported=must(await db.from('wishlist_imported_entries').select('id').eq('list_key',candidate.list_key).eq('migrated_to_directory',true).maybeSingle());
  if(!imported)throw Error('Veröffentlichtes Profil wurde nicht eindeutig gefunden.');
  const profile=must(await db.from('wishlist_directory_profiles').select('id').eq('id',imported.id).eq('managed_by_finder',true).is('owner_id',null).eq('visibility','directory').maybeSingle());
  if(!profile)throw Error('Das Profil ist nicht mehr öffentlich oder nicht vom Finder verwaltet.');
  const linked=must(await db.from('wishlist_directory_lists').select('id').eq('profile_id',profile.id).eq('url',candidate.wishlist_url).eq('visibility','directory').limit(1));
  if(!linked.length)throw Error('Die veröffentlichte Wunschliste passt nicht mehr zum Fund.');
  return profile.id;
 };
 switch(body.action){
  case 'guided_sources':return reply(200,{blocked:await blockedHosts()});
  case 'guided_source_set':{
   const url=sourceUrl(typeof body.hostname==='string'?(body.hostname.includes('://')?body.hostname:'https://'+body.hostname):'');
   if(!url)return reply(400,{error:'Ungültige Domain.'});
   const hostname=host(url);
   if(defaultBlockedHosts.some(h=>hostname===h||hostname.endsWith('.'+h)))return reply(400,{error:'Facebook ist dauerhaft ausgeschlossen.'});
   const existing=await sourceSettings();
   if(body.blocked===true){
    if(existing.length>=96&&!existing.some((row:any)=>row.hostname===hostname))return reply(409,{error:'Maximal 96 zusätzliche Quellenregeln.'});
    must(await db.from(PREFS).upsert({actor_id:actor,hostname,blocked:true},{onConflict:'actor_id,hostname'}));
   }else must(await db.from(PREFS).delete().eq('actor_id',actor).eq('hostname',hostname).eq('blocked',true));
   return reply(200,{blocked:await blockedHosts()});
  }
  case 'guided_preview_targets':{
   const candidate=await getCandidate(body.id);
   const eligible=await Promise.all(previewTargets(candidate).map(target=>eligibleTarget(target,candidate)));
   return reply(200,{targets:eligible.filter(Boolean)});
  }
  case 'guided_snapshot_get':{
   const candidate=await getCandidate(body.id);
   const snapshot=must(await db.from('wishlist_finder_snapshots').select('source_kind,source_url,image_data,captured_at,public_approved,review_mode').eq('candidate_id',candidate.id).maybeSingle());
   return reply(200,{snapshot});
  }
  case 'guided_snapshot_save':{
   const candidate=await getCandidate(body.id);
   if(!['new','published'].includes(candidate.status))return reply(409,{error:'Nur aktive Funde können einen Snapshot erhalten.'});
   const image=snapshotImage(body.imageData);
   if(!image||body.confirmed!==true)return reply(400,{error:'Bitte einen echten, geprüften JPEG-Snapshot bestätigen.'});
   const target=previewTargets(candidate).find(t=>t.kind===body.kind);
   if(!target)return reply(400,{error:'Unzulässiges Snapshot-Ziel.'});
   const checked=await eligibleTarget(target,candidate);
   if(!checked||checked.url!==sourceUrl(body.sourceUrl))return reply(400,{error:'Die gewählte Seite ist nicht als öffentliche Vorschau bestätigt.'});
   const mode=body.mode==='automated'?'automated':'manual';
   const approved=mode==='manual'&&body.approved===true;
   const publishedProfile=approved?await publicProfileFor(candidate):null;
   const fields={candidate_id:candidate.id,source_kind:checked.kind,source_url:checked.url,image_data:image,captured_at:new Date().toISOString(),public_approved:approved,review_mode:mode,published_profile_id:publishedProfile};
   must(await db.from('wishlist_finder_snapshots').upsert(fields,{onConflict:'candidate_id'}));
   return reply(200,{ok:true});
  }
  case 'guided_snapshot_crop':{
   const candidate=await getCandidate(body.id);
   if(!['new','published'].includes(candidate.status))return reply(409,{error:'Nur aktive Funde können bearbeitet werden.'});
   const image=snapshotImage(body.imageData);
   if(!image||typeof body.capturedAt!=='string')return reply(400,{error:'Ungültiger Ausschnitt.'});
   const saved=must(await db.from('wishlist_finder_snapshots').update({image_data:image,captured_at:new Date().toISOString(),public_approved:false,review_mode:'manual',published_profile_id:null}).eq('candidate_id',candidate.id).eq('captured_at',body.capturedAt).select('candidate_id'));
   return saved.length?reply(200,{ok:true}):reply(409,{error:'Snapshot wurde parallel verändert. Bitte erneut laden.'});
  }
  case 'guided_snapshot_approve':{
   const candidate=await getCandidate(body.id);
   if(!['new','published'].includes(candidate.status)||body.confirmed!==true||body.approved!==true)return reply(400,{error:'Bitte Snapshot und öffentliche Bildrechte ausdrücklich prüfen.'});
   const snapshot=must(await db.from('wishlist_finder_snapshots').select('source_kind,source_url,captured_at').eq('candidate_id',candidate.id).maybeSingle());
   if(!snapshot||snapshot.captured_at!==body.capturedAt)return reply(409,{error:'Snapshot wurde parallel verändert. Bitte erneut prüfen.'});
   const target=previewTargets(candidate).find(t=>t.kind===snapshot.source_kind);
   const checked=target?await eligibleTarget(target,candidate):null;
   if(!checked||checked.url!==snapshot.source_url)return reply(400,{error:'Die Snapshot-Quelle ist nicht mehr bestätigt.'});
   const profile=await publicProfileFor(candidate);
   const saved=must(await db.from('wishlist_finder_snapshots').update({public_approved:true,review_mode:'manual',published_profile_id:profile}).eq('candidate_id',candidate.id).eq('captured_at',snapshot.captured_at).select('candidate_id'));
   return saved.length?reply(200,{ok:true}):reply(409,{error:'Snapshot wurde parallel verändert.'});
  }
  case 'guided_snapshot_remove':{
   const candidate=await getCandidate(body.id);
   must(await db.rpc('wishlist_snapshot_remove_and_opt_out',{p_id:candidate.id}));
   return reply(200,{ok:true});
  }
  case 'guided_enrich':{
   const candidate=await getCandidate(body.id);
   if(candidate.status!=='new')return reply(409,{error:'Nur neue Funde können ergänzt werden.'});
   const review=candidate.finder_review||{},details=candidate.finder_details||{};
   const home=previewTargets(candidate).find(x=>x.kind==='homepage');
   if(!home)return reply(400,{error:'Keine passende Homepage vorhanden.'});
   const target=await eligibleTarget(home,candidate);
   if(!target)return reply(400,{error:'Die Homepage ist nicht lesbar oder blockiert.'});
   const page=await networkForStep().page(target.url,'source');
   const document=parseDocument(page.html);if(!inspectHomepage(document,page.url))return reply(400,{error:'Homepage nicht mehr lesbar.'});
   const found=websiteDetails(document,page.url);
   const next={...details,homepage:target.url,description:details.description||found.description,city:details.city||(candidate.type==='organization'?found.city:''),postcode:details.postcode||(candidate.type==='organization'?found.postcode:''),
    imageOptions:[...new Map([...(details.imageOptions||[]),...found.imageOptions].map(x=>[x.url,x])).values()].slice(0,12)};
   const changes:any={finder_details:next};
   if(!candidate.country&&!Object.hasOwn(review,'countryOrigin')){
    const code=found.countryCode||domainCountry(target.url);
    if(countryName(code)){
     changes.country=countryName(code);
     changes.finder_review={...review,countryOrigin:found.countryEvidence?.kind||'domain'};
     next.countryCode=code;next.countryEvidence=found.countryEvidence;
    }
   }
   const saved=must(await db.from('wishlist_discovery_candidates').update(changes).eq('id',candidate.id).eq('status','new').eq('finder_review',JSON.stringify(review)).eq('finder_details',JSON.stringify(details)).select('id'));
   return saved.length?reply(200,{ok:true}):reply(409,{error:'Der Fund wurde parallel verändert. Bitte neu laden.'});
  }
  case 'guided_related':{
   const candidate=await getCandidate(body.id),identity=sourceUrl(candidate.finder_details?.identity);
   if(!identity)return reply(200,{rows:[]});
   const rows=must(await db.from('wishlist_discovery_candidates').select('id,name,status,wishlist_url').eq('finder_details->>identity',identity).neq('id',candidate.id).limit(30));
   return reply(200,{rows});
  }
  case 'guided_duplicates':{
   const rows=must(await db.from('wishlist_discovery_candidates').select('id,name,status,country,source_url,wishlist_url').in('status',['new','published']).order('found_at',{ascending:false}).limit(1000));
   return reply(200,{groups:duplicateGroups(rows).slice(0,60)});
  }
  case 'guided_health':{
   const candidate=await getCandidate(body.id);
   const checked=await inspectAvailability({url:candidate.wishlist_url,platform:'Amazon'},networkForStep());
   const details={...candidate.finder_details,...checked,checkedAt:new Date().toISOString()};
   const saved=must(await db.from('wishlist_discovery_candidates').update({finder_details:details}).eq('id',candidate.id).eq('finder_details',JSON.stringify(candidate.finder_details)).select('id'));
   return saved.length?reply(200,{health:checked.health}):reply(409,{error:'Der Fund wurde parallel verändert. Bitte neu laden.'});
  }
  case 'guided_overview':{
   const [presets,runs]=await Promise.all([
    db.from(PRESETS).select('id,name,filters').eq('actor_id',actor).order('updated_at',{ascending:false}).limit(30),
    db.from(RUNS).select('id,status,created_at,filters,profile_id,weekly:state->>weekly').eq('actor_id',actor).order('created_at',{ascending:false}).limit(20),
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
   const filters=normalizeSearch(body.filters),blocked=await blockedHosts();
   if(filters.source&&blockedSource(filters.source,blocked))return reply(400,{error:'Diese Quelle ist gesperrt.'});
   let profileId=null;
   if(body.profileId){
    if(!uuid(body.profileId))return reply(400,{error:'Ungültiges Suchprofil.'});
    const profile=must(await db.from(PRESETS).select('id,filters').eq('id',body.profileId).eq('actor_id',actor).maybeSingle());
    if(!profile||JSON.stringify(normalizeSearch(profile.filters))!==JSON.stringify(filters))return reply(400,{error:'Suchprofil wurde verändert. Bitte erneut auswählen.'});
    profileId=profile.id;
   }
   const supplied=Array.isArray(body.urls)?unique(body.urls.slice(0,3).map(sourceUrl).filter((url:string)=>url&&!amazonHost(url)&&!blockedSource(url,blocked))):[];
   if(Array.isArray(body.urls)&&!supplied.length)return reply(400,{error:'Bitte eine öffentliche HTTPS-Quellseite außerhalb Amazons eingeben.'});
   if(!key&&!supplied.length)return reply(503,{error:'Bitte zuerst einen Tavily-API-Schlüssel hinterlegen.'});
   let prior=userRuns().eq('status','complete');
   prior=profileId?prior.eq('profile_id',profileId):prior.is('profile_id',null).eq('filters',JSON.stringify(filters));
   const previousRun=supplied.length?null:must(await prior.order('created_at',{ascending:false}).limit(1))[0];
   const plan=weekly?weekly.plan:supplied.length?[]:searchPlan(filters);
   const revisits=previousRun?unique(byRun(previousRun.state).filter(x=>x.reason==='match').map(x=>x.source)).slice(0,8):[];
   const queue=(supplied.length?supplied:unique([...(filters.source?[filters.source]:[]),...revisits])).filter(url=>!blockedSource(url,blocked)).map(url=>({url,depth:0}));
   const previous=previousRun?{id:previousRun.id,startedAt:previousRun.created_at,findings:Object.fromEntries(byRun(previousRun.state)
    .map(x=>[x.key,{health:x.health,signature:signature(x)}]))}:null;
   const state={plan,queue,seen:[],findings:{},counts:{...EMPTY_COUNTS},targeted:!!filters.source||supplied.length>0,previous,...(weekly?{weekly:weekly.label}:{})};
   const run=must(await db.from(RUNS).insert({actor_id:actor,profile_id:profileId,filters,state}).select().single());
   return reply(200,{run:summary(run)});
  }
  case 'guided_view':{
   const run=await getRun(body.id);
   const kind=['changes','unknown','rejected','all'].includes(body.view)?body.view:'matches';
   const blocked=await blockedHosts();
   const entries=byRun(run.state).filter(x=>!blockedSource(x.source,blocked)).filter(x=>kind==='all'||(kind==='changes'?x.reason==='match'&&x.change!=='same'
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
   const keys=page.filter(x=>x.platform==='Amazon'&&['match','countryUnknown','known'].includes(x.reason)).map(x=>x.key);
   const staged=keys.length?must(await db.from('wishlist_discovery_candidates').select('*,wishlist_finder_snapshots(source_kind,captured_at,public_approved)').in('list_key',keys)):[];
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
    const blocked=await blockedHosts();
    state.queue=state.queue.filter((item:any)=>!blockedSource(item.url,blocked));
    state.message='';
    if(state.queue.length){
     const current=state.queue.shift();
     state.seen.push(current.url);state.counts.sources++;
     let result;
     try {result=await scanSource(current.url,filters,blocked);}
     catch(error){state.counts.failed++;await remember(current.url,'failed',0);state.message='Quelle nicht lesbar: '+(error instanceof FinderHttpError?error.message:'Netzwerk, Zeitlimit, robots.txt oder Dokumentformat.');}
     if(result){
      const keys=result.candidates.filter((x:any)=>x.platform==='Amazon').map((x:any)=>x.key);
      const prior=keys.length?must(await db.from('wishlist_discovery_candidates').select('list_key,finder_review,status').in('list_key',keys)):[];
      const reviews=new Map<string,any>(prior.map((row:any)=>[row.list_key,row]));
      for(const finding of result.candidates){
       const existing=reviews.get(finding.key),review=existing?.finder_review;
       if(Array.isArray(review?.categories))finding.categories=review.categories;
       if(filters.skipKnown===true&&existing&&!state.findings[finding.key])finding.known=true;
       if(state.findings[finding.key]?.reason==='known')finding.known=true;
       if(!state.findings[finding.key]&&Object.keys(state.findings).length>=MAX_RESULTS){state.truncated=true;break;}
       const entry=track(state,finding,filters,current.fromSearch===true);
       if(entry.reason==='match'&&entry.platform==='Amazon'&&!blockedSource(entry.source,blocked))entry.id=await stage(db,entry);
       state.findings[entry.key]=entry;
      }
      const reasons=result.candidates.map((x:any)=>state.findings[x.key]?.reason);
      await remember(current.url,!reasons.length?'empty':filters.skipKnown&&reasons.every((reason:string)=>reason==='known')?'known':'lists',reasons.length);
      // A search hit without a list often links it one click further, on "Helfen", "Donate" or "My wish list".
      if(!state.targeted&&!result.candidates.length&&!current.depth&&state.counts.sources<MAX_SOURCES){
       for(const url of result.help||[]){
        if(blockedSource(url,blocked)||state.seen.includes(url)||state.queue.some((item:any)=>item.url===url))continue;
        state.queue.push({url,depth:1,fromSearch:current.fromSearch===true});state.counts.helpPages=(state.counts.helpPages||0)+1;
       }
      }
      if(state.targeted&&current.depth<1&&state.counts.sources<20){
       for(const url of result.related){
        if(!blockedSource(url,blocked)&&!state.seen.includes(url)&&!state.queue.some((item:any)=>item.url===url)&&state.queue.length<12)state.queue.push({url,depth:1});
       }
      }
     }
    }else if(state.plan.length>state.counts.queries&&!state.truncated){
     if(!key)return reply(503,{error:'Tavily ist nicht eingerichtet.'});
     const credit=must(await db.rpc('wishlist_tavily_quota',{claim:true}));
     if(!credit.allowed)return reply(200,{run:summary(claim),paused:'Tavily-Monatslimit erreicht. Der Lauf kann nach einer Freigabe des Kontingents fortgesetzt werden.'});
     const query=state.plan[state.counts.queries];
     const urls=await sourceSearch(query,filters,key,blocked);
     const preferred=must(await db.from(PREFS).select('hostname').eq('actor_id',actor).eq('blocked',false).limit(100));
     const ranks=new Set(preferred.map((row:any)=>row.hostname));
     urls.sort((a,b)=>Number(ranks.has(host(b)))-Number(ranks.has(host(a))));
     const unseen=urls.filter(url=>!state.seen.includes(url)).slice(0,HITS_PER_QUERY);
     const memory=unseen.length&&!state.targeted?must(await db.from(MEMORY).select('source_url,outcome,checked_at').in('source_url',unseen)):[];
     const resting=new Set(memory.filter((row:any)=>restingSource(row)).map((row:any)=>row.source_url));
     state.counts.resting=(state.counts.resting||0)+resting.size;
     state.queue=unseen.filter(url=>!resting.has(url)).map(url=>({url,depth:0,fromSearch:true}));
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
   if(!result||result.reason!=='countryUnknown'||result.platform!=='Amazon'||blockedSource(result.source,await blockedHosts()))return reply(400,{error:'Dieser Fund kann nicht übernommen werden.'});
   const id=await stage(db,result);
   return reply(200,{id});
  }
  case 'guided_feedback':{
   const candidate=await getCandidate(body.id);
   if(body.kind==='preferSource'){
    const url=sourceUrl(candidate.finder_details.resultSource||candidate.source_url);
    if(!url||blockedSource(url,await blockedHosts()))return reply(400,{error:'Keine passende oder freigegebene Quelle.'});
    const existing=await sourceSettings();
    if(existing.length>=96&&!existing.some((row:any)=>row.hostname===host(url)))return reply(409,{error:'Maximal 96 zusätzliche Quellenregeln.'});
    must(await db.from(PREFS).upsert({actor_id:actor,hostname:host(url)},{onConflict:'actor_id,hostname',ignoreDuplicates:true}));
    return reply(200,{ok:true});
   }
   if(candidate.status!=='new'&&body.kind!=='favorite')return reply(409,{error:'Nur neue Funde können bearbeitet werden.'});
   const review={...candidate.finder_review};
   const changes:any={};
   if(body.kind==='manualImage'){
    const image=sourceUrl(body.url);
    if(!image)return reply(400,{error:'Bitte eine öffentliche HTTPS-Bild-URL eingeben.'});
    review.image=image;review.imageApproved=body.approved===true;review.manualImage=true;
    review.extraImages=[{url:image,kind:'profile',source:homepageUrl(review.homepage||candidate.source_url)||candidate.source_url,evidence:'Manuelle Auswahl'},...(review.extraImages||[]).filter((x:any)=>x.url!==image)].slice(0,12);
    review.rejectedImages=(review.rejectedImages||[]).filter((url:string)=>url!==image);
    changes.logo_url=review.imageApproved?image:'';
   }else if(body.kind==='profile'){
    const name=compact(body.name,160),country=compact(body.country,80),city=compact(body.city,80),description=compact(body.description,500);
    if(!name)return reply(400,{error:'Name fehlt.'});
    const homepage=homepageUrl(body.homepage,{preservePath:true});
    if(body.homepage&&!homepage)return reply(400,{error:'Bitte eine echte öffentliche Homepage außerhalb von Amazon und sozialen Netzwerken eingeben.'});
    review.homepage=homepage;review.homepageDisabled=body.noHomepage===true;
    review.city=city;review.description=description;review.descriptionApproved=body.descriptionApproved===true;review.profileConfirmed=body.profileConfirmed===true;
    const inferred=domainCountry(homepage||(!review.homepageDisabled?candidate.finder_details.homepage||(!candidate.finder_details.resultSource?candidate.source_url:''):''));
    changes.name=name;changes.country=canonicalCountry(country)||countryName(inferred);
    review.countryOrigin=country?(canonicalCountry(country)===candidate.country?review.countryOrigin||candidate.finder_details.countryEvidence?.kind||'manual':'manual'):(inferred?'domain':'');
   }else if(body.kind==='favorite'){
    review.favorite=body.value===true;
   }else if(body.kind==='restoreRevision'){
    const history=Array.isArray(review.history)?review.history:[];
    const revision=history.find((item:any)=>item.id===body.revision);
    if(!revision)return reply(400,{error:'Änderung nicht gefunden.'});
    for(const field of ['homepage','homepageDisabled','city','description','descriptionApproved','profileConfirmed','countryOrigin','image','imageApproved','manualImage','categories','favorite']){
     if(Object.hasOwn(revision.review,field))review[field]=revision.review[field];else delete review[field];
    }
    changes.name=revision.name;changes.country=revision.country;changes.logo_url=revision.logo_url;
   }else if(body.kind==='category'){
    review.categories=normalizeSearch({categories:body.categories}).categories;
   }else if(body.kind==='image'||body.kind==='rejectImage'){
    const image=sourceUrl(body.url);
    const options=[...(candidate.finder_details.imageOptions||[]),...(review.extraImages||[])];
    if(!image||!options.some(option=>option.url===image))return reply(400,{error:'Bild stammt nicht aus den geprüften Vorschlägen.'});
    if(body.kind==='image'){
     review.image=image;review.imageApproved=body.approved===true;review.manualImage=false;
     review.rejectedImages=(review.rejectedImages||[]).filter((url:string)=>url!==image);
    }else{
     review.rejectedImages=unique([image,...(review.rejectedImages||[])]).slice(0,16);
     if(review.image===image){delete review.image;delete review.imageApproved;}
    }
   }else return reply(400,{error:'Unbekannte Korrektur.'});
   const previousReview:any={};
   for(const field of ['homepage','homepageDisabled','city','description','descriptionApproved','profileConfirmed','countryOrigin','image','imageApproved','manualImage','categories','favorite'])if(Object.hasOwn(candidate.finder_review,field))previousReview[field]=candidate.finder_review[field];
   review.history=[{id:crypto.randomUUID(),at:new Date().toISOString(),kind:body.kind,name:candidate.name,country:candidate.country,logo_url:candidate.logo_url,review:previousReview},...(Array.isArray(review.history)?review.history:[])].slice(0,12);
   changes.finder_review=review;
   if(body.kind==='image'||(body.kind==='rejectImage'&&candidate.logo_url===body.url))changes.logo_url=review.imageApproved?review.image:'';
   const rows=must(await db.from('wishlist_discovery_candidates').update(changes).eq('id',candidate.id).eq('status',candidate.status)
    .eq('finder_review',JSON.stringify(candidate.finder_review)).select('id'));
   return rows.length?reply(200,{ok:true}):reply(409,{error:'Der Fund wurde parallel verändert. Bitte neu laden.'});
  }
  case 'guided_images':{
   const candidate=await getCandidate(body.id);
   if(candidate.status!=='new')return reply(409,{error:'Nur neue Funde können bearbeitet werden.'});
   const url=sourceUrl(candidate.finder_details.resultSource||candidate.source_url);
   if(!url||blockedSource(url,await blockedHosts()))return reply(400,{error:'Keine freigegebene Bildquelle vorhanden.'});
   const network=networkForStep();
   const page=await network.page(url,'source');
   const document=parseDocument(page.html);
   const scanned=await inspectSource({document,base:page.url,filters:normalizeSearch(),resolveRedirect:(value:string,base:string)=>network.resolveAlias(value,base)});
   const owner=scanned.candidates.find(result=>result.key===candidate.list_key);
   const local=owner?.imageOptions||[];
   const links=(owner?.official||[]).concat(owner?scanned.related.filter((link:string)=>sameSite(new URL(link),new URL(page.url))&&/press|presse|about|ueber|über/iu.test(new URL(link).pathname)):[]);
   const extras=await getOfficialImages(network,links);
   const images=[...new Map([...local,...extras].map(option=>[option.url,option])).values()].slice(0,12);
   const priorReview=candidate.finder_review||{};
   const manual=priorReview.manualImage&&priorReview.image?[{url:priorReview.image,kind:'profile',source:candidate.source_url,evidence:'Manuelle Auswahl'}]:[];
   const review={...priorReview,extraImages:[...new Map([...manual,...images].map(option=>[option.url,option])).values()].slice(0,12)};
   const rows=must(await db.from('wishlist_discovery_candidates').update({finder_review:review}).eq('id',candidate.id).eq('status','new')
    .eq('finder_review',JSON.stringify(candidate.finder_review)).select('id'));
   return rows.length?reply(200,{count:images.length}):reply(409,{error:'Der Fund wurde parallel verändert. Bitte neu laden.'});
  }
  default:return reply(400,{error:'Unbekannte Finder-Aktion.'});
 }
}
