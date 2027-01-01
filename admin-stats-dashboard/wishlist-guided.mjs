import {mountSnapshotCrop} from './snapshot-crop.mjs';
import {normalizeSearch, regions, sourceUrl, domainCountry, countryName, previewTargets, fundQuality, parseSearchIntent, defaultBlockedHosts} from '../supabase/functions/wishlist-discovery/guided-model.mjs';

const categoryNames={
 creator:['Creator & Podcasts','Creators & podcasts'], hobby:['Bücher & Hobby','Books & hobbies'],
 education:['Schulen & Bibliotheken','Schools & libraries'], clubs:['Sport & Vereine','Sports & clubs'],
 occasions:['Hochzeit & Baby','Weddings & babies'], charity:['Charity & Tierhilfe','Charity & animal rescue'],
 adult:['Erotik & Domina','Erotica & dominatrix'],
};
const occasionNames={
 wedding:['Hochzeit','Wedding'],baby:['Baby','Baby'],birthday:['Geburtstag','Birthday'],
 housewarming:['Einzug','Housewarming'],project:['Projektbedarf','Project supplies'],
};
const reasons={
 excluded:['Ausschlussbegriff','Excluded term'],terms:['Suchbegriff fehlt im Beleg','Search term missing from evidence'],
 country:['Anderes Land','Different country'],countryUnknown:['Länderbeleg fehlt','Country evidence missing'],
 category:['Andere Kategorie','Different category'],occasion:['Anderer Anlass','Different occasion'],
 items:['Andere Listeninhalte','Different list items'],itemsUnknown:['Inhalte nicht lesbar','Items could not be read'],
 unavailable:['Liste nicht öffentlich erreichbar','List publicly unavailable'],
 known:['Bereits bekannte Wunschliste','Previously known wishlist'],
};
const health={public:['Öffentliche Liste erkannt','Public list detected'],unknown:['Öffentlichkeit noch prüfen','Verify public access'],unavailable:reasons.unavailable};
const imageKinds={logo:['Logo','Logo'],profile:['Profilbild','Profile image'],icon:['Website-Icon','Website icon']};

export function mountGuidedFinder({root,api,lang,presentation,progress,canSearch,isBusy,withAction,refreshCandidates,queueReview}) {
 const t=(de,en)=>lang()==='en'?en:de;
 const el=(name,value)=>Object.assign(document.createElement(name),value?{textContent:value}:{});
 const text=(node,de,en)=>presentation.bind(node,language=>{node.textContent=language==='en'?en:de},lang());
 const p=(de,en)=>text(el('p'),de,en);
 const btn=(de,en,action,id)=>{
  const button=text(el('button'),de,en);button.type='button';
  if(id)button.id=id;
  button.addEventListener('click',action);
  return button;
 };
 const link=(label,value,sponsored=false)=>{
  const url=sourceUrl(value);
  if(!url)return el('span',label);
  const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer'+(sponsored?' sponsored':'');return a;
 };
 const date=value=>value?new Intl.DateTimeFormat(lang()==='en'?'en-GB':'de-DE',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'';
 const list=(text,defs)=>text.map(value=>defs[value]?t(...defs[value]):value).join(', ');
 let running=false,run=null,view='matches',offset=0,overview={presets:[],runs:[]},epoch=0,formProfile='';

 const form=el('form');form.className='guided-form';
 const fields={};
 const start=btn('Suche starten','Start search',()=>execute(), 'start');
 const stop=btn('Suche pausieren','Pause search',()=>{
  running=false;
  stop.disabled=true;
  progress.textContent=t('Wird nach dem aktuellen Schritt pausiert.','Pausing after the current step.');
 },'stop');
 const resume=btn('Suche fortsetzen','Resume search',()=>execute({resume:true}));
 const showFilters=el('details');showFilters.append(text(el('summary'),'Weitere Suchfilter','More search filters'));
 const filtersBody=el('div');filtersBody.className='guided-filter-grid';showFilters.append(filtersBody);
 function field(key,de,en,target=form,attrs={}){
  const label=el('label');label.append(text(el('span'),de,en));
  const box=Object.assign(el('input'),{type:'text',name:key,maxLength:320},attrs);
  fields[key]=box;label.append(box);target.append(label);return box;
 }
 function checkRow(key,de,en){
  const label=el('label');label.className='guided-check';
  const box=Object.assign(el('input'),{type:'checkbox',name:key});fields[key]=box;
  label.append(box,text(el('span'),de,en));showFilters.append(label);
 }
 function choices(key,de,en,entries,target=filtersBody){
  const set=el('fieldset');set.className='guided-picker';set.append(text(el('legend'),de,en));
  fields[key]=new Map();
  for(const [value,german,english] of entries){
   const label=el('label');label.className='guided-check';
   const check=Object.assign(el('input'),{type:'checkbox',value});
   label.append(check,text(el('span'),german,english));set.append(label);fields[key].set(value,check);
  }
  target.append(set);return set;
 }
 const terms=field('terms','Was möchtest du finden?','What would you like to find?',form,{placeholder:'z. B. Tierheim, Podcast, Schule'});
 const suggestions=el('div');suggestions.className='guided-suggestions';
 for(const [de,en,value] of [['Tierheime','Animal shelters','Tierheim'],['Creator','Creators','Creator'],['Podcasts','Podcasts','Podcast'],['Schulen','Schools','Schule'],['Vereine','Clubs','Verein'],['Bücher','Books','Bücher'],['Kindergärten','Kindergartens','Kindergarten'],['Feuerwehren','Fire brigades','Feuerwehr'],['Museen','Museums','Museum'],['Streamer','Streamers','Streamer'],['Erotik','Erotica','Erotik']]){
  suggestions.append(btn(de,en,()=>{terms.value=lang()==='en'?en:value;terms.focus()}));
 }
 form.append(suggestions);
 const countryFilters=el('details');
 const countrySummary=text(el('summary'),'Länder eingrenzen (optional)','Limit to countries (optional)');
 countryFilters.append(countrySummary);
 choices('countries','Länder (bis zu fünf)','Countries (up to five)',
  Object.keys(regions).map(code=>[code,new Intl.DisplayNames(['de'],{type:'region'}).of(code),new Intl.DisplayNames(['en'],{type:'region'}).of(code)]),countryFilters);
 form.append(countryFilters);
 choices('categories','Kategorien','Categories',Object.entries(categoryNames).map(([value,names])=>[value,...names]));
 field('exact','Genaue Phrasen (alle, kommagetrennt)','Exact phrases (all, comma-separated)',filtersBody);
 field('exclusions','Begriffe ausschließen (kommagetrennt)','Exclude terms (comma-separated)',filtersBody);
 field('items','Listeninhalte (kommagetrennt)','List items (comma-separated)',filtersBody);
 field('source','Auf dieser Website suchen (HTTPS)','Search this website (HTTPS)',filtersBody,{type:'url'});
 choices('occasions','Anlässe','Occasions',Object.entries(occasionNames).map(([value,names])=>[value,...names]));
 checkRow('includeUnknown','Funde ohne Länderbeleg mit anzeigen','Include results without country evidence');
 checkRow('alternatives','Auch andere Wunschlisten-Plattformen suchen','Include other wishlist platforms');
 checkRow('skipKnown','Bereits bekannte Wunschlisten überspringen','Skip previously known wishlists');fields.skipKnown.checked=true;
 form.onsubmit=event=>{event.preventDefault();execute()};
 const controls=el('div');controls.className='toolbar';
 const planText=el('div');planText.className='guided-plan';planText.hidden=true;
 const preview=btn('Suchplan ansehen','Preview search plan',()=>act(async()=>{
  const {plan}=await api('guided_preview',{filters:criteria()});
  const lines=el('ol');for(const item of plan)lines.append(el('li',item.query));
  planText.replaceChildren(p(plan.length+' Suchabfragen · je ein Tavily-Credit',plan.length+' queries · one Tavily credit each'),lines);
  planText.hidden=false;
 }));
 controls.append(start,stop,resume);form.append(controls,showFilters,planText);showFilters.append(preview);

 const presets=el('details');presets.append(text(el('summary'),'Suchprofile und bisherige Läufe','Search profiles and recent runs'));
 const presetSelect=el('select'),runSelect=el('select');
 let labelNumber=0;
 const selectable=(de,en,node)=>{
  const label=el('label'),name=text(el('span'),de,en);
  name.id='guided-label-'+ ++labelNumber;
  node.setAttribute('aria-labelledby',name.id);
  label.append(name,node);return label;
 };
 const presetName=Object.assign(el('input'),{type:'text',maxLength:80});
 const profileInput=selectable('Name des Suchprofils','Search profile name',presetName);
 const presetButtons=el('div');presetButtons.className='toolbar';
 const savePreset=btn('Suchprofil speichern','Save search profile',()=>act(async()=>{
  const {preset}=await api('guided_preset_save',{id:formProfile||undefined,name:presetName.value,filters:criteria()});
  formProfile=preset.id;await loadOverview();
 }));
 const deletePreset=btn('Suchprofil entfernen','Remove search profile',()=>act(async()=>{
  if(!formProfile||!confirm(t('Dieses Suchprofil entfernen? Bisherige Läufe bleiben abrufbar.','Remove this search profile? Past runs remain available.')))return;
  await api('guided_preset_delete',{id:formProfile});formProfile='';presetName.value='';await loadOverview();
 }));
 presetButtons.append(savePreset,deletePreset);
 presetSelect.onchange=()=>{
  const chosen=overview.presets.find(x=>x.id===presetSelect.value);
  formProfile=chosen?.id||'';presetName.value=chosen?.name||'';
  if(chosen)fill(chosen.filters);
  updateButtons();
 };
 runSelect.onchange=()=>{if(runSelect.value)act(async()=>{
  run={id:runSelect.value};offset=0;view='matches';await showResults();
 })};
 presets.addEventListener('toggle',()=>{if(presets.open&&!isBusy()&&!running)act(loadOverview)});
 presets.append(selectable('Gespeichertes Suchprofil','Saved search profile',presetSelect),profileInput,presetButtons,
  selectable('Bisherigen Lauf ansehen oder fortsetzen','Open or resume a past run',runSelect));

 const results=el('section');results.hidden=true;
 results.append(text(el('h3'),'Suchergebnisse','Search results'));
 const stats=el('p');stats.setAttribute('role','status');
 const breakdown=el('details'),breakdownText=el('ul');
 breakdown.append(text(el('summary'),'Warum wurden Funde ausgefiltert?','Why were results filtered?'),breakdownText);
 const resultsToolbar=el('div');resultsToolbar.className='toolbar';
 const scope=el('select');
 for(const [value,de,en] of [['matches','Passende Funde','Matching results'],['changes','Seit meiner letzten Suche','Since my last search'],
  ['unknown','Ohne Länderbeleg','Without country evidence'],['rejected','Ausgefiltert','Filtered out'],['all','Alle gefundenen Links','All discovered links']]){
  const option=text(el('option'),de,en);option.value=value;scope.append(option);
 }
 scope.onchange=()=>act(async()=>{view=scope.value;offset=0;await showResults()});
 const relax=btn('Nur Länderfilter weglassen','Remove country filter only',()=>{
  for(const checkbox of fields.countries.values())checkbox.checked=false;
  execute({usePreset:false});
 });
 resultsToolbar.append(selectable('Ansicht','View',scope),relax);
 const cards=el('div');cards.className='guided-results';
 const pagination=el('div');pagination.className='toolbar';
 const back=btn('Vorherige Funde','Previous results',()=>act(async()=>{offset=Math.max(0,offset-25);await showResults()}));
 const next=btn('Weitere Funde','More results',()=>act(async()=>{offset+=25;await showResults()}));
 pagination.append(back,next);
 results.append(stats,breakdown,resultsToolbar,cards,pagination);
 const sourceRules=el('details');sourceRules.append(text(el('summary'),'Quellen-Sperrliste','Blocked sources'));
 const sourceList=el('div'),sourceInput=Object.assign(el('input'),{type:'text',maxLength:253,placeholder:'example.org'});
 const sourceLabel=selectable('Domain sperren','Block a domain',sourceInput);
 const saveSource=btn('Domain sperren','Block domain',()=>act(async()=>{const r=await api('guided_source_set',{hostname:sourceInput.value,blocked:true});sourceInput.value='';showBlocked(r.blocked)}));
 function showBlocked(hosts){
  sourceList.replaceChildren();
  for(const hostname of hosts||[]){const line=el('div');line.className='guided-source-rule';line.append(el('span',hostname));
   if(defaultBlockedHosts.includes(hostname))line.append(p('Dauerhaft gesperrt','Always blocked'));
   else line.append(btn('Entsperren','Unblock',()=>act(async()=>showBlocked((await api('guided_source_set',{hostname,blocked:false})).blocked))));
   sourceList.append(line);}
 }
 sourceRules.append(p('Facebook ist immer ausgeschlossen. Weitere Domains gelten auch für Unterdomains und künftige Suchläufe.','Facebook is always excluded. Extra domains apply to subdomains and future searches.'),sourceLabel,saveSource,sourceList);
 sourceRules.addEventListener('toggle',()=>{if(sourceRules.open&&!isBusy()&&!running)act(async()=>showBlocked((await api('guided_sources')).blocked))});
 const duplicates=el('details');duplicates.append(text(el('summary'),'Mögliche Doppelte','Possible duplicates'));
 const duplicateList=el('div');
 duplicates.append(p('Gleicher oder fast gleicher Name. Es wird nichts automatisch entfernt.','Same or nearly the same name. Nothing is removed automatically.'),duplicateList);
 async function loadDuplicates(){
  const {groups}=await api('guided_duplicates');
  duplicateList.replaceChildren(...groups.map(rows=>{
   const box=el('details');box.append(el('summary',rows[0].name+' · '+rows.length));
   for(const row of rows){
    const line=el('div');line.className='guided-source-rule';
    line.append(el('span',[row.status==='new'?t('Neu','New'):t('Veröffentlicht','Published'),row.country].filter(Boolean).join(' · ')),
     link(t('Quelle ↗','Source ↗'),row.source_url),link(t('Wunschliste ↗','Wishlist ↗'),row.wishlist_url,true));
    if(row.status==='new')line.append(btn('Ausblenden','Hide',()=>act(async()=>{await api('dismiss',{ids:[row.id]});await loadDuplicates();await refreshCandidates();})));
    box.append(line);
   }
   return box;
  }));
  if(!groups.length)duplicateList.append(p('Keine Doppelten gefunden.','No duplicates found.'));
 }
 duplicates.addEventListener('toggle',()=>{if(duplicates.open&&!isBusy()&&!running)act(loadDuplicates)});
 root.append(form,presets,sourceRules,duplicates,results);

 function criteria(){
  if(!form.reportValidity())throw Error(t('Bitte die Eingaben prüfen.','Check the search fields.'));
  const values=Object.fromEntries(Object.entries(fields).map(([key,node])=>[key,node instanceof Map?
   [...node].filter(([,box])=>box.checked).map(([value])=>value):node.type==='checkbox'?node.checked:node.value.trim()]));
  if(values.countries.length>5)throw Error(t('Bitte höchstens fünf Länder auswählen.','Select up to five countries.'));
  const intent=parseSearchIntent(values.terms);
  values.terms=intent.terms;if(intent.countries.length&&!values.countries.length)values.countries=intent.countries;
  return values;
 }
 function fill(filters){
  for(const [key,node] of Object.entries(fields)){
   const value=filters[key];
   if(node instanceof Map){for(const [id,checkbox] of node)checkbox.checked=Array.isArray(value)&&value.includes(id);}
   else if(node.type==='checkbox')node.checked=key==='skipKnown'?value!==false:value===true;
   else node.value=Array.isArray(value)?value.join(', '):value||'';
  }
  countryFilters.open=!!filters.countries?.length;
  showFilters.open=!!(filters.categories?.length||filters.source||filters.occasions?.length||filters.items?.length||filters.exact?.length||filters.exclusions?.length||filters.alternatives||filters.includeUnknown);
 }
 function setSource(url){
  if(!sourceUrl(url))return;
  fields.source.value=url;showFilters.open=true;formProfile='';presetSelect.value='';presetName.value='';
  fields.source.scrollIntoView({block:'center'});fields.source.focus();
 }
 function updateButtons(){
  const blocked=isBusy()||running;
  start.disabled=blocked||!canSearch();resume.disabled=blocked||run?.status!=='active';
  stop.disabled=!running;stop.hidden=!running;resume.hidden=run?.status!=='active'||running;preview.disabled=blocked;
  presetSelect.disabled=blocked;runSelect.disabled=blocked;scope.disabled=blocked;
  savePreset.disabled=blocked;deletePreset.disabled=blocked||!formProfile;
  relax.disabled=blocked||!run?.filters?.countries?.length||!canSearch();
 }
 const act=task=>withAction(async()=>{try{await task()}finally{updateButtons()}});
 async function loadOverview(){
  const ticket=epoch;
  const latest=await api('guided_overview');
  if(ticket!==epoch)return;
  overview=latest;
  presetSelect.replaceChildren(text(el('option'),'Neues Suchprofil','New search profile'));
  presetSelect.firstChild.value='';
  for(const item of overview.presets){const option=el('option',item.name);option.value=item.id;presetSelect.append(option);}
  presetSelect.value=formProfile;
  runSelect.replaceChildren(text(el('option'),'Lauf auswählen','Select a run'));runSelect.firstChild.value='';
  for(const item of overview.runs){
   const filters=item.filters, info=[...filters.terms,...filters.countries].join(', ');
   const option=el('option',[date(item.created_at),item.weekly?t('Wochensuche','Weekly search'):info||t('Allgemeine Suche','General search'),
    item.status==='active'?t('offen','open'):t('abgeschlossen','complete')].join(' · '));option.value=item.id;runSelect.append(option);
  }
  runSelect.value=run?.id||'';
 }
 function showProgress(state){
  const count=state.counts;
  progress.textContent=t( count.sources+' Webseiten geprüft · '+count.match+' passende Wunschlisten',
   count.sources+' websites checked · '+count.match+' matching wishlists');
  if(state.status==='complete')progress.textContent+=t(' · Abgeschlossen.',' · Complete.');
  if(state.message)progress.textContent+=' '+state.message;
 }
 async function execute({resume:continueRun=false,urls,usePreset=true}={}){
  if(isBusy()||running)return;
  const generation=++epoch;
  await withAction(async()=>{
   running=true;updateButtons();
   try{
    if(!continueRun){
     const filters=urls?{}:criteria();
     const saved=overview.presets.find(item=>item.id===formProfile);
     const normalized=normalizeSearch(filters);
     const identical=saved&&JSON.stringify(normalizeSearch(saved.filters))===JSON.stringify(normalized);
     const result=await api('guided_start',{filters,urls,profileId:usePreset&&identical?saved.id:undefined});
     if(generation!==epoch)return;
     run=result.run;view='matches';offset=0;
    }
    while(running&&generation===epoch){
     const result=await api('guided_step',{id:run.id});
     if(generation!==epoch)return;
     const showMatches=run.counts.match!==result.run.counts.match;
     run=result.run;showProgress(run);
     if(showMatches&&run.status==='active')await showResults();
     if(result.paused){progress.textContent=result.paused;break}
     if(run.status==='complete')break;
     if(result.busy){progress.textContent=t('Der Lauf wird bereits in einem anderen Tab bearbeitet.','This run is already active in another tab.');break}
    }
   }finally{
    running=false;
    if(generation===epoch){
     await Promise.all([run?showResults():null,refreshCandidates()]).catch(()=>{});
     if(presets.open)await loadOverview().catch(()=>{});
     updateButtons();
    }
   }
  });
  updateButtons();
 }
 function avatar(heading,images){
  const box=el('span');box.className='guided-avatar';
  const image=el('img');image.alt='';image.loading='lazy';image.referrerPolicy='no-referrer';
  const initials=el('span',heading.split(/\s+/u).slice(0,2).map(word=>Array.from(word)[0]||'').join('').toLocaleUpperCase()||'W');
  initials.setAttribute('aria-label',t('Platzhalter','Placeholder'));
  box.append(image,initials);
  let i=0;
  const advance=()=>{
   if(i>=images.length){image.hidden=true;initials.hidden=false;image.onerror=null;image.onload=null;return;}
   initials.hidden=true;image.hidden=false;image.src=images[i++];
  };
  image.onerror=advance;image.onload=()=>{if(image.naturalWidth<16||image.naturalHeight<16)advance();};advance();return box;
 }
 function imageOrder(data){
  const review=data.candidate?.finder_review||{};
  return [...new Set([review.image,...(review.extraImages||[]).map(x=>x.url),...(data.imageOptions||[]).map(x=>x.url)])]
   .filter(url=>sourceUrl(url)&&!(review.rejectedImages||[]).includes(url));
 }
 function group(linked){
  const box=el('article');box.className='guided-card';
  const first=linked[0],heading=el('div');heading.className='guided-card-heading';
  heading.append(avatar(first.candidate?.name||first.name,imageOrder(first)),el('h4',first.candidate?.name||first.name));box.append(heading);
  for(const item of linked){
   const body=el('div');body.className='guided-finding';
   const labels=list(item.candidate?.finder_review?.categories||item.categories,categoryNames);
   const when=list(item.occasions,occasionNames);
   const badge=[item.platform,item.market,t(...health[item.health]),item.language,labels,when].filter(Boolean).join(' · ');
   body.append(el('p',badge));
   if(item.reason!=='match')body.append(p(...(reasons[item.reason]||reasons.unavailable)));
   if(view==='changes')body.append(item.change==='reachable'?p('Jetzt öffentlich lesbar','Now publicly readable'):
    item.change==='changed'?p('Seit dem letzten Lauf geändert','Changed since the last run'):p('Neu in diesem Lauf','New to this run'));
   if(item.countryEvidence){
    const label=item.countryEvidence.kind==='domain'?t('Länderhinweis aus der Domain: ','Country hint from domain: '):t('Länderbeleg: ','Country evidence: ');
    body.append(link(label+item.countryEvidence.value,item.countryEvidence.source));
   }
   else body.append(p('Land nicht belegt','Country not verified'));
   body.append(link(item.listTitle||t('Wunschliste ansehen ↗','Open wishlist ↗'),item.url,item.platform==='Amazon'));
   if(item.items?.length)body.append(el('p',item.items.slice(0,6).join(' · ')));
   if(item.checkedAt)body.append(el('p',t('Geprüft: ','Checked: ')+date(item.checkedAt)));
   const evidence=el('details');evidence.append(text(el('summary'),'Fundstellen','Sources'));
   for(const source of item.sources||[]){
    const entry=el('p');entry.append(link(new URL(source.url).hostname,source.url));
    if(source.evidence)entry.append(document.createTextNode(' · '+source.evidence));evidence.append(entry);
   }
   body.append(evidence);
   const actions=el('div');actions.className='toolbar';
   actions.append(btn('Von hier aus weitersuchen','Search from this source',()=>setSource(item.source)));
   if(item.candidate){
    if(item.candidate.status==='new')actions.append(btn('Für die Prüfung auswählen','Select for review',()=>queueReview(item.candidate)));
    actions.append(btn('Mehr aus dieser Quelle','More from this source',()=>act(async()=>{
     await api('guided_feedback',{id:item.candidate.id,kind:'preferSource'});
     progress.textContent=t('Quelle für künftige Suchen bevorzugt.','Source preferred for future searches.');
    })));
    if(item.candidate.status==='new')body.append(profileTools(item.candidate,showResults),reviewTools(item.candidate,showResults));
    if(['new','published'].includes(item.candidate.status))body.append(snapshotTools(item.candidate,showResults));
   }else if(item.reason==='countryUnknown'&&item.platform==='Amazon'){
    actions.append(btn('Ohne Länderbeleg übernehmen','Stage without country evidence',()=>act(async()=>{
     await api('guided_stage',{id:run.id,key:item.key});await showResults();await refreshCandidates();
    })));
   }
   body.append(actions);box.append(body);
  }
  return box;
 }
 async function showResults(){
  if(!run?.id)return;
  const ticket=epoch;
  const response=await api('guided_view',{id:run.id,offset,view});
  if(ticket!==epoch)return;
  run=response.run;results.hidden=false;scope.value=view;offset=response.offset;
  const count=run.counts;
  stats.textContent=t(count.sources+' Quellen · '+count.lists+' Listen · '+count.match+' passend · '+count.failed+' Quellen nicht lesbar',
   count.sources+' sources · '+count.lists+' lists · '+count.match+' matching · '+count.failed+' unreadable sources');
  if(run.truncated)stats.textContent+=t(' · Trefferlimit erreicht.',' · Result limit reached.');
  breakdownText.replaceChildren(...Object.entries(reasons).filter(([reason])=>count[reason]>0).map(([reason,names])=>el('li',t(...names)+' · '+count[reason])));
  if(count.helpPages)stats.textContent+=t(' · '+count.helpPages+' Hilfe-Unterseiten mitgeprüft',' · '+count.helpPages+' help pages also checked');
  if(count.resting)stats.textContent+=t(' · '+count.resting+' kürzlich geprüfte Seiten übersprungen',' · '+count.resting+' recently checked pages skipped');
  breakdown.hidden=!breakdownText.children.length;
  const groups=new Map();
  for(const item of response.rows){
   const groupId=item.identity?'profile:'+item.identity:'list:'+item.key;
   if(!groups.has(groupId))groups.set(groupId,[]);
   groups.get(groupId).push(item);
  }
  cards.replaceChildren(...[...groups.values()].map(group));
  if(!groups.size)cards.append(view==='changes'&&!run.previous?p('Für diese Suche gibt es noch keinen früheren Lauf zum Vergleich.','There is no previous run to compare yet.')
   :count.sources>0&&count.failed===count.sources?p('Die Suche hat Quellseiten gefunden. Ihr Abruf ist fehlgeschlagen.','Search found source pages, but they could not be loaded.')
    :p('Keine Funde in dieser Ansicht.','No results in this view.'));
  back.disabled=offset===0;next.disabled=offset+25>=response.total;
  updateButtons();
 }

 function profileTools(candidate,refresh=refreshCandidates){
  const review=candidate.finder_review||{},details=candidate.finder_details||{};
  const box=el('details');box.className='guided-profile-edit';
  box.append(text(el('summary'),'Angaben bearbeiten','Edit profile'));
  const field=(de,en,value,type='text',limit=160)=>{const input=Object.assign(el('input'),{type,value:value||'',maxLength:limit});box.append(selectable(de,en,input));return input;};
  const name=field('Name','Name',candidate.name),country=field('Land (freiwillig)','Country (optional)',candidate.country,'text',80);
  const city=field('Ort (freiwillig)','City (optional)',review.city??details.city,'text',80);
  const homepage=field('Homepage-URL','Homepage URL',review.homepageDisabled?'':previewTargets(candidate).find(x=>x.kind==='homepage')?.url,'url',2048);
  const noHome=Object.assign(el('input'),{type:'checkbox',checked:review.homepageDisabled===true});
  const noHomeLabel=el('label');noHomeLabel.className='guided-check';noHomeLabel.append(noHome,text(el('span'),'Keine eigene Homepage – Amazon als Vorschau verwenden','No homepage – use Amazon for preview'));box.append(noHomeLabel);
  noHome.onchange=()=>{homepage.disabled=noHome.checked;if(noHome.checked)homepage.value='';};homepage.disabled=noHome.checked;
  const description=Object.assign(el('textarea'),{value:review.description??details.description??'',maxLength:500,rows:3});
  box.append(selectable('Kurzbeschreibung','Short description',description));
  const consent=(de,en,checked)=>{const input=Object.assign(el('input'),{type:'checkbox',checked});const label=el('label');label.className='guided-check';label.append(input,text(el('span'),de,en));box.append(label);return input;};
  const descApproved=consent('Beschreibung für Veröffentlichung geprüft','Description checked for public use',review.descriptionApproved===true);
  const profileConfirmed=consent('Name, Homepage und Zuordnung der Wunschliste geprüft','Name, homepage and wishlist identity verified',review.profileConfirmed===true);
  for(const field of [name,homepage,noHome])field.addEventListener('input',()=>{profileConfirmed.checked=false;});
  description.addEventListener('input',()=>{descApproved.checked=false;});
  const inferred=countryName(domainCountry(homepage.value));
  if(fundQuality(candidate).countryInferred)box.append(p('Land aus Domain-Endung abgeleitet – nicht als Adresse bestätigt.','Country inferred from domain, not verified as an address.'));
  else if(!country.value&&inferred)box.append(p('Landesvorschlag aus Domain: '+inferred,'Country suggestion from domain: '+inferred));
  box.append(btn('Angaben speichern','Save profile',()=>act(async()=>{
   if(!name.value.trim())throw Error(t('Name fehlt.','Name is required.'));
   if(!noHome.checked&&!homepage.checkValidity())throw Error(t('Bitte Homepage-Adresse prüfen.','Check the homepage URL.'));
   await api('guided_feedback',{id:candidate.id,kind:'profile',name:name.value,country:country.value,city:city.value,homepage:noHome.checked?'':homepage.value,noHomepage:noHome.checked,description:description.value,descriptionApproved:descApproved.checked,profileConfirmed:profileConfirmed.checked});await refresh();
  })));
  box.append(btn('Fehlende Angaben ergänzen','Complete missing details',()=>act(async()=>{await api('guided_enrich',{id:candidate.id});await refresh();})));
  const history=el('details');history.append(text(el('summary'),'Änderungsverlauf','Change history'));
  for(const item of Array.isArray(review.history)?review.history:[]){
   const line=el('div');line.className='guided-source-rule';line.append(el('span',date(item.at)+' · '+item.name),btn('Stand wiederherstellen','Restore version',()=>act(async()=>{
    if(!confirm(t('Diese früheren Angaben wiederherstellen?','Restore these earlier details?')))return;
    await api('guided_feedback',{id:candidate.id,kind:'restoreRevision',revision:item.id});await refresh();
   })));history.append(line);
  }
  if(!review.history?.length)history.append(p('Noch keine gespeicherten Änderungen.','No saved changes yet.'));
  box.append(history);return box;
 }
 function snapshotTools(candidate,refresh=refreshCandidates){
  const box=el('details');box.className='guided-snapshot';
  box.append(text(el('summary'),'Homepage- oder Amazon-Snapshot','Homepage or Amazon snapshot'));
  const status=el('p');status.setAttribute('role','status');
  const current=el('img');current.className='guided-snapshot-image';current.alt=t('Gespeicherter Website-Snapshot','Saved website snapshot');current.hidden=true;
  const targetArea=el('div'),targets=el('select'),open=el('a');open.target='_blank';open.rel='noopener noreferrer';
  const label=selectable('Vorschauquelle','Preview source',targets);
  let options=[],data='',loaded=false,savedSnapshot=null;
  const preview=el('img');preview.className='guided-snapshot-image';preview.alt=t('Neue Snapshot-Vorschau','New snapshot preview');preview.hidden=true;
  const verified=Object.assign(el('input'),{type:'checkbox'}),approved=Object.assign(el('input'),{type:'checkbox'});
  const check=(input,de,en)=>{const label=el('label');label.className='guided-check';label.append(input,text(el('span'),de,en));return label;};
  const target=()=>options[Number(targets.value)]||null;
  const clear=()=>{freshEditor.replaceChildren();cropFresh.hidden=true;data='';preview.hidden=true;preview.removeAttribute('src');verified.checked=false;approved.checked=false;};
  const change=()=>{clear();const selected=target();open.href=selected?.url||'#';open.textContent=selected?.kind==='homepage'?t('Tatsächliche Homepage öffnen ↗','Open actual homepage ↗'):t('Amazon-Wunschliste öffnen ↗','Open Amazon wishlist ↗');};
  targets.onchange=change;
  const file=Object.assign(el('input'),{type:'file',accept:'image/png,image/jpeg,image/webp'});
  function encode(drawable,width,height){
   if(!width||!height||width>12000||height>12000)throw Error(t('Ungültige Bildgröße.','Invalid image dimensions.'));
   const canvas=el('canvas'),scale=Math.min(1,1200/width,850/height);
   canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(drawable,0,0,canvas.width,canvas.height);
   let image='';
   for(const quality of [.84,.72,.6,.48,.36]){image=canvas.toDataURL('image/jpeg',quality);if(image.length<=270000)break;}
   if(image.length>270000)throw Error(t('Snapshot zu groß.','Snapshot is too large.'));
   data=image;preview.src=image;preview.hidden=false;cropFresh.hidden=false;verified.checked=false;approved.checked=false;
  }
  file.onchange=async()=>{try{clear();const selected=file.files?.[0];if(!selected)return;if(selected.size>10000000)throw Error(t('Maximal 10 MB je Bild.','Maximum 10 MB per image.'));const bitmap=await createImageBitmap(selected);try{encode(bitmap,bitmap.width,bitmap.height)}finally{bitmap.close()}}catch(error){status.textContent=error.message;}};
  const capture=btn('Geöffneten Browser-Tab aufnehmen','Capture open browser tab',async()=>{
   let stream;
   try{clear();if(!navigator.mediaDevices?.getDisplayMedia)throw Error(t('Tab-Aufnahme hier nicht verfügbar. Bitte Screenshot-Datei wählen.','Tab capture is unavailable here. Choose a screenshot file.'));
    stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false});
    const video=el('video');video.muted=true;video.srcObject=stream;await video.play();
    if(!video.videoWidth)throw Error(t('Der Tab lieferte noch kein Bild. Bitte erneut aufnehmen.','The tab did not produce an image yet. Try again.'));
    encode(video,video.videoWidth,video.videoHeight);video.pause();video.srcObject=null;
   }catch(error){status.textContent=t('Aufnahme nicht gespeichert: ','Capture not saved: ')+error.message;}
   finally{stream?.getTracks().forEach(track=>track.stop());}
  });
  const freshEditor=el('div'),savedEditor=el('div');
  const cropFresh=btn('Screenshot zuschneiden','Crop screenshot',()=>{
   if(!data)return;
   freshEditor.replaceChildren(mountSnapshotCrop({imageData:data,t,onCancel:()=>freshEditor.replaceChildren(),onApply:image=>{
    data=image;preview.src=image;verified.checked=false;approved.checked=false;freshEditor.replaceChildren();
   }}));
  });
  cropFresh.hidden=true;
  const cropSaved=btn('Gespeicherten Screenshot zuschneiden','Crop saved screenshot',()=>{
   if(!savedSnapshot?.image_data)return;
   const original=savedSnapshot;
   savedEditor.replaceChildren(mountSnapshotCrop({imageData:original.image_data,t,onCancel:()=>savedEditor.replaceChildren(),onApply:async image=>{
    if(original.public_approved&&!confirm(t('Der neue Ausschnitt ist bis zur erneuten Freigabe privat. Fortfahren?','The new crop is private until approved again. Continue?')))throw Error(t('Nicht gespeichert.','Not saved.'));
    await api('guided_snapshot_crop',{id:candidate.id,capturedAt:original.captured_at,imageData:image});
    savedEditor.replaceChildren();await loadSnapshot();await refresh();
   }}));
  });cropSaved.hidden=true;
  const saveSnapshot=btn('Snapshot speichern','Save snapshot',()=>act(async()=>{
   const selected=target();
   if(!selected||!data||!verified.checked)throw Error(t('Bitte einen echten Screenshot der gewählten Seite visuell prüfen und bestätigen.','Visually check and confirm a real screenshot of the selected page.'));
   if(approved.checked&&!confirm(t('Dieses Bild zur öffentlichen Verwendung freigeben?','Approve this image for public display?')))return;
   await api('guided_snapshot_save',{id:candidate.id,kind:selected.kind,sourceUrl:selected.url,imageData:data,confirmed:true,approved:approved.checked});await refresh();
  }));
  const remove=btn('Snapshot entfernen','Remove snapshot',()=>act(async()=>{
   if(!confirm(t('Diesen Snapshot auch aus der öffentlichen Anzeige entfernen?','Remove this snapshot from public display as well?')))return;
   await api('guided_snapshot_remove',{id:candidate.id});current.hidden=true;cropSaved.hidden=true;remove.hidden=true;savedEditor.replaceChildren();status.textContent=t('Snapshot entfernt.','Snapshot removed.');await refresh();
  }));remove.hidden=true;
  const approveSaved=btn('Gespeicherten Snapshot öffentlich freigeben','Approve saved snapshot for public use',()=>act(async()=>{
   if(!savedSnapshot)return;
   if(!confirm(t('Hast du den tatsächlichen Screenshot geprüft, sind keine Login-, Altersprüfungs-, Captcha- oder privaten Inhalte sichtbar und liegen die Rechte zur Veröffentlichung vor?','Have you visually checked the actual screenshot, confirmed that no login, age verification, CAPTCHA or private content is visible, and verified public display rights?')))return;
   await api('guided_snapshot_approve',{id:candidate.id,capturedAt:savedSnapshot.captured_at,confirmed:true,approved:true});await refresh();
  }));approveSaved.hidden=true;
  const loadSnapshot=async()=>{
   const {snapshot}=await api('guided_snapshot_get',{id:candidate.id});savedSnapshot=snapshot||null;
   if(snapshot?.image_data){current.src=snapshot.image_data;current.hidden=false;cropSaved.hidden=false;remove.hidden=false;approveSaved.hidden=snapshot.public_approved===true;status.textContent=(snapshot.source_kind==='homepage'?t('Homepage-Snapshot','Homepage snapshot'):t('Amazon-Snapshot','Amazon snapshot'))+' · '+date(snapshot.captured_at)+(snapshot.public_approved?t(' · öffentlich freigegeben',' · approved for public use'):snapshot.review_mode==='automated'?t(' · automatisch aufgenommen, visuell prüfen',' · captured automatically, visual review required'):'');}
   else status.textContent=t('Noch kein Snapshot gespeichert.','No snapshot saved yet.');
  };
  const prepare=btn('Geeignete Vorschauseite finden','Find a suitable preview page',async()=>{
   if(isBusy()||running)return;prepare.disabled=true;targetArea.hidden=true;status.textContent=t('Öffentliche Seiten werden geprüft …','Checking public pages …');try{
   const {targets:available}=await api('guided_preview_targets',{id:candidate.id});options=available||[];
   targets.replaceChildren(...options.map((entry,index)=>{const option=el('option',entry.kind==='homepage'?t('Homepage (bevorzugt)','Homepage (preferred)'):t('Amazon-Wunschliste','Amazon wishlist'));option.value=String(index);return option;}));
   targetArea.hidden=!options.length;
   if(!options.length)status.textContent=t('Keine geeignete öffentlich lesbare Vorschauseite.','No suitable publicly readable preview page.');
   else{change();status.textContent=t('Öffne die vorgeschlagene Seite. Wenn eine Sperrseite sichtbar ist, wähle den Amazon-Fallback.','Open the suggested page. If a barrier is visible, choose the Amazon fallback.');}
   }catch(error){status.textContent=error.message;}finally{prepare.disabled=false;}
  });
  targetArea.hidden=true;
  targetArea.append(label,open,p('Eine echte Bildschirmaufnahme dieser Seite wählen oder den geöffneten Tab aufnehmen. Keine Anmeldung, Altersprüfung, Captchas oder Cookie-Sperrseite.','Choose a genuine screenshot of this page or capture its open tab. No login, age verification, CAPTCHA or consent-only page.'),capture,selectable('Screenshot-Datei','Screenshot file',file),preview,cropFresh,freshEditor,
   check(verified,'Tatsächliche Seite geprüft; keine Sperrseite und keine privaten Inhalte','Actual page verified; no barrier or private content'),
   check(approved,'Rechte zur öffentlichen Verwendung geprüft','Rights for public use checked'),saveSnapshot);
  box.append(status,current,cropSaved,savedEditor,approveSaved,remove,prepare,targetArea);
  // Loading a saved image is an explicit, read-only action.
  box.addEventListener('toggle',async()=>{if(box.open&&!loaded){loaded=true;try{await loadSnapshot()}catch(error){loaded=false;status.textContent=error.message}}});
  return box;
 }
 function reviewTools(candidate,refresh=refreshCandidates) {
  const box=el('details');box.className='guided-review';
  box.append(text(el('summary'),'Bild und Kategorie prüfen','Review image and category'));
  const d=candidate.finder_details||{},review=candidate.finder_review||{};
  const images=[...new Map([...(review.extraImages||[]),...(d.imageOptions||[])].map(item=>[item.url,item])).values()]
   .filter(item=>sourceUrl(item.url)&&!(review.rejectedImages||[]).includes(item.url));
  const pictureControls=el('div');pictureControls.className='guided-images';
  const approve=Object.assign(el('input'),{type:'checkbox',checked:review.imageApproved===true});
  const consent=el('label');consent.className='guided-check';
  consent.append(approve,text(el('span'),'Rechte für öffentliche Verwendung geprüft','Rights for public use checked'));
  box.append(consent,pictureControls);
  const manual=Object.assign(el('input'),{type:'url',maxLength:2048,placeholder:'https://example.org/logo.jpg',value:review.manualImage?review.image||'':''});
  const manualPreview=el('img');manualPreview.className='guided-manual-preview';manualPreview.alt=t('Vorschau des Profilbilds','Profile image preview');manualPreview.referrerPolicy='no-referrer';manualPreview.hidden=true;
  const manualStatus=el('p');manualStatus.setAttribute('role','status');
  let checkedUrl='';
  const saveManual=btn('Als Profilbild übernehmen','Use as profile image',()=>act(async()=>{
   if(!checkedUrl||checkedUrl!==sourceUrl(manual.value))throw Error(t('Bitte zuerst die Bildvorschau prüfen.','Preview the image first.'));
   await api('guided_feedback',{id:candidate.id,kind:'manualImage',url:checkedUrl,approved:approve.checked});await refresh();
  }));saveManual.disabled=true;
  const checkManual=btn('Bildvorschau anzeigen','Preview image',()=>{
   const url=sourceUrl(manual.value);checkedUrl='';saveManual.disabled=true;manualPreview.hidden=true;
   if(!url){manualStatus.textContent=t('Bitte einen gültigen HTTPS-Bildlink eingeben.','Enter a valid HTTPS image URL.');return;}
   manualStatus.textContent=t('Bild wird geladen …','Loading image …');
   manualPreview.onload=()=>{if(sourceUrl(manual.value)!==url)return;const ok=manualPreview.naturalWidth>=16&&manualPreview.naturalHeight>=16;checkedUrl=ok?url:'';manualPreview.hidden=!ok;saveManual.disabled=!ok;manualStatus.textContent=ok?t('Bildvorschau bereit.','Image preview ready.'):t('Bild zu klein.','Image is too small.');};
   manualPreview.onerror=()=>{checkedUrl='';manualPreview.hidden=true;saveManual.disabled=true;manualStatus.textContent=t('Bild konnte nicht geladen werden.','Image could not be loaded.');};
   manualPreview.src=url;
  });
  manual.addEventListener('input',()=>{checkedUrl='';saveManual.disabled=true;manualPreview.hidden=true;manualPreview.removeAttribute('src');});
  box.append(selectable('Profilbild per URL hinzufügen','Add profile image by URL',manual),checkManual,manualPreview,manualStatus,saveManual);

  for(const option of images){
   const card=el('div'),image=el('img');image.alt='';image.loading='lazy';image.referrerPolicy='no-referrer';image.src=option.url;
   card.className='guided-image';image.onerror=()=>{image.hidden=true;use.disabled=true;card.append(p('Bild lädt nicht.','Image failed to load.'));};
   const use=btn(review.image===option.url?'Bildauswahl speichern':'Bild auswählen',review.image===option.url?'Save image selection':'Choose image',()=>act(async()=>{
    await api('guided_feedback',{id:candidate.id,kind:'image',url:option.url,approved:approve.checked});await refresh();
   }));
   card.append(image,link(t(...(imageKinds[option.kind]||imageKinds.logo)),option.source),use,btn('Verwerfen','Reject',()=>act(async()=>{
    await api('guided_feedback',{id:candidate.id,kind:'rejectImage',url:option.url});await refresh();
   })));
   pictureControls.append(card);
  }
  if(!images.length)pictureControls.append(p('Noch kein zugeordnetes Bild.','No matching image yet.'));
  if(review.image)box.append(review.imageApproved?p('Zur öffentlichen Verwendung freigegeben.','Approved for public use.')
   :p('Bild dient nur der internen Prüfung.','Image is for internal review.'));
  box.append(btn('Bild neu suchen','Find another image',()=>act(async()=>{
   const finding=await api('guided_images',{id:candidate.id});await refresh();
   progress.textContent=t(finding.count+' Bildvorschläge geprüft.',finding.count+' image suggestions checked.');
  })));
  const edit=el('fieldset');edit.append(text(el('legend'),'Kategorie korrigieren','Correct category'));
  const values=new Map();
  for(const [key,labels] of Object.entries(categoryNames)){
   const label=el('label');label.className='guided-check';
   const checkbox=Object.assign(el('input'),{type:'checkbox',checked:(review.categories||d.categories||[]).includes(key)});
   values.set(key,checkbox);label.append(checkbox,text(el('span'),...labels));edit.append(label);
  }
  edit.append(btn('Kategorie speichern','Save category',()=>act(async()=>{
   await api('guided_feedback',{id:candidate.id,kind:'category',categories:[...values].filter(([,box])=>box.checked).map(([key])=>key)});
   await refresh();
  })));
  box.append(edit);
  return box;
 }
 function reset(){
  epoch++;running=false;run=null;overview={presets:[],runs:[]};formProfile='';offset=0;
  cards.replaceChildren();presets.open=false;presetSelect.replaceChildren();runSelect.replaceChildren();
  form.reset();fill({});planText.replaceChildren();planText.hidden=true;results.hidden=true;updateButtons();
 }
 updateButtons();
 return {updateButtons,reset,reviewTools,profileTools,snapshotTools,setSource,scanKnown:urls=>execute({urls,usePreset:false})};
}
