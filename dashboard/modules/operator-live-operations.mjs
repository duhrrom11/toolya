// Deliberate, read-only public probes. Never send Supabase sessions, cookies, or private repository data.
const base='https://api.github.com/repos/duhrrom11/toolya';
const gh='https://github.com/duhrrom11/toolya';
const site='https://toolya.app';
export const SITE_TARGETS=Object.freeze([
 {name:'Toolya',path:'/',marker:'id="toolDiscovery"'},
 {name:'Toolya English',path:'/en/',marker:'id="toolDiscovery"'},
 {name:'Dashboard',path:'/dashboard/',marker:'id="welcome-heading"'},
 {name:'Wunschlisten / Wishlists',path:'/tools/wishes/public.html',marker:'id="wishlistCloudSection"'},
 {name:'Haushaltsbuch / Budget',path:'/tools/budget/',marker:'id="toolya-auth-title"'}
].map(Object.freeze));
const safeString=(s,max=160)=>typeof s==='string'?s.slice(0,max):'';
const id=n=>Number.isSafeInteger(n)&&n>0;
const date=s=>typeof s==='string'&&s.length<=40&&Number.isFinite(Date.parse(s))?s:null;
export function parsePublicPulls(value){
 if(!Array.isArray(value)||value.length>20)throw Error('Invalid pull response');
 return value.map(p=>{
  if(!id(p?.number)||p.state!=='open'||typeof p.title!=='string')throw Error('Invalid pull');
  return {number:p.number,title:safeString(p.title),draft:p.draft===true,updatedAt:date(p.updated_at),url:gh+'/pull/'+p.number};
 });
}
export function parsePublicRuns(value){
 if(!Array.isArray(value?.workflow_runs)||value.workflow_runs.length>20)throw Error('Invalid run response');
 return value.workflow_runs.map(r=>{
  if(!id(r?.id)||typeof r.name!=='string'||r.head_branch!=='main'||typeof r.status!=='string')throw Error('Invalid workflow');
  return {id:r.id,name:safeString(r.name,100),status:safeString(r.status,40),conclusion:safeString(r.conclusion,40)||null,updatedAt:date(r.updated_at),url:gh+'/actions/runs/'+r.id};
 });
}
async function bounded(fetcher,url,signal,read){
 if(signal?.aborted)throw Error('Cancelled');
 const controller=new AbortController();
 const stop=()=>controller.abort();
 signal?.addEventListener('abort',stop,{once:true});
 const timer=setTimeout(stop,8000);
 try{
  const response=await fetcher(url,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:controller.signal});
  if(controller.signal.aborted)throw Error('Cancelled');
  return await read(response);
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
}
async function githubResource(fetcher,path,parse,signal){
 try{
  return await bounded(fetcher,base+path,signal,async response=>{
   if(!response.ok)return {status:[403,429].includes(response.status)?'limited':'http_error',http:response.status,rows:[]};
   return {status:'ok',http:response.status,rows:parse(await response.json())};
  });
 }catch{return {status:'unavailable',http:null,rows:[]};}
}
export async function fetchPublicDevelopment(fetcher,signal){
 const pulls=await githubResource(fetcher,'/pulls?state=open&per_page=20&sort=updated&direction=desc',parsePublicPulls,signal);
 const runs=pulls.status==='limited'?{status:'limited',http:null,rows:[]}:await githubResource(fetcher,'/actions/runs?branch=main&per_page=20',parsePublicRuns,signal);
 return {checkedAt:new Date().toISOString(),pulls,runs};
}
export async function checkPublicPages(fetcher,signal){
 const checkedAt=new Date().toISOString();
 const rows=await Promise.all(SITE_TARGETS.map(async target=>{
  try{
   return await bounded(fetcher,site+target.path,signal,async response=>{
    if(!response.ok)return {name:target.name,path:target.path,status:'http_error',http:response.status};
    const html=await response.text();
    return {name:target.name,path:target.path,status:typeof html==='string'&&html.toLowerCase().includes(target.marker.toLowerCase())?'reachable':'unexpected',http:response.status};
   });
  }catch{return {name:target.name,path:target.path,status:'unavailable',http:null};}
 }));
 return {checkedAt,rows};
}
export function renderLiveOperations(ctx){
 const {active,en,card,el,note,button,link,development,website,busy,onDevelopment,onWebsite,available}=ctx;
 const t=(de,english)=>en?english:de;
 const label=s=>({ok:t('Abgerufen','Retrieved'),reachable:t('Erreichbar','Reachable'),limited:t('API-Limit oder Zugriff verweigert','Rate limit or access denied'),http_error:t('HTTP-Fehler','HTTP error'),unexpected:t('Unerwarteter Inhalt','Unexpected content'),unavailable:t('Nicht bestätigt','Unconfirmed')}[s]||s);
 if(['development','automation','connections'].includes(active)){
  const c=card(t('GitHub · öffentliche Live-Daten','GitHub · public live data'));
  note(c,t('Auf Anfrage: bis zu 20 offene Pull Requests und 20 aktuelle main-Workflowläufe. Öffentliche GitHub-API ohne Token; kein Zugriff auf private Repositories.','On demand: up to 20 open pull requests and 20 recent main workflow runs. Public GitHub API without tokens; no private repository access.'));
  const load=button(busy==='development'?t('Lädt …','Loading …'):t('GitHub aktualisieren','Refresh GitHub'),onDevelopment);load.disabled=!!busy||!available;c.append(load);
  if(development){note(c,t('Abruf: ','Checked: ')+development.checkedAt);
   for(const [name,resource] of [[t('Offene Pull Requests','Open pull requests'),development.pulls],[t('Workflowläufe auf main','Workflow runs on main'),development.runs]]){
    const d=el('details','operator-details');d.open=true;d.append(el('summary','',name+' · '+label(resource.status)+' · '+(resource.status==='ok'?resource.rows.length:'—')));
    for(const row of resource.rows){const l=el('div','operator-entry');l.append(link(row.number?'#'+row.number+' · '+row.title:row.name,row.url),el('span','',row.number?(row.draft?t('Entwurf','Draft'):t('Offen','Open')):row.conclusion||row.status));if(row.updatedAt)l.append(el('small','',row.updatedAt));d.append(l);}c.append(d);
   }
  }
 }
 if(['security','connections','development'].includes(active)){
  const c=card(t('Website-Erreichbarkeit','Website reachability'));
  note(c,t('Momentaufnahme aus diesem Browser, keine Dauerüberwachung und keine Prüfung angemeldeter Funktionen. Kein Zugriff auf Nutzerdaten.','Snapshot from this browser, not continuous monitoring or an authenticated functionality test. No access to user data.'));
  const load=button(busy==='website'?t('Prüft …','Checking …'):t('Öffentliche Seiten prüfen','Check public pages'),onWebsite);load.disabled=!!busy||!available;c.append(load);
  if(website){note(c,t('Abruf: ','Checked: ')+website.checkedAt);for(const row of website.rows){const l=el('div','operator-entry');l.append(link(row.name,site+row.path),el('span','',label(row.status)+(row.http===null?'':' · HTTP '+row.http)));c.append(l);}}
 }
}
