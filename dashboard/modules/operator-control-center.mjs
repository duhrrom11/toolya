import {publicUrl} from '../../supabase/functions/wishlist-discovery/model.mjs';
import {createCloudRepository} from '../../shared/toolya/cloud-repository.mjs';
import {summarizeEvolution,groupSocialRows,isoDay} from './operator-social-analytics.mjs';
import {validateRegisters,renderRegisterView,searchRegisters,approvalEntries,datedEntries} from './operator-registers.mjs';
import {renderInsights,validatePlannerFeed,renderPlanner} from './operator-insights.mjs';
import {renderReporting,canonicalWishlistUrl,addListFavourite} from './operator-reporting.mjs';
import {fetchPublicDevelopment,checkPublicPages,renderLiveOperations} from './operator-live-operations.mjs';
import {validateProviderFeed,renderProviderFeed} from './operator-provider-feed.mjs';
import {currentKofiMonth,renderKofi,validateKofiReport} from './operator-kofi.mjs';
import {validateMonitoringFeed,renderMonitoring} from './operator-monitoring.mjs';
import {buildPlainReport} from './operator-plain-report.mjs';
import {validateGrowthFeed,renderGrowthRadar} from './operator-growth-radar.mjs';
// No credentials, persistent browser storage or automatic paid provider calls.
export const sections=[
 ['overview','Übersicht','Overview','Cockpit'],['statistics','Statistiken','Statistics','Cockpit'],['social','Social Media','Social media','Marketing'],['connections','Verbindungen','Connections','Technik'],
 ['amazon','Amazon','Amazon','Business'],['growth','Growth Radar','Growth Radar','Marketing'],['seo','Bei Google gefunden werden','Search visibility','Marketing'],['users','Benutzer','Users','Produkt'],
 ['tools','Tool-Verwaltung','Tools','Produkt'],['finance','Finanzen','Finances','Business'],['automation','KI & Automation','AI & automation','Intelligenz'],
 ['newsletter','Newsletter','Newsletter','Marketing'],['development','Entwicklung','Development','Technik'],['ideas','Ideen','Ideas','Kreativbereich'],
 ['knowledge','Projektgedächtnis','Knowledge','Intelligenz'],['creative','Creative Studio','Creative studio','Kreativbereich'],
 ['magazine','Magazin & Content','Magazine & content','Marketing'],['security','Sicherheit','Security','Technik'],
 ['support','Feedback & Support','Feedback & support','Produkt'],['competition','Wettbewerb','Competition','Marketing'],
 ['languages','Sprachen','Languages','Produkt'],['experiments','Experimente','Experiments','Produkt'],
 ['impact','Erfolgsmessung','Results','Business'],['goals','Ziele','Goals','Cockpit'],['approvals','Freigaben','Approvals','Cockpit'],
 ['calendar','Kalender','Calendar','Cockpit'],['assistant','KI-Assistent','AI assistant','Intelligenz'],['activity','Aktivitätsverlauf','Activity','Cockpit']
];
const services={
 social:[['Metricool','https://app.metricool.com/'],['Facebook','https://business.facebook.com/'],['Instagram','https://business.facebook.com/'],['TikTok','https://www.tiktok.com/analytics'],['YouTube','https://studio.youtube.com/'],['Pinterest','https://analytics.pinterest.com/'],['Threads','https://www.threads.com/'],['Bluesky','https://bsky.app/']],
 connections:[['Supabase','https://supabase.com/dashboard'],['GitHub','https://github.com/duhrrom11/toolya'],['Metricool','https://app.metricool.com/'],['Healthchecks','https://healthchecks.io/'],['Brevo','https://app.brevo.com/'],['Amplitude','https://app.amplitude.com/'],['Ahrefs','https://app.ahrefs.com/'],['OpenSEO','https://openseo.com/']],
 amazon:[['Listenfinder – vollständige Verwaltung','/admin-stats-dashboard/wishlist-finder.html'],['Amazon PartnerNet','https://partnernet.amazon.de/'],['Wunschlisten','/tools/wishes/']],
 seo:[['Search Console','https://search.google.com/search-console/'],['Bing Webmaster','https://www.bing.com/webmasters/'],['Ahrefs','https://app.ahrefs.com/']],
 users:[['Supabase','https://supabase.com/dashboard'],['Analytics','https://analytics.google.com/']],
 tools:[['Toolya','/#toolDiscovery'],['Analytics','https://analytics.google.com/']],
 finance:[['Amazon PartnerNet','https://partnernet.amazon.de/']],
 automation:[['GitHub Actions','https://github.com/duhrrom11/toolya/actions'],['ChatGPT','https://chatgpt.com/']],
 newsletter:[['Brevo','https://app.brevo.com/']],
 development:[['Repository','https://github.com/duhrrom11/toolya'],['Pull Requests','https://github.com/duhrrom11/toolya/pulls'],['CI','https://github.com/duhrrom11/toolya/actions'],['Issues','https://github.com/duhrrom11/toolya/issues']],
 knowledge:[['GitHub','https://github.com/'],['Drive','https://drive.google.com/']],
 creative:[['Drive','https://drive.google.com/'],['Metricool','https://app.metricool.com/']],
 magazine:[['Toolya','/'],['GitHub','https://github.com/duhrrom11/toolya']],
 security:[['Supabase','https://supabase.com/dashboard'],['Healthchecks','https://healthchecks.io/'],['GitHub Security','https://github.com/duhrrom11/toolya/security']],
 competition:[['Search Console','https://search.google.com/search-console/'],['Ahrefs','https://app.ahrefs.com/']],
 languages:[['GitHub','https://github.com/duhrrom11/toolya/tree/main/docs/i18n']],
 experiments:[['Amplitude','https://app.amplitude.com/'],['Analytics','https://analytics.google.com/']],
 impact:[['Analytics','https://analytics.google.com/'],['Metricool','https://app.metricool.com/']],
 calendar:[['Kalender / Calendar','#calendar-heading'],['Metricool','https://app.metricool.com/']],
 assistant:[['ChatGPT','https://chatgpt.com/']]
};
const groupEn={Cockpit:'Your overview',Marketing:'Reach more people',Technik:'Is everything working?',Business:'Money & sales',Produkt:'Website & tools',Intelligenz:'Assistant & knowledge',Kreativbereich:'Create content'};
const groupDe={Cockpit:'Dein Überblick',Marketing:'Bekannt werden',Technik:'Funktioniert alles?',Business:'Geld & Verkäufe',Produkt:'Website & Werkzeuge',Intelligenz:'Assistent & Wissen',Kreativbereich:'Inhalte erstellen'};
const matchMetrics={
 overview:()=>true,statistics:()=>true,development:m=>/github|commit|pull request|issues/i.test(m.label),seo:m=>/gsc|bing/i.test(m.label),
 users:m=>/nutzer|sitzungen|user/i.test(m.label),tools:m=>/tool-start|tool-open|seite:|ereignis:/i.test(m.label),
 impact:m=>/nutzer|sitzungen|seitenaufrufe|ereignis|gsc|bing/i.test(m.label),
 amazon:m=>/amazon|wunsch|produkte/i.test(m.label)
};
export function parseCsv(text){
 const rows=[];let row=[],cell='',quoted=false;
 const s=String(text).replace(/^\uFEFF/,'');const first=s.split(/\r?\n/,1)[0];const sep=first.includes(';')&&!first.includes(',')?';':',';
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(c==='"'){if(quoted&&s[i+1]==='"'){cell+='"';i++;}else if(quoted||cell==='')quoted=!quoted;else cell+=c;}
  else if(!quoted&&c===sep){row.push(cell);cell='';}
  else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell='';}
  else cell+=c;
 }
 if(quoted)throw Error('CSV quotation');
 row.push(cell);if(row.some(Boolean))rows.push(row);
 const headers=rows.shift()||[];
 if(!headers.length||headers.length>200||rows.length>20000||new Set(headers).size!==headers.length||rows.some(r=>r.length!==headers.length))throw Error('CSV format');
 return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]])));
}
export function normalizeImport(value){
 if(!Array.isArray(value)||value.length>20000)throw Error('Expected array');
 return value.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length>200)throw Error('Invalid row');
  return Object.fromEntries(Object.entries(row).map(([k,v])=>[k.slice(0,200),v==null?'':typeof v==='object'?JSON.stringify(v).slice(0,4000):String(v).slice(0,4000)]));
 });
}
export function compactResults(rows,query='',size=25,page=0){
 const q=String(query).toLowerCase().trim();
 const filtered=rows.filter(r=>!q||[r.name,r.country,r.type,r.status,r.list_key].some(v=>String(v||'').toLowerCase().includes(q)));
 const limit=[10,25,50].includes(Number(size))?Number(size):25;
 const pages=Math.max(1,Math.ceil(filtered.length/limit));const index=Math.max(0,Math.min(pages-1,Math.floor(Number(page)||0)));
 return {rows:filtered.slice(index*limit,(index+1)*limit),count:filtered.length,pages,page:index};
}
export function csvExport(rows){
 const fields=[...new Set(rows.flatMap(r=>Object.keys(r)))];
 const quote=v=>{let s=String(v??'');if(/^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@＝＋－＠])/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return [fields.map(quote).join(','),...rows.map(r=>fields.map(f=>quote(r[f])).join(','))].join('\r\n');
}
export function validateWorkspace(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!Array.isArray(value.records)||value.records.length>1000||!value.social||typeof value.social!=='object'||Array.isArray(value.social))throw Error('Invalid workspace');
 if(value.records.some(r=>!r||!sections.some(s=>s[0]===r.section)||typeof r.text!=='string'||r.text.length>500||!['note','task','goal','draft','approval'].includes(r.type)||typeof r.done!=='boolean'))throw Error('Invalid entries');
 const social={};for(const key of ['Facebook','Instagram','TikTok','YouTube','Pinterest','Threads','Bluesky','Other'])if(Object.hasOwn(value.social,key))social[key]=normalizeImport(value.social[key]);
 return {records:value.records.map(({section,text,type,done})=>({section,text,type,done})),social,...(Object.hasOwn(value,'registers')?{registers:validateRegisters(value.registers)}:{})};
}
export function validateAutomationFeed(value){
 const channels=['Facebook','Instagram','TikTok','YouTube','Pinterest','Threads','Bluesky'];
 if(!value||value.format!=='toolya-automation-feed-v1'||typeof value.generatedAt!=='string'||value.generatedAt.length>40||!Number.isFinite(Date.parse(value.generatedAt))||!value.period||!value.channels||typeof value.channels!=='object'||Array.isArray(value.channels))throw Error('Invalid automation feed');
 const from=isoDay(value.period.from),to=isoDay(value.period.to);
 if(!from||!to||from>to||(Date.parse(to)-Date.parse(from))/86400000>30)throw Error('Invalid feed period');
 if(Object.keys(value.channels).length!==channels.length||channels.some(k=>!Object.hasOwn(value.channels,k)||!Array.isArray(value.channels[k])||value.channels[k].length>2000))throw Error('Invalid feed channels');
 const clean=Object.fromEntries(channels.map(k=>[k,normalizeImport(value.channels[k])]));
 const briefing=value.briefing??[];
 if(!Array.isArray(briefing)||briefing.length>15||briefing.some(x=>typeof x!=='string'||x.length>500))throw Error('Invalid briefing');
 return {format:value.format,generatedAt:value.generatedAt,period:{from,to},channels:clean,briefing:[...briefing]};
}
export function mountControlCenter(doc,root,owner,lang,win){
 const en=lang==='en',t=(de,english)=>en?english:de;
 let refreshedAt=null,refreshing=false,amazonView=null,renderedAmazonView=null;
 let disposed=false,active='overview',stats=null,statsError='',statsBusy=false,days=30,records=[],social={},activity=[],finder={offset:0,rows:[],status:'new',query:'',size:25,page:0,error:'',busy:false,loaded:false,quota:null,configured:false};
 let cloudRepo=null,cloudRevision=null,cloudLoaded=false,cloudBusy=false,cloudStatus='',dirty=false;
 const socialView={channel:'Facebook',range:30,metric:'',query:'',group:'all',page:0,source:'auto'};
 let feed=null,feedStatus='',planning=null,planningStatus='';
 let provider=null,providerStatus='',monitoring=null,monitoringStatus='',growth=null,growthStatus='';
 const kofi={month:currentKofiMonth(),report:null,busy:false,error:false};
 let development=null,website=null,liveBusy='',liveError='',lastLive={development:0,website:0};
 let detailParent=null,renderedSection=null;let registers={};const registerView={editing:null,query:'',page:0};
 const abort=new AbortController();
 root.canRemount=()=>!dirty&&!cloudBusy;
 root.dispose=()=>{disposed=true;abort.abort();cloudRepo=null;cloudLoaded=false;stats=null;records=[];social={};registers={};feed=null;planning=null;provider=null;monitoring=null;growth=null;development=null;website=null;activity=[];finder.rows=[];};
 const alive=()=>!disposed&&root.isConnected!==false;
 const el=(tag,cls='',str='')=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(str!==''&&str!=null)n.textContent=String(str);return n;};
 const button=(label,fn)=>{const b=el('button','operator-link',label);b.type='button';b.addEventListener('click',fn);return b;};
 const link=(label,href)=>{const a=el('a','operator-link',label);a.href=href;if(href.startsWith('https://')){a.rel='noopener noreferrer';a.target='_blank';}return a;};
 const label=(id)=>{const s=sections.find(x=>x[0]===id);return s?s[en?2:1]:id;};
 const markDirty=()=>{dirty=true;};
 const log=(msg)=>{activity.unshift({time:new Date().toISOString(),message:msg});activity=activity.slice(0,200);};
 const hero=el('div','operator-hero');const title=el('h2','operator-heading','Toolya Control Center');title.id='operator-dashboard-heading';
 hero.append(el('p','operator-eyebrow','TOOLYA · CONTROL CENTER'),title,el('p','operator-intro',t('Deine wichtigsten Informationen, verständlich zusammengefasst. Wähle einen Bereich.','Your most important information, clearly summarized. Choose a section.')));
 const quick=el('div','operator-links operator-quick');const refreshAllButton=button(t('Alles aktualisieren','Refresh all'),()=>void refreshAll());const refreshStatus=el('p','operator-refresh-status');refreshStatus.setAttribute('role','status');quick.append(refreshAllButton,refreshStatus);hero.append(quick);
 const layout=el('div','operator-layout'),nav=el('nav','operator-nav'),panel=el('section','operator-panel');
 nav.setAttribute('aria-label',t('Admin-Navigation','Admin navigation'));panel.setAttribute('aria-live','polite');
 const search=el('input','operator-input');search.type='search';search.placeholder=t('Bereich suchen …','Find a section …');search.setAttribute('aria-label',search.placeholder);
 nav.append(search);const groups=el('div','operator-groups');nav.append(groups);
 function renderNav(){
  groups.replaceChildren();const q=search.value.toLowerCase();
  const categories=[
   [t('Übersicht','Overview'),['overview']],
   [t('Statistiken','Statistics'),['statistics','impact','users','tools','seo','social']],
   ['Amazon',['amazon']],
   ['Marketing',['growth','newsletter','magazine','competition','creative']],
   [t('Finanzen','Finances'),['finance']],
   [t('Verwaltung','Management'),['connections','security','support','development','languages']],
   [t('Weitere Funktionen','More functions'),['automation','ideas','knowledge','experiments','goals','approvals','calendar','assistant','activity']]
  ];
  for(const [name,ids] of categories){
   const list=sections.filter(s=>ids.includes(s[0])&&s.slice(1,3).join(' ').toLowerCase().includes(q));
   if(!list.length)continue;
   if(ids.length===1){const id=ids[0];const btn=button(label(id),()=>open(id));if(active===id)btn.setAttribute('aria-current','page');groups.append(btn);continue;}
   const box=el('details','operator-nav-group');box.open=!!q||list.some(s=>s[0]===active);
   box.append(el('summary','',name));
   for(const s of list){const btn=button(label(s[0]),()=>open(s[0]));if(active===s[0])btn.setAttribute('aria-current','page');box.append(btn);}
   groups.append(box);
  }
  if(q){
   const hits=searchRegisters(registers,q).slice(0,10);
   const notes=records.filter(r=>r.text.toLowerCase().includes(q)).slice(0,10);
   if(hits.length||notes.length){const match=el('details','operator-nav-group');match.open=true;match.append(el('summary','',t('Private Einträge','Private entries')));
    for(const {section,row} of hits)match.append(button(label(section)+' · '+row.title,()=>open(section,row.id)));
    for(const r of notes)match.append(button(label(r.section)+' · '+r.text.slice(0,70),()=>open(r.section)));groups.append(match);}
  }
 }
 search.addEventListener('input',renderNav);
 layout.append(nav,panel);root.append(hero,layout);
 const personal=el('nav','operator-workspace');personal.append(el('strong','operator-workspace-title',t('Persönlicher Bereich','Personal workspace')),link(t('Kalender','Calendar'),'#calendar-heading'),link(t('Favoriten','Favourites'),'#fav-heading'));root.append(personal);
 function open(id,editing=null){
  active=id;amazonView=null;renderedAmazonView=null;registerView.editing=editing;registerView.query='';registerView.page=0;renderNav();
  if(['finance','connections'].includes(id)&&!kofi.report&&!kofi.busy&&win?.toolyaAccountClient)void loadKofi();
  else render();
  panel.querySelector('h3')?.focus();
 }
 function card(title){const c=el('section','operator-card');c.append(el('h4','operator-card-title',title));(detailParent||panel).append(c);return c;}
 function note(parent,msg){parent.append(el('p','operator-note',msg));}
 function save(name,body,type='application/json'){
  if(!alive())return;
  const url=win.URL.createObjectURL(new Blob([body],{type}));const a=el('a');a.href=url;a.download=name;doc.body.append(a);a.click();a.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);
 }
 function filePicker(parent,handler){
  const inp=el('input','operator-input');inp.type='file';inp.accept='.json,.csv,application/json,text/csv';inp.disabled=cloudBusy;inp.setAttribute('aria-label',t('Datei importieren','Import file'));parent.append(inp);
  inp.addEventListener('change',async()=>{try{const file=inp.files?.[0];if(!file)return;if(file.size>5*1024*1024)throw Error('size');const raw=await file.text();if(!alive()||!parent.isConnected||cloudBusy)return;handler(raw,file.name);}catch{if(alive()){log(t('Import fehlgeschlagen','Import failed'));note(parent,t('Import fehlgeschlagen: ungültige Datei oder über 5 MB.','Import failed: invalid file or over 5 MB.'));}}});
 }
 async function verifyOwner(){
  if(!alive())throw Error('Closed');
  const db=win?.toolyaAccountClient;if(!db?.auth)throw Error('Unavailable');
  const {data,error}=await (win.toolyaAuth?.forClient(db)||db.auth).getUser();
  const u=data?.user;
  if(error||!alive()||u?.id!==owner||u.is_anonymous||!u.email_confirmed_at||u.email?.toLowerCase()!=='info@toolya.app'||u.app_metadata?.toolya_stats_admin!==true)throw Error('Account');
  return db;
 }
 async function readAutomationFeed(db){
  try{
   const r=await createCloudRepository(db,'operator-automation-feed').read();
   await verifyOwner();
   if(!alive())return;
   feed=r.exists?validateAutomationFeed(r.data):null;
   feedStatus=feed?t('Automatischer Snapshot geladen.','Automatic snapshot loaded.'):t('Noch kein automatischer Snapshot gespeichert.','No automatic snapshot stored yet.');
  }catch{feed=null;feedStatus=t('Automatischer Snapshot konnte nicht geladen werden.','Automatic snapshot could not be loaded.');}
 }
 async function readPlanningFeed(db){
  try{
   const r=await createCloudRepository(db,'operator-planning-feed').read();
   await verifyOwner();if(!alive())return;
   planning=r.exists?validatePlannerFeed(r.data):null;
   planningStatus=planning?'':t('Noch kein gespeicherter Metricool-Kalender.','No saved Metricool calendar yet.');
  }catch{planning=null;planningStatus=t('Kalender-Snapshot konnte nicht geladen werden.','Calendar snapshot could not be loaded.');}
 }
 async function readMonitoring(db){
  try{const r=await createCloudRepository(db,'operator-monitoring-feed').read();await verifyOwner();if(!alive())return;monitoring=r.exists?validateMonitoringFeed(r.data):null;monitoringStatus=monitoring?'':t('Noch kein gespeicherter Betriebsbericht.','No saved operations report yet.');}
  catch{monitoring=null;monitoringStatus=t('Betriebsbericht nicht bestätigt.','Operations report unconfirmed.');}
 }
 async function readProvider(db){
  try{const r=await createCloudRepository(db,'operator-provider-feed').read();await verifyOwner();if(!alive())return;provider=r.exists?validateProviderFeed(r.data):null;providerStatus=provider?'':t('Noch kein gespeicherter Anbieterbericht.','No saved provider report yet.');}
  catch{provider=null;providerStatus=t('Anbieterbericht nicht bestätigt.','Provider report unconfirmed.');}
 }
 async function readGrowth(db){
  try{const r=await createCloudRepository(db,'operator-growth-feed').read();await verifyOwner();if(!alive())return;growth=r.exists?validateGrowthFeed(r.data):null;growthStatus=growth?'':t('Noch kein gespeicherter Growth-Bericht.','No saved growth report yet.');}
  catch{growth=null;growthStatus=t('Growth-Bericht nicht bestätigt.','Growth report unconfirmed.');}
 }
 async function refreshReports(){
  if(cloudBusy||!alive())return;cloudBusy=true;render();
  try{const db=await verifyOwner();await Promise.all([readAutomationFeed(db),readPlanningFeed(db),readMonitoring(db),readProvider(db),readGrowth(db)]);await verifyOwner();}
  catch{feed=null;planning=null;monitoring=null;provider=null;growth=null;feedStatus=planningStatus=monitoringStatus=providerStatus=growthStatus=t('Berichte konnten nicht bestätigt werden.','Reports could not be confirmed.');}
  finally{cloudBusy=false;if(alive())render();}
 }
 const refreshMonitoring=refreshReports,refreshProvider=refreshReports;
 async function refreshPlanning(){
  if(cloudBusy)return;cloudBusy=true;render();
  try{const db=await verifyOwner();await readPlanningFeed(db);}catch{planning=null;planningStatus=t('Kalender-Snapshot nicht verfügbar.','Calendar snapshot unavailable.');}
  finally{cloudBusy=false;if(alive())render();}
 }
 async function refreshFeed(){
  if(cloudBusy)return;cloudBusy=true;render();
  try{const db=await verifyOwner();await readAutomationFeed(db);}catch{feed=null;feedStatus=t('Automatischer Snapshot nicht verfügbar.','Automatic snapshot unavailable.');}
  finally{cloudBusy=false;if(alive())render();}
 }
 async function cloudLoad(){
  if(cloudBusy)return;
  if(dirty&&!win.confirm(t('Ungespeicherte Eingaben durch Cloud-Stand ersetzen?','Replace unsaved changes with the cloud version?')))return;
  cloudBusy=true;cloudStatus='';cloudLoaded=false;render();
  try{
   const db=await verifyOwner();const repository=createCloudRepository(db,'operator-control-center');
   const r=await repository.read();await verifyOwner();
   const v=validateWorkspace(r.exists?r.data:{records:[],social:{}});
   await Promise.all([readAutomationFeed(db),readPlanningFeed(db),readMonitoring(db),readProvider(db),readGrowth(db)]);await verifyOwner();
   if(!alive())return;
   records=v.records;social=v.social;registers=v.registers||{};cloudRepo=repository;cloudRevision=r.revision;cloudLoaded=true;dirty=false;
   cloudStatus=t('Cloud-Stand geladen.','Cloud version loaded.');log(cloudStatus);
  }catch{cloudRepo=null;cloudLoaded=false;feed=null;planning=null;monitoring=null;provider=null;growth=null;cloudStatus=t('Cloud-Stand nicht geladen. Keine Speicherung freigegeben.','Cloud version could not be loaded. Saving disabled.');}
  finally{cloudBusy=false;if(alive()){renderNav();render();}}
 }
 async function cloudSave(){
  if(cloudBusy||!cloudLoaded||!cloudRepo||!dirty)return;
  cloudBusy=true;cloudStatus='';render();
  try{
   await verifyOwner();const snapshot=validateWorkspace({records,social,registers});
   const r=await cloudRepo.save(snapshot,cloudRevision);await verifyOwner();
   if(!alive())return;
   cloudRevision=r.revision;dirty=false;cloudStatus=t('Cloud-Speicherung bestätigt.','Cloud save confirmed.');log(cloudStatus);
  }catch{cloudLoaded=false;cloudRepo=null;cloudStatus=t('Speicherung nicht bestätigt. Bitte erst Cloud-Stand erneut laden.','Save not confirmed. Reload the cloud version before trying again.');}
  finally{cloudBusy=false;if(alive())render();}
 }
 function cloudControls(c){
  note(c,t('Privater Cloud-Speicher im vorhandenen Toolya-Konto. Keine zusätzlichen Dienste; Laden und Speichern bewusst auslösen.','Private cloud storage in the existing Toolya account. No additional services; load and save explicitly.'));
  const load=button(t('Cloud-Stand laden','Load cloud version'),cloudLoad),saveButton=button(t('In Cloud speichern','Save to cloud'),cloudSave);
  load.disabled=cloudBusy;saveButton.disabled=cloudBusy||!cloudLoaded||!dirty;c.append(load,saveButton);
  if(cloudStatus)note(c,cloudStatus);
  if(dirty)note(c,t('Ungespeicherte Änderungen','Unsaved changes'));
 }
 async function request(name,body,month){
  if(!alive()||!['admin-stats','wishlist-discovery','kofi-webhook'].includes(name))throw Error('Unavailable');
  const db=win?.toolyaAccountClient;
  if(!db?.auth||!db.supabaseUrl||!db.supabaseKey)throw Error('Unavailable');
  const {data,error}=await (win.toolyaAuth?.forClient(db)||db.auth).getSession();
  if(error||data?.session?.user?.id!==owner||!data.session.access_token||!alive())throw Error('Session');
  const url=new URL('/functions/v1/'+name,db.supabaseUrl);
  if(name==='admin-stats')url.searchParams.set('days',String(days));
  if(name==='kofi-webhook')url.searchParams.set('month',month);
  const headers={Authorization:'Bearer '+data.session.access_token,apikey:db.supabaseKey};
  if(body)headers['Content-Type']='application/json';
  const response=await win.fetch(url,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal:abort.signal,cache:'no-store',redirect:'error'});
  if(!response.ok||!alive())throw Error('HTTP '+response.status);
  const result=await response.json();if(!alive())throw Error('Closed');return result;
 }
 async function loadKofi(month=kofi.month){
  if(!alive()||(month===kofi.month&&kofi.busy))return;
  const focus=doc.activeElement?.id;
  const pending={};kofi.pending=pending;
  kofi.month=month;kofi.report=null;kofi.error=false;kofi.busy=true;render();
  if(focus==='operator-kofi-month'||focus==='operator-kofi-refresh')doc.getElementById(focus)?.focus();
  try{
   const result=validateKofiReport(await request('kofi-webhook',null,month),month);
   if(kofi.pending===pending&&alive())kofi.report=result;
  }catch{if(kofi.pending===pending)kofi.error=true;}
  finally{
   if(alive()&&kofi.pending===pending){
    kofi.busy=false;
    if(['finance','connections','overview'].includes(active)){
     const focused=doc.activeElement;
     const focusedId=focused?.id;
     const heading=focused?.classList.contains('operator-heading-small');
     render();
     if(heading)panel.querySelector('h3')?.focus();
     else if(focusedId?.startsWith('operator-kofi-'))doc.getElementById(focusedId)?.focus();
    }
   }
  }
 }
 async function refreshAll(initial=false){
  if(refreshing||!alive()||!win?.toolyaAccountClient)return;
  refreshing=true;refreshAllButton.disabled=true;refreshStatus.textContent=t('Daten werden aktualisiert …','Updating data …');
  try{await verifyOwner();await Promise.allSettled([initial?cloudLoad():refreshReports(),loadStats(),loadFinder(0),loadKofi(),(async()=>{await loadLive('website');await loadLive('development')})()]);if(!alive())return;await verifyOwner();refreshedAt=new Date();}
  catch{refreshedAt=null;}
  finally{refreshing=false;if(alive()){refreshAllButton.disabled=false;refreshStatus.textContent=refreshedAt?t('Letzter Aktualisierungsversuch: ','Last refresh attempt: ')+refreshedAt.toLocaleString(lang):t('Daten konnten nicht bestätigt werden.','Data could not be confirmed.');render();}}
 }
 async function loadStats(){
  if(statsBusy)return;statsBusy=true;statsError='';stats=null;render();
  try{const r=await request('admin-stats');if(!Array.isArray(r.metrics)||!Array.isArray(r.sources))throw Error('Format');stats=r;log(t('Admin-Statistiken geladen','Admin statistics loaded'));}
  catch{statsError=t('Abruf fehlgeschlagen oder keine Berechtigung.','Request failed or permission missing.');}
  finally{statsBusy=false;if(alive())render();}
 }
 async function loadLive(kind){
  if(liveBusy||!alive()||typeof win?.fetch!=='function'||!['development','website'].includes(kind))return;
  if(Date.now()-lastLive[kind]<60000){liveError=t('Bitte frühestens nach einer Minute erneut abrufen.','Wait at least one minute before refreshing.');render();return;}
  liveBusy=kind;liveError='';render();
  try{
   await verifyOwner();if(!alive())return;
   lastLive[kind]=Date.now();
   const fetcher=(url,options)=>win.fetch(url,options);
   const result=await (kind==='development'?fetchPublicDevelopment:checkPublicPages)(fetcher,abort.signal);
   await verifyOwner();if(!alive())return;
   if(kind==='development')development=result;else website=result;
   log(t('Öffentliche Live-Daten abgefragt','Public live data requested'));
  }catch{if(alive())liveError=t('Live-Abruf nicht bestätigt.','Live request unconfirmed.');}
  finally{liveBusy='';if(alive())render();}
 }
 function statsCard(){
  const c=card(t('Live-Statistiken','Live statistics'));
  const select=el('select','operator-input');select.setAttribute('aria-label',t('Zeitraum','Period'));
  for(const d of [7,30,90]){const o=el('option','',d+t(' Tage',' days'));o.value=String(d);select.append(o);}for(const option of select.options)option.selected=option.value===String(days);
  select.addEventListener('change',()=>{days=Number(select.value);void loadStats();});
  select.disabled=statsBusy;c.append(select);
  if(statsError)note(c,statsError);
  if(!stats){note(c,t('Zahlen werden automatisch geladen. Fehlende Werte sind keine Nullwerte.','Figures load automatically. Missing values are not zero.'));return;}
  note(c,t('Stand: ','As of: ')+String(stats.generatedAt||''));
  const filter=matchMetrics[active]||(()=>false);
  const rows=stats.metrics.filter(m=>typeof m.label==='string'&&typeof m.value==='number'&&Number.isFinite(m.value)&&m.label!=='Tool-Ranking-Diagnose'&&filter(m));
  const metrics=el('div','operator-grid');for(const m of rows){const a=el('div','operator-metric');a.append(el('span','',m.label),el('strong','',m.value.toLocaleString(lang)),el('small','',m.detail));metrics.append(a);}c.append(metrics);
  if(!rows.length&&active!=='connections')note(c,t('Keine bestätigten Werte in diesem Bereich.','No confirmed values in this section.'));
  const d=el('details','operator-details');d.append(el('summary','',t('Quellenstatus','Source status')));
  for(const s of stats.sources)d.append(el('p','',s.label+' · '+s.status+' · '+s.detail));if(active==='connections')d.open=true;c.append(d);
  c.append(button('CSV',()=>save('toolya-stats.csv',csvExport(rows),'text/csv')));
 }
 async function loadFinder(offset=finder.offset){
  if(finder.busy)return;finder.busy=true;finder.error='';render();
  try{
   const r=await request('wishlist-discovery',{action:'list',status:finder.status,offset});
   if(!Array.isArray(r.rows))throw Error('Format');
   finder.rows=r.rows;finder.offset=offset;finder.page=0;finder.loaded=true;finder.quota=r.quota;finder.configured=r.configured===true;finder.health=r.health;
  }catch{finder.error=t('Listenfinder konnte nicht geladen werden.','Finder could not be loaded.');}
  finally{finder.busy=false;if(alive())render();}
 }
 function amazon(){
  const c=card(t('Listenfinder & Resultate','Finder & results'));
  note(c,t('Bestehender Finder mit serverseitiger Berechtigung und Tavily-Freikontingent. Kein automatischer Suchlauf.','Existing server-authorized finder with Tavily free quota. No automatic search.'));
  const filter=el('select','operator-input');filter.setAttribute('aria-label',t('Status','Status'));
  for(const v of ['new','published','duplicate','dismissed','all']){const o=el('option','',v);o.value=v;filter.append(o);}for(const option of filter.options)option.selected=option.value===finder.status;filter.disabled=finder.busy;
  filter.addEventListener('change',()=>{finder.status=filter.value;finder.rows=[];finder.loaded=false;finder.offset=0;finder.page=0;loadFinder(0);});
  const reload=button(t('Resultate laden','Load results'),()=>loadFinder(0));reload.disabled=finder.busy;c.append(filter,reload);
  if(finder.loaded)note(c,t('Restkontingent: ','Remaining quota: ')+(finder.quota?.remaining??'—'));
  if(finder.health)note(c,t('Linkprüfung: ','Link health: ')+['total','http_reachable','review','unknown','not_checked'].map(k=>k+': '+(finder.health[k]??'—')).join(' · '));
  c.append(link(t('Wunschlisten suchen und prüfen','Search and review wishlists'),'/admin-stats-dashboard/wishlist-finder.html'));
  if(finder.message)note(c,finder.message);if(finder.error)note(c,finder.error);if(finder.busy)note(c,t('Wird geladen …','Loading …'));
  if(!finder.loaded)return;
  const q=el('input','operator-input');q.type='search';q.value=finder.query;q.placeholder=t('Geladene Resultate filtern','Filter loaded results');q.setAttribute('aria-label',q.placeholder);
  const size=el('select','operator-input');size.setAttribute('aria-label',t('Einträge pro Seite','Rows per page'));for(const n of [10,25,50]){const o=el('option','',n);o.value=String(n);size.append(o);}for(const option of size.options)option.selected=option.value===String(finder.size);
  const output=el('div','operator-results');c.append(q,size,output);
  const draw=()=>{
   output.replaceChildren();const r=compactResults(finder.rows,finder.query,finder.size,finder.page);finder.page=r.page;
   note(output,t('Geladener Datenblock ab ','Loaded batch starting at ')+(finder.offset+1)+' · '+r.count+' · '+(r.page+1)+' / '+r.pages);
   const grouped=new Map();for(const row of r.rows){const key=String(row.country||row.type||t('Unbekannt','Unknown'));if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(row);}
   for(const [key,items] of grouped){
    const group=el('details','operator-details');group.append(el('summary','',key+' · '+items.length));
    for(const row of items){const item=el('details','operator-details');const summary=el('summary','');
     const avatar=el('span','operator-finder-avatar'),image=el('img'),placeholder=el('span','',Array.from(String(row.name||'W'))[0]?.toLocaleUpperCase());
     const review=row.finder_review||{},details=row.finder_details||{};
     const images=[...new Set([review.image,...(review.extraImages||[]).map(x=>x.url),...(details.imageOptions||[]).map(x=>x.url),row.logo_url])]
      .filter(url=>publicUrl(url)&&!(review.rejectedImages||[]).includes(url));
     image.alt='';image.loading='lazy';image.referrerPolicy='no-referrer';
     const nextImage=()=>{const url=images.shift();image.hidden=!url;placeholder.hidden=!!url;if(url)image.src=url;};
     image.onerror=nextImage;nextImage();avatar.append(image,placeholder);
     summary.append(avatar,el('span','',String(row.name||'—')+' · '+String(row.status||'')));item.append(summary);
     note(item,[row.country,row.type,row.found_at].filter(Boolean).join(' · '));
     for(const [name,value] of [['Amazon',row.wishlist_url],[t('Quelle','Source'),row.source_url]]){try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)item.append(link(name,u.href));}catch{}}
     const favoriteUrl=canonicalWishlistUrl(row.wishlist_url);
     if(favoriteUrl){const saved=(registers.amazon||[]).some(r=>r.kind==='list'&&canonicalWishlistUrl(r.url)===favoriteUrl);const fav=button(saved?t('Bereits gespeichert','Already saved'):t('Als privaten Favoriten merken','Save private favourite'),()=>{if(cloudBusy||!cloudLoaded)return;try{const id=globalThis.crypto?.randomUUID?.()||'entry-'+Date.now()+'-'+Math.random().toString(36).slice(2);const result=addListFavourite(registers,row,id);if(result.added){registers=result.registers;markDirty();log(t('Listenfavorit vorgemerkt','List favourite added'));renderNav();render();}}catch{note(item,t('Favorit konnte nicht angelegt werden.','Favourite could not be added.'));}});fav.disabled=saved||cloudBusy||!cloudLoaded;item.append(fav);}
     group.append(item);
    }output.append(group);
   }
   const prev=button(t('Vorherige Seite','Previous page'),()=>{finder.page--;draw();}),next=button(t('Nächste Seite','Next page'),()=>{finder.page++;draw();});prev.disabled=r.page===0;next.disabled=r.page>=r.pages-1;output.append(prev,next);
  };
  q.addEventListener('input',()=>{finder.query=q.value;finder.page=0;draw();});size.addEventListener('change',()=>{finder.size=Number(size.value);finder.page=0;draw();});draw();
  const back=button(t('Vorheriger Datenblock','Previous batch'),()=>loadFinder(Math.max(0,finder.offset-200))),more=button(t('Nächster Datenblock','Next batch'),()=>loadFinder(finder.offset+200));back.disabled=finder.busy||finder.offset===0;more.disabled=finder.busy||finder.rows.length<200;c.append(back,more);
  c.append(button(t('Diesen Block exportieren','Export this batch'),()=>save('wishlist-results.csv',csvExport(finder.rows.map(row=>Object.fromEntries(['name','type','wishlist_url','source_url','country','found_at','status'].map(k=>[k,row[k]])))),'text/csv')));
 }
 function socialCard(){
  const c=card(t('Social-Media-Statistiken','Social media analytics'));
  note(c,t('Quelle: private Metricool-Snapshots oder eigene Dateiimporte. Keine kostenpflichtige direkte API. Zeiträume beziehen sich auf den Datenstand, nicht automatisch auf heute.','Source: private Metricool snapshots or your file imports. No paid direct API. Periods are relative to the snapshot, not automatically today.'));
  const channels=['Facebook','Instagram','TikTok','YouTube','Pinterest','Threads','Bluesky','Other'];
  const currentSource=()=>socialView.source==='auto'&&feed?feed.channels:social;
  const source=el('select','operator-input');source.setAttribute('aria-label',t('Datenquelle','Data source'));
  for(const [key,name] of [['auto',t('Automatischer Bericht (falls vorhanden)','Automatic report (if available)')],['manual',t('Eigene gespeicherte Importe','Your saved imports')]]){const o=el('option','',name);o.value=key;o.selected=key===socialView.source;source.append(o);}source.addEventListener('change',()=>{socialView.source=source.value;socialView.group='all';socialView.page=0;socialView.metric='';render();});c.append(source);
  if(socialView.source==='auto'&&feed)note(c,t('Automatischer Bericht: ','Automatic report: ')+feed.generatedAt+' · '+feed.period.from+' – '+feed.period.to);
  else if(socialView.source==='auto')note(c,t('Automatischer Bericht noch nicht verfügbar; eigene gespeicherte Importe werden angezeigt.','Automatic report not available yet; showing your saved imports.'));
  if(feedStatus)note(c,feedStatus);const loadFeed=button(t('Automatischen Bericht neu laden','Reload automatic report'),refreshFeed);loadFeed.disabled=cloudBusy;c.append(loadFeed);
  const select=el('select','operator-input');select.setAttribute('aria-label',t('Kanal','Channel'));
  for(const n of channels){const o=el('option','',n+' · '+(currentSource()[n]?.length??0));o.value=n;o.selected=n===socialView.channel;select.append(o);}c.append(select);
  const range=el('select','operator-input');range.setAttribute('aria-label',t('Auswertungszeitraum','Analysis period'));
  for(const n of [7,14,30,0]){const o=el('option','',n?n+t(' Tage',' days'):t('Gesamter Snapshot','Full snapshot'));o.value=String(n);o.selected=n===socialView.range;range.append(o);}c.append(range);
  const dashboard=el('div','operator-social-summary'),raw=el('div','operator-results');c.append(dashboard);
  function drawSummary(){
   dashboard.replaceChildren();
   const rows=currentSource()[socialView.channel]||[];
   const summary=summarizeEvolution(rows,socialView.channel,socialView.range);
   if(!summary.period){note(dashboard,t('Keine auswertbaren datierten Metricool-Zeitreihen. Alle gelieferten Felder stehen unten zur Verfügung.','No usable dated Metricool time series. All supplied fields remain available below.'));return;}
   note(dashboard,t('Auswertung: ','Analysis: ')+summary.period.start+' – '+summary.period.end+' · '+summary.period.days+t(' Tage. Fehlende Tage werden nicht ergänzt.',' days. Missing dates are not imputed.'));
   const methods={SUM:t('Summe beobachteter Tage','Sum of observed days'),LAST:t('Letzter verfügbarer Stand','Latest available value'),AVG:t('Mittel der Tageswerte','Mean of daily values'),SINGLE:t('Vom Anbieter gemeldeter Einzelwert','Single provider-reported value')};
   const known=summary.metrics.filter(m=>m.value!==null);
   const priority=/view|impression|follower|subscriber|like|reaction|comment|repl|share|repost|interactions|save|reach/i;
   const ordered=[...known.filter(m=>priority.test(m.label)),...known.filter(m=>!priority.test(m.label))];
   const shown=new Set(ordered.slice(0,8).map(m=>m.key));
   const metrics=el('div','operator-grid');
   const metricTile=(m)=>{
    const a=el('div','operator-metric');a.append(el('span','',m.label),el('strong','',m.value===null?'—':m.value.toLocaleString(lang,{maximumFractionDigits:2})),el('small','',m.value===null?t('Nicht verfügbar oder widersprüchliche Daten','Unavailable or conflicting data'):methods[m.aggregation]));
    if(m.observations)a.append(el('small','',m.observations+' / '+summary.period.days+t(' beobachtete Tage',' observed days')+(m.lastDate?' · '+m.lastDate:'')));
    return a;
   };
   for(const m of ordered.slice(0,8))metrics.append(metricTile(m));dashboard.append(metrics);
   if(!known.length)note(dashboard,t('Keine numerischen Kennzahlen im gewählten Zeitraum.','No numeric metrics in the selected period.'));
   const more=el('details','operator-details');more.append(el('summary','',t('Alle Kennzahlen einschließlich fehlender Werte','All metrics including missing values')+' · '+summary.metrics.length));
   const grid=el('div','operator-grid');for(const m of summary.metrics.filter(m=>!shown.has(m.key)))grid.append(metricTile(m));more.append(grid);dashboard.append(more);
   note(dashboard,t('Summierte Tagesreichweite ist keine Anzahl eindeutiger Personen im Zeitraum. Mittelwerte sind keine gewichtete Gesamtquote.','Summed daily reach is not a unique audience for the period. Means are not weighted overall rates.'));
   const series=summary.metrics.filter(m=>m.points.length);
   if(!series.length)return;
   const metric=el('select','operator-input');metric.setAttribute('aria-label',t('Zeitreihe','Time series'));
   if(!series.some(m=>m.key===socialView.metric))socialView.metric=series[0].key;
   for(const m of series){const o=el('option','',m.label);o.value=m.key;o.selected=m.key===socialView.metric;metric.append(o);}
   dashboard.append(el('h5','',t('Entwicklung pro Tag','Daily evolution')),metric);
   const chart=el('div','operator-trend');dashboard.append(chart);
   function drawChart(){
    chart.replaceChildren();const m=series.find(m=>m.key===socialView.metric)||series[0];
    const vals=m.points.map(p=>p.value),lo=Math.min(...vals),hi=Math.max(...vals),span=hi-lo||1;
    const start=Date.parse(summary.period.start),daySpan=Math.max(1,summary.period.days-1);
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 320 112');svg.setAttribute('role','img');svg.setAttribute('aria-label',m.label+' · '+summary.period.start+' – '+summary.period.end);
    const make=(tag,attrs)=>{const n=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
    for(const y of [10,40,70,100])svg.append(make('line',{x1:8,y1:y,x2:312,y2:y,stroke:'currentColor',opacity:.12}));
    const xy=p=>[8+304*(Date.parse(p.date)-start)/86400000/daySpan,hi===lo?55:100-(p.value-lo)/span*90];
    // Points only: do not imply continuity through missing dates.
    for(let i=0;i<m.points.length;i++){const p=m.points[i],a=xy(p),prev=m.points[i-1];if(prev&&Date.parse(p.date)-Date.parse(prev.date)===86400000){const b=xy(prev);svg.append(make('line',{x1:b[0],y1:b[1],x2:a[0],y2:a[1],stroke:'currentColor','stroke-width':2}));}svg.append(make('circle',{cx:a[0],cy:a[1],r:3,fill:'currentColor'}));}
    chart.append(svg);note(chart,m.label+' · '+t('Minimum','Minimum')+': '+lo.toLocaleString(lang)+' · '+t('Maximum','Maximum')+': '+hi.toLocaleString(lang));
    const details=el('details','operator-details');details.append(el('summary','',t('Tageswerte anzeigen','Show daily values')));for(const p of m.points)details.append(el('p','',p.date+' · '+p.value.toLocaleString(lang)));chart.append(details);
   }
   metric.addEventListener('change',()=>{socialView.metric=metric.value;drawChart();});drawChart();
  }
  const heading=el('h5','',t('Alle Rohdaten','All raw data'));
  const search=el('input','operator-input');search.type='search';search.placeholder=t('Kennzahlen, Inhalte und Werte suchen','Search metrics, content and values');search.setAttribute('aria-label',search.placeholder);search.value=socialView.query;
  const group=el('select','operator-input');group.setAttribute('aria-label',t('Statistikgruppe','Metric group'));
  function updateGroups(){
   group.replaceChildren();const all=el('option','',t('Alle Gruppen','All groups'));all.value='all';group.append(all);
   for(const g of groupSocialRows(currentSource()[socialView.channel]||[])){const o=el('option','',g.name+' · '+g.rows.length);o.value=g.name;group.append(o);}
   if(!Array.from(group.options).some(o=>o.value===socialView.group))socialView.group='all';
   for(const o of group.options)o.selected=o.value===socialView.group;
  }
  function drawRaw(){
   raw.replaceChildren();const groups=groupSocialRows(currentSource()[socialView.channel]||[],socialView.query,socialView.group);
   const rows=groups.flatMap(g=>g.rows.map(r=>({name:g.name,row:r})));
   const max=Math.max(0,Math.ceil(rows.length/25)-1);socialView.page=Math.min(max,Math.max(0,socialView.page));
   note(raw,t('Passende Zeilen: ','Matching rows: ')+rows.length+' · '+(socialView.page+1)+' / '+(max+1)+t(' Seiten',' pages'));
   const visible=new Map();
   for(const {name,row} of rows.slice(socialView.page*25,(socialView.page+1)*25)){if(!visible.has(name))visible.set(name,[]);visible.get(name).push(row);}
   for(const [name,items] of visible){const outer=el('details','operator-details');outer.open=socialView.group!=='all';outer.append(el('summary','',name+' · '+items.length));
    for(const row of items){const d=el('details','operator-details');const subtitle=[row['Provider dimension'],row.Zeitraum,row.Status].filter(Boolean).join(' · ');
     d.append(el('summary','',subtitle||Object.values(row).slice(0,2).join(' · ')||'—'));
     for(const [k,v] of Object.entries(row))d.append(el('p','',k+': '+(v===''?'—':v)));outer.append(d);}raw.append(outer);}
   const prev=button(t('Vorherige Seite','Previous page'),()=>{socialView.page--;drawRaw();}),next=button(t('Nächste Seite','Next page'),()=>{socialView.page++;drawRaw();});
   prev.disabled=socialView.page===0;next.disabled=socialView.page>=max;raw.append(prev,next);
   if(rows.length)raw.append(button('CSV',()=>save('social-'+socialView.channel+'.csv',csvExport(rows.map(r=>r.row)),'text/csv')));
  }
  select.addEventListener('change',()=>{socialView.channel=select.value;socialView.metric='';socialView.group='all';socialView.page=0;render();});
  range.addEventListener('change',()=>{socialView.range=Number(range.value);drawSummary();});
  search.addEventListener('input',()=>{socialView.query=search.value;socialView.page=0;drawRaw();});
  group.addEventListener('change',()=>{socialView.group=group.value;socialView.page=0;drawRaw();});
  c.append(heading,search,group,raw);
  filePicker(c,(text,name)=>{const channel=socialView.channel;const data=name.toLowerCase().endsWith('.csv')?parseCsv(text):JSON.parse(text);
   if(data?.format==='toolya-social-v1'&&data.channels&&typeof data.channels==='object'){const incoming={};for(const key of channels){if(Object.hasOwn(data.channels,key))incoming[key]=normalizeImport(data.channels[key]);}if(!Object.keys(incoming).length)throw Error('No channels');social={...social,...incoming};log(t('Social-Media-Bericht importiert','Social report imported'));}
   else{social[channel]=normalizeImport(data);log(t('Statistiken importiert: ','Statistics imported: ')+channel);}
   socialView.source='manual';socialView.page=0;markDirty();render();});
  c.append(button(t('Angezeigten Datensatz exportieren','Export displayed dataset'),()=>save('toolya-social.json',JSON.stringify({format:'toolya-social-v1',channels:currentSource()},null,2))));
  updateGroups();drawSummary();drawRaw();
 }
 function workspace(){
  const c=card(t('Arbeitsbereich','Workspace'));
  note(c,t('Notizen, Aufgaben, Ziele, Entwürfe und Freigabe-Checklisten. Änderungen bleiben bis zur bestätigten Cloud-Speicherung ungespeichert.','Notes, tasks, goals, drafts and approval checklists. Changes remain unsaved until cloud storage is confirmed.'));cloudControls(c);
  const form=el('form','operator-form'),input=el('input','operator-input'),type=el('select','operator-input');
  input.required=true;input.maxLength=500;input.placeholder=t('Eintrag hinzufügen','Add entry');input.setAttribute('aria-label',input.placeholder);
  type.setAttribute('aria-label',t('Art','Type'));
  for(const k of ['note','task','goal','draft','approval']){const o=el('option','',k);o.value=k;type.append(o);}type.options[0].selected=true;
  const submit=el('button','operator-link',t('Hinzufügen','Add'));submit.type='submit';form.append(input,type,submit);input.disabled=type.disabled=submit.disabled=cloudBusy;
  form.addEventListener('submit',e=>{e.preventDefault();if(cloudBusy||!input.value.trim()||records.length>=1000)return;records.push({section:active,text:input.value.trim(),type:type.value,done:false});markDirty();log(t('Arbeitseintrag hinzugefügt','Workspace entry added'));render();});c.append(form);
  const entries=records.map((r,i)=>({r,i})).filter(({r})=>r.section===active||active==='overview');
  for(const {r,i} of entries.slice(0,50)){const line=el('div','operator-entry'),check=el('input');check.type='checkbox';check.checked=r.done;check.disabled=cloudBusy;check.setAttribute('aria-label',t('Erledigt','Done')+': '+r.text);check.addEventListener('change',()=>{if(cloudBusy)return;r.done=check.checked;markDirty();log(t('Status geändert','Status changed'));render();});line.append(check,el('span','',r.type+' · '+r.text),button(t('Entfernen','Remove'),()=>{if(cloudBusy)return;records.splice(i,1);markDirty();render();}));c.append(line);}
  if(entries.length>50)note(c,t('Erste 50 Einträge angezeigt; Export enthält alle.','First 50 entries displayed; export includes all.'));
  c.append(button(t('Arbeitsstand exportieren','Export workspace'),()=>save('toolya-workspace.json',JSON.stringify(records,null,2))));
  filePicker(c,(raw,name)=>{if(!name.toLowerCase().endsWith('.json'))throw Error('JSON');const data=JSON.parse(raw);if(!Array.isArray(data)||data.length>1000||data.some(r=>!r||!sections.some(s=>s[0]===r.section)||typeof r.text!=='string'||r.text.length>500||!['note','task','goal','draft','approval'].includes(r.type)||typeof r.done!=='boolean'))throw Error('format');if(cloudBusy)throw Error('Cloud busy');records=data.map(({section,text,type,done})=>({section,text,type,done}));markDirty();render();});
 }
 function render(){
  if(!alive())return;
  // Preserve the embedded finder during asynchronous report completions.
  if(active==='amazon'&&amazonView&&renderedAmazonView===amazonView&&panel.querySelector('.operator-amazon-frame'))return;
  renderedAmazonView=null;
  const wasOpen=renderedSection===active&&panel.querySelector('.operator-advanced')?.open;
  detailParent=null;panel.replaceChildren();renderedSection=active;
  const h=el('h3','operator-heading-small',label(active));h.tabIndex=-1;panel.append(h);
  const report=buildPlainReport({active:active==='statistics'?'impact':active,en,stats,feed,social,socialSource:socialView.source,planning,provider,monitoring,growth,registers,records,cloudLoaded,development,website,finder,activity});
  const summary=el('section','operator-plain-report');summary.append(el('h4','',t('Dein Bericht','Your report')));
  for(const p of report.paragraphs)summary.append(el('p','',p));
  if(active==='overview'&&feed?.briefing?.length){summary.append(el('h5','',t('Dein Tagesbriefing','Your daily briefing')));for(const line of feed.briefing)summary.append(el('p','',line));}
  if(report.attention.length){summary.append(el('h5','',t('Was du wissen solltest','What you should know')));for(const p of report.attention)summary.append(el('p','operator-report-attention',p));}
  summary.append(el('h5','',t('Dein nächster Schritt','Your next step')),el('p','',report.next));
  const controls=el('div','operator-report-actions');summary.append(controls);panel.append(summary);
  if(refreshing)note(summary,t('Die neuesten verfügbaren Zahlen werden geladen.','Loading the latest available figures.'));
  if(['overview','users','tools','seo','impact'].includes(active)){if(statsError)summary.append(el('p','operator-report-attention',t('Die aktuellen Zahlen konnten nicht geladen werden.','Current figures could not be loaded.')));}
  if(active==='amazon'){const links=el('div','operator-amazon-tabs');for(const [name,view] of [[t('Profile','Profiles'),'profiles'],[t('Listen','Lists'),'lists'],['Finder','finder']]){const b=button(name,()=>{amazonView=view;render()});b.setAttribute('aria-pressed',String(amazonView===view));links.append(b)}summary.append(links);if(amazonView){const frame=el('iframe','operator-amazon-frame');frame.title=t('Amazon-Verwaltung','Amazon management');frame.setAttribute('allow','display-capture');frame.src='/admin-stats-dashboard/wishlist-finder.html?embedded=1&lang='+lang+(amazonView==='finder'?'':'&view='+amazonView);renderedAmazonView=amazonView;panel.append(frame);return;}}
  
  
  if(dirty){summary.append(el('p','operator-report-attention',t('Deine Änderungen sind noch nicht gespeichert.','Your changes are not saved yet.')));const b=button(t('Änderungen speichern','Save changes'),cloudSave);b.disabled=cloudBusy||!cloudLoaded;controls.append(b);}
  if(active==='connections'){const list=el('section','operator-connection-list');list.append(el('h4','',t('Verbindungen im Überblick','Connections at a glance')));const known=new Map((stats?.sources||[]).map(s=>[String(s.label).toLowerCase(),s]));for(const name of ['Supabase','GitHub','Google Analytics','Google Search Console','Bing Webmaster','Metricool','Brevo','Ahrefs','OpenSEO','Amplitude','Healthchecks','Ko-fi']){const source=known.get(name.toLowerCase());let state=t('Status unbekannt','Status unknown');if(source?.status==='connected')state=t('Daten verfügbar','Data available');else if(source?.status==='error')state=t('Überprüfung erforderlich','Review required');else if(name==='GitHub'&&development?.pulls.status==='ok')state=t('Öffentliche Daten verfügbar','Public data available');else if(name==='Ko-fi'&&kofi.report)state=kofi.report.configured?t('Eingerichtet','Configured'):t('Einrichtung fehlt','Not configured');else if(name==='Metricool'&&feed)state=t('Gespeicherter Bericht vorhanden','Saved report available');else if(name==='Ahrefs'&&provider?.ahrefs.status==='ok'||name==='OpenSEO'&&provider?.openseo.status==='ok')state=t('Gespeicherter Bericht vorhanden','Saved report available');const row=el('div','operator-source-line');row.append(el('span','',name),el('small','',state));list.append(row)}panel.append(list);}
  if(active==='finance'){
   const apiUrl=win?.toolyaAccountClient?.supabaseUrl;
   const webhookUrl=apiUrl?new URL('/functions/v1/kofi-webhook',apiUrl).href:'';
   renderKofi({active,state:kofi,en,card,el,note,button,link,reload:loadKofi,open,onMonth:loadKofi,webhookUrl});
  }
  const advanced=el('details','operator-advanced');advanced.open=!!wasOpen||!!registerView.editing;advanced.append(el('summary','',t('Details & Bearbeiten','Details & editing')));
  detailParent=el('div','operator-advanced-content');advanced.append(detailParent);panel.append(advanced);

  if(active==='overview'){
   const c=card(t('Tagesbriefing (regelbasiert)','Daily briefing (rule-based)'));
   note(c,t('Keine Modell-API; Zusammenfassung aus geladenen Daten und Sitzungsaufgaben.','No model API; summary based on loaded data and session tasks.'));
   c.append(el('p','',t('Offene Arbeitseinträge: ','Open workspace items: ')+records.filter(r=>!r.done).length));
   c.append(el('p','',t('Bestätigte Datenquellen: ','Confirmed sources: ')+(stats?stats.sources.filter(s=>s.status==='connected').length:'—')));
   c.append(el('p','',t('Importierte Social-Media-Kanäle: ','Imported social channels: ')+(cloudLoaded?Object.keys(social).length:'—')));
   if(cloudLoaded){const today=new Date().toISOString().slice(0,10);const overdue=datedEntries(registers).filter(({row})=>row.date<today&&row.status&&!['done','archived','approved'].includes(row.status));c.append(el('p','',t('Interne Freigaben offen: ','Internal approvals pending: ')+approvalEntries(registers).length),el('p','',t('Überfällige Projekteinträge: ','Overdue project items: ')+overdue.length));}
   if(stats){for(const source of stats.sources.filter(s=>s.status==='error'))note(c,t('Datenquelle prüfen: ','Review source: ')+source.label+' · '+source.detail);}
   const daily=card(t('Automatisches ChatGPT-Briefing','Automatic ChatGPT briefing'));if(feed){note(daily,t('Stand: ','As of: ')+feed.generatedAt);for(const line of feed.briefing)daily.append(el('p','',line));if(!feed.briefing.length)note(daily,t('Keine Textzusammenfassung gespeichert.','No text summary saved.'));}else note(daily,feedStatus||t('Noch kein automatischer Bericht.','No automatic report yet.'));const reload=button(t('Bericht neu laden','Reload report'),refreshFeed);reload.disabled=cloudBusy;daily.append(reload);
  }
  if(active==='statistics'){detailParent=null;statsCard();detailParent=advanced.querySelector('.operator-advanced-content');}else if(Object.hasOwn(matchMetrics,active)||active==='connections')statsCard();
  if(active==='amazon')amazon();
  if(active==='connections'){const apiUrl=win?.toolyaAccountClient?.supabaseUrl;renderKofi({active,state:kofi,en,card,el,note,button,link,reload:loadKofi,open,onMonth:loadKofi,webhookUrl:apiUrl?new URL('/functions/v1/kofi-webhook',apiUrl).href:''});}
  if(active==='social')socialCard();
  if(active==='activity'){const c=card(t('Sitzungsprotokoll','Session activity'));for(const a of activity)c.append(el('p','',a.time+' · '+a.message));if(!activity.length)note(c,t('Noch keine Aktivitäten in dieser Sitzung.','No activity in this session.'));}
  if(active==='assistant'){const c=card(t('KI ohne neue API-Kosten','AI without new API costs'));note(c,t('Erstelle einen Arbeitsauftrag für deinen vorhandenen ChatGPT-Zugang. Keine automatische Übertragung privater Daten.','Prepare a work request for your existing ChatGPT access. No automatic transfer of private data.'));const prompt=el('textarea','operator-input');prompt.rows=4;prompt.maxLength=2000;prompt.placeholder=t('Was soll der Assistent bearbeiten?','What should the assistant do?');prompt.setAttribute('aria-label',prompt.placeholder);c.append(prompt);const output=el('textarea','operator-input');output.rows=6;output.readOnly=true;output.setAttribute('aria-label',t('Kopierfertiger Arbeitsauftrag','Copy-ready request'));const create=button(t('Arbeitsauftrag erzeugen','Generate request'),()=>{output.value=t('Toolya: Lies zuerst den privaten Knowledge Hub und verwende vorhandene kostenlose Verbindungen. Keine kostenpflichtigen Dienste oder ungeprüften Veröffentlichungen. Aufgabe: ','Toolya: Read the private Knowledge Hub first and use existing free connections. No paid services or unreviewed publications. Task: ')+prompt.value.trim();});c.append(create,output,button(t('Text markieren','Select text'),()=>{output.focus();output.select();}));}
  if(services[active]){const c=card(t('Vorhandene Dienste','Existing services'));const links=el('div','operator-service-links');for(const [n,u] of services[active]){const line=el('p','operator-service-line');line.append(link(n,u));links.append(line);}c.append(links);note(c,t('Externe Dienste öffnen mit eigener Anmeldung; Status und Tarif sind nicht durch einen Link bestätigt.','External services use their own sign-in; a link does not confirm connection or plan.'));}
  renderRegisterView({doc,active,registers,view:registerView,en,card,el,note,button,link,busy:cloudBusy,onUpdate:next=>{if(cloudBusy)return;registers=validateRegisters(next);markDirty();log(t('Projektregister geändert','Project register changed'));renderNav();render();},onRender:render,onOpen:open,save,pick:filePicker,confirm:msg=>win?.confirm?.(msg)===true});
  renderPlanner({active,planning,planningStatus,en,card,el,note,button,save,csvExport,onReload:refreshPlanning,busy:cloudBusy});
  renderInsights({active,registers,stats,feed,social,source:socialView.source,channel:socialView.channel,en,card,el,note,button,onOpen:open,save,csvExport});
  renderReporting({active,registers,stats,feed,planning,en,doc,card,el,note,button,save,csvExport,onOpen:open,cloudLoaded});
  renderLiveOperations({active,en,card,el,note,button,link,development,website,busy:liveBusy,onDevelopment:()=>loadLive('development'),onWebsite:()=>loadLive('website'),available:typeof win?.fetch==='function'&&!!win?.toolyaAccountClient});
  if(liveError&&['development','automation','security','connections'].includes(active))note(detailParent,liveError);
  renderProviderFeed({active,provider,providerStatus,en,card,el,note,button,link,onReload:refreshProvider,busy:cloudBusy});
  renderMonitoring({active,monitoring,monitoringStatus,en,card,el,note,button,onReload:refreshMonitoring,busy:cloudBusy,save});
  renderGrowthRadar({active,growth,growthStatus,en,card,el,note,button,link,onReload:refreshReports,busy:cloudBusy});
  workspace();
 }
 const requested=new URLSearchParams(win?.location?.search||'').get('admin');if(sections.some(s=>s[0]===requested))active=requested;
 renderNav();render();
 // Read-only refresh after verified admin login. No search runs or writes.
 if(win?.toolyaAccountClient)void refreshAll(true);
}
