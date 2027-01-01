import {csv,parseCsv,publicUrl,sourceFavicon} from '../supabase/functions/wishlist-discovery/model.mjs';
import {mountGuidedFinder} from './wishlist-guided.mjs?v=5';
import {fundQuality,previewTargets} from '../supabase/functions/wishlist-discovery/guided-model.mjs';
import {fundScore} from '../supabase/functions/wishlist-discovery/finder-quality.mjs';
import {applyAdminLocale} from '../shared/toolya/i18n/admin-dom.mjs';
import {adminDate,adminNumber,createAdminPresentation} from '../shared/toolya/i18n/admin-format.mjs';
const presentation=createAdminPresentation(document);
const embedded=new URLSearchParams(location.search).get('embedded')==='1';
if(embedded)document.body.dataset.embedded='true';

document.addEventListener('toolya:admin-locale-change',()=>presentation.refresh(currentAdminLocale()));
const $=id=>document.getElementById(id),base='https://yheogmeaosuigyaxkwth.supabase.co',key='sb_publishable_PK20oOPzG3AB-bd95Ji9Tg_C-MIUgyv';
const client=(window.toolyaAuth?window.toolyaAuth.get(base,key):window.supabase?.createClient(base,key)),selected=new Map();let rows=[],offset=0,busy=false,configured=false,quotaRemaining=900;
const PAGE_SIZE=25;
let qualityView='all',fundQuery='';
const t=(de,en)=>currentAdminLocale()==='en'?en:de;
const visibleRows=()=>rows.filter(r=>($('filter').value==='all'?r.status!=='dismissed':r.status===$('filter').value)&&(qualityView==='ready'?fundQuality(r).ready:qualityView==='review'?r.status==='new'&&!fundQuality(r).ready:true));
const missingImages=new Set();
const labels={new:'Neu · bitte prüfen',published:'Veröffentlicht',duplicate:'Bereits vorhanden',dismissed:'Ausgeblendet'};
async function api(action,body={}){if(!client)throw Error('Anmeldung konnte nicht geladen werden.');const {data:{session},error}=await (globalThis.toolyaAuth?.forClient(client) || client.auth).getSession();if(error||!session)throw Error('Bitte zuerst im Toolya-Dashboard anmelden.');const response=await fetch(base+'/functions/v1/wishlist-discovery',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:key,'Content-Type':'application/json'},body:JSON.stringify({action,...body})});const payload=await response.json().catch(()=>({}));if(response.status===401||response.status===403){guided.reset();missingImages.clear();selected.clear();rows=[];$('managedProfiles').replaceChildren();$('finder').hidden=true;$('state').hidden=false;$('state').textContent='Zugriff verweigert. Bitte mit dem Administratorkonto anmelden.'}if(!response.ok)throw Error(payload.error||'Dienst nicht erreichbar (HTTP '+response.status+').');return payload}
function mascot(){try{return JSON.parse(localStorage.getItem('helferlein-toolya-preferences-v1')||'{}').character==='purple'?'purple':'turquoise'}catch{return 'turquoise'}}
const fallback=()=>new URL('../assets/toolya/originals/toolya_wishlist_'+mascot()+'_welcome_1024.png',import.meta.url).href;
function el(tag,value){const e=document.createElement(tag);if(value)e.textContent=value;return e}
function elUI(tag,label){const node=el(tag,label);node.setAttribute('data-admin-copy','');return node}
function privateCopy(tag,value){const node=el(tag,value);node.setAttribute('data-private','');return node}
function currentAdminLocale(){
 const active=globalThis.__toolyaAdminLocale;if(active==='de'||active==='en')return active;
 const query=new URLSearchParams(location.search).get('lang');
 if(query==='de'||query==='en')return query;
 try{return localStorage.getItem('toolya-locale-v1')==='en'?'en':'de'}catch{return 'de'}
}
function link(label,url,sponsored=false){const a=elUI('a',label);a.href=publicUrl(url)||'#';a.target='_blank';a.rel='noopener noreferrer'+(sponsored?' sponsored':'');return a}
function count(){const visibleNew=visibleRows().filter(r=>r.status==='new').length;const summary=selected.size+' von '+visibleNew+' sichtbaren neuen Wunschlisten ausgewählt';$('selection').textContent=busy?summary+' · Suche oder Aktion läuft. Bitte zuerst Suche stoppen.':selected.size?summary+' · Bereit zum Veröffentlichen.':summary+' · Bitte zuerst die Checkboxen markieren oder „Alle neuen dieser Seite auswählen“ wählen.';$('publish').disabled=$('dismiss').disabled=$('fillImages').disabled=busy;$('csv').disabled=$('json').disabled=selected.size===0}
function render(){guided.updateButtons();const host=$('rows');host.replaceChildren();const shown=visibleRows();for(const r of shown){const article=el('article');article.className='finder-row';const c=el('input');c.setAttribute('data-admin-aria-prefix','Auswählen:');c.type='checkbox';c.disabled=r.status!=='new'||busy;c.checked=selected.has(r.id);c.setAttribute('aria-label','Auswählen: '+r.name);c.onchange=()=>{c.checked?selected.set(r.id,r):selected.delete(r.id);count()};const img=el('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';const review=r.finder_review||{},details=r.finder_details||{};const options=[...new Set([review.image,...(review.extraImages||[]).map(x=>x.url),...(details.imageOptions||[]).map(x=>x.url),r.logo_url,(details.resultSource?'':sourceFavicon(r.source_url))])].filter(url=>publicUrl(url)&&!(review.rejectedImages||[]).includes(url));let imageIndex=0;
 const showImage=()=>{const image=options[imageIndex++];if(!image){img.onerror=null;img.onload=null;img.src=fallback();img.alt='Platzhalter';if(r.status==='new')missingImages.add(r.id);return}img.src=image;};img.onerror=showImage;img.onload=()=>{if(img.naturalWidth<16||img.naturalHeight<16)showImage();else missingImages.delete(r.id);};showImage();const info=el('div');info.className='finder-info';info.append(el('h3',r.name),Object.hasOwn(labels,r.status)?elUI('p',labels[r.status]):el('p',r.status));info.append(link('Quelle ↗',r.source_url),link('Amazon-Wunschliste ↗',r.wishlist_url,true));if(r.email){const contact=el('p');info.append(presentation.bind(contact,lang=>{contact.textContent=(lang==='en'?'Contact (admin only): ':'Kontakt (nur Admin): ')+r.email},currentAdminLocale()));}const foundDate=el('p');info.append(presentation.bind(foundDate,lang=>{foundDate.textContent=[r.country,adminDate(r.found_at,lang)].filter(Boolean).join(' · ')},currentAdminLocale()));const reviewSummary=el('div');reviewSummary.className='finder-quality';const quality=fundQuality(r);
 const ranking=fundScore(r),rank=el('span',({high:t('Gut belegt','Well verified'),medium:t('Teilweise belegt','Partly verified'),low:t('Wenig belegt','Little evidence')})[ranking.level]+' · '+ranking.score+'/100');
 rank.className='finder-check-note';reviewSummary.append(rank);
 const checks=[
  [quality.reachable,t('Öffentlich erreichbar','Publicly reachable'),details.health==='unavailable'?t('Liste nicht erreichbar','List unavailable'):t('Erreichbarkeit prüfen','Check public access')],
  [quality.identity,t('Profilquelle vorhanden','Profile source available'),t('Zuordnung prüfen','Check identity')],
  [quality.image,t('Bildvorschlag vorhanden','Image suggestion available'),t('Bild fehlt','No image')],
  [quality.country,quality.countryInferred?t('Land aus Domain','Country inferred from domain'):t('Land vorhanden','Country available'),t('Land fehlt','Country missing')]
 ];
 for(const [ok,yes,no] of checks){const label=el('span',(ok?'✓ ':'· ')+(ok?yes:no));label.className=ok?'finder-check-ok':'finder-check-note';reviewSummary.append(label);}
 info.append(reviewSummary);
 if(r.status==='new'){
  info.append(el('p',quality.ready?t('Bereit zur manuellen Veröffentlichung','Ready for manual publication'):t('Noch zu prüfen','Review required')));
  info.append(guided.profileTools(r),guided.reviewTools(r));
 }
 if(['new','published'].includes(r.status)){
  const favorite=el('button',review.favorite?t('Favorit entfernen','Remove favorite'):t('Als Favorit merken','Mark as favorite'));
  favorite.type='button';favorite.disabled=busy;favorite.setAttribute('aria-pressed',String(review.favorite===true));
  favorite.onclick=()=>guarded('result',async()=>{await api('guided_feedback',{id:r.id,kind:'favorite',value:!review.favorite});await load()});
  const healthCheck=el('button',t('Wunschliste prüfen','Check wishlist'));healthCheck.type='button';healthCheck.disabled=busy;
  healthCheck.onclick=()=>guarded('result',async()=>{await api('guided_health',{id:r.id});await load()});
  info.append(favorite,healthCheck,guided.snapshotTools(r));
  const home=previewTargets(r).find(x=>x.kind==='homepage');
  if(home){const homepage=el('a',t('Homepage ansehen ↗','Open homepage ↗'));homepage.href=home.url;homepage.target='_blank';homepage.rel='noopener noreferrer';info.append(homepage);}
  const related=el('details');const relatedSummary=el('summary',t('Weitere Listen desselben Profils prüfen','Check other lists of the same profile'));related.append(relatedSummary);
  let relatedLoaded=false;
  related.addEventListener('toggle',async()=>{if(!related.open||relatedLoaded)return;relatedLoaded=true;try{
   const result=await api('guided_related',{id:r.id});
   if(!result.rows?.length){related.append(el('p',t('Keine weiteren eindeutig zugeordneten Listen.','No other clearly associated lists.')));return;}
   for(const item of result.rows){const line=el('p');line.append(el('span',item.name+' · '),link('Amazon-Wunschliste ↗',item.wishlist_url,true));related.append(line);}
  }catch(error){relatedLoaded=false;related.append(el('p',error.message));}});
  info.append(related);
 }
 if(r.status==='new'){
  const block=el('button',t('Quelle künftig sperren','Block future results from source'));block.type='button';block.disabled=busy;
  block.onclick=()=>guarded('result',async()=>{if(!confirm(t('Diese Domain und ihre Unterdomains künftig ausschließen?','Exclude this domain and its subdomains from future searches?')))return;await api('guided_source_set',{hostname:r.source_url,blocked:true});$('result').textContent=t('Quelle gesperrt. Bestehende Funde bleiben erhalten.','Source blocked. Existing findings are retained.');});
  info.append(block);
 }if(r.status==='new'||r.status==='duplicate'){
  const hide=elUI('button','Ausblenden');hide.type='button';hide.className='finder-hide';
  hide.disabled=busy;hide.setAttribute('data-admin-aria-prefix','Fund ausblenden:');hide.setAttribute('aria-label','Fund ausblenden: '+r.name);
  hide.onclick=()=>guarded('result',async()=>{
    await api('dismiss',{ids:[r.id]});selected.delete(r.id);await load();
    $('result').textContent='Fund ausgeblendet. Er erscheint nur noch unter dem Status „Ausgeblendet“.';
  });
  info.append(hide);
 }if(r.status==='dismissed'){
  const restore=elUI('button','Wieder anzeigen');restore.type='button';restore.disabled=busy;
  restore.setAttribute('data-admin-aria-prefix','Fund wieder anzeigen:');restore.setAttribute('aria-label','Fund wieder anzeigen: '+r.name);
  restore.onclick=()=>guarded('result',async()=>{
    await api('restore',{id:r.id});await load();
    $('result').textContent='Fund wieder zu den neuen Funden verschoben.';
  });
  info.append(restore);
 }if(r.status==='published'){const withdraw=elUI('button','Veröffentlichung zurücknehmen');withdraw.onclick=()=>{if(!window.confirm('Diese öffentliche Wunschliste wirklich zurücknehmen? Änderungen am Eintrag werden aus Sicherheitsgründen nicht überschrieben.'))return;guarded('result',async()=>{await api('withdraw',{id:r.id});await load();$('result').textContent='Veröffentlichung zurückgenommen.'})};info.append(withdraw)}article.append(c,img,info);host.append(article)}if(!shown.length)host.append(elUI('p','Keine Funde mit diesem Status auf dieser Seite.'));$('previous').disabled=offset===0||busy;$('next').disabled=rows.length<PAGE_SIZE||busy;$('pageLabel').textContent='Seite '+(offset/PAGE_SIZE+1);count();
 // Localize new app-owned controls without reloading private records or
 // issuing a query, changing a form draft, or writing to the cloud.
 applyAdminLocale(document,currentAdminLocale());}
async function load(){const result=await api('list',{offset,status:$('filter').value,limit:PAGE_SIZE,query:fundQuery,favorite:qualityView==='favorite'});rows=result.rows;configured=result.configured;quotaRemaining=result.quota?.remaining??0;for(const r of rows){if(r.status!=='new')selected.delete(r.id);else if(selected.has(r.id))selected.set(r.id,r)};$('configuration').textContent=result.configured?'Tavily eingerichtet · '+quotaRemaining+' von 900 kostenlosen Basic-Credits im aktuellen UTC-Monat verbleiben.':'Tavily-Suche noch nicht eingerichtet. CSV-/JSON-Import und Prüfung bekannter Quellseiten sind bereits verfügbar.';const h=result.health||{};$('healthStatus').textContent='Linkprüfung: '+(h.total||0)+' erfasst · '+(h.http_reachable||0)+' HTTP-erreichbar · '+(h.review||0)+' zur manuellen Prüfung · '+(h.unknown||0)+' unklar · '+(h.not_checked||0)+' noch nicht geprüft. Nur technische Statusinformationen; keine automatische Löschung.';const healthReview=$('healthReview');healthReview.replaceChildren();const alerts=Array.isArray(result.healthReview)?result.healthReview:[];if(alerts.length){healthReview.append(elUI('h3','Manuell zu prüfende Links (HTTP 404/410)'));for(const item of alerts){if(!/^[0-9a-f-]{36}$/i.test(item.profile_id||''))continue;const p=el('p');const a=privateCopy('a');presentation.bind(a,lang=>{a.textContent=(item.name||(lang==='en'?'Public entry':'Öffentlicher Eintrag'))+' · HTTP '+item.http_status+(lang==='en'?' · View details':' · Details ansehen')},currentAdminLocale());a.href=new URL('../tools/wishes/public.html?profile='+encodeURIComponent(item.profile_id)+'#selectedProfile',import.meta.url).href;a.target='_blank';a.rel='noopener noreferrer';p.append(a);healthReview.append(p)}}render()}
async function guarded(target,work){if(busy)return;busy=true;count();try{await work()}catch(e){$(target).textContent=e.message}finally{busy=false;if(!directoryView)render();else applyAdminLocale(document,currentAdminLocale())}}
$('configureForm').onsubmit=e=>{e.preventDefault();guarded('configuration',async()=>{try{await api('configure',{key:$('apiKey').value});await load()}finally{$('apiKey').value=''}})};
const guided=mountGuidedFinder({root:$('guidedFinder'),api,lang:currentAdminLocale,presentation,progress:$('progress'),
 canSearch:()=>configured&&quotaRemaining>0,isBusy:()=>busy,withAction:work=>guarded('progress',work),
 refreshCandidates:load,queueReview:candidate=>{
  selected.set(candidate.id,candidate);count();$('selection').scrollIntoView({block:'center'});
 }});
$('crawlForm').onsubmit=e=>{e.preventDefault();const urls=$('sourceUrls').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(urls.length>3){$('progress').textContent='Maximal drei Quellseiten pro Durchlauf.';return;}guided.scanKnown(urls);};
$('fillImages').onclick=()=>guarded('result',async()=>{
 const batch=rows.filter(r=>r.status==='new'&&(missingImages.has(r.id)||!r.logo_url&&!r.finder_review?.image&&!r.finder_details?.imageOptions?.length)).slice(0,8);
 if(!batch.length){$('result').textContent='Auf dieser Seite fehlen keine erkennbaren Bilder.';return;}
 let found=0,failed=0;
 for(const row of batch){
  try{const response=await api('guided_images',{id:row.id});if(response.count)found++;}
  catch(error){if($('finder').hidden)throw error;failed++;}
 }
 await load();$('result').textContent=found+' von '+batch.length+' Funden mit Bildvorschlägen'+(failed?' · '+failed+' Quellen nicht lesbar.':'.');
});
$('upload').onclick=()=>guarded('fileStatus',async()=>{const file=$('file').files[0];if(!file)throw Error('Bitte eine Datei auswählen.');if(file.size>1500000)throw Error('Maximal 1,5 MB pro Datei.');const text=await file.text();const entries=file.name.toLowerCase().endsWith('.json')?JSON.parse(text):parseCsv(text);if(!Array.isArray(entries)||!entries.length)throw Error('Keine Einträge gefunden.');let added=0,duplicates=0;for(let i=0;i<entries.length;i+=200){$('fileStatus').textContent='Lese Einträge '+(i+1)+' bis '+Math.min(i+200,entries.length)+' …';try{const result=await api('stage',{rows:entries.slice(i,i+200)});added+=result.added;duplicates+=result.duplicates}catch(e){throw Error(added+' bereits gespeichert. Rest nicht eingelesen: '+e.message)}}$('fileStatus').textContent=added+' neue Einträge gespeichert; '+duplicates+' doppelte Einträge übersprungen.';offset=0;await load()});
$('filter').onchange=()=>{offset=0;selected.clear();qualityView='all';$('qualityView').value='all';guarded('result',load)};
$('qualityView').onchange=()=>{offset=0;selected.clear();qualityView=$('qualityView').value;if(qualityView!=='all')$('filter').value=qualityView==='favorite'?'all':'new';guarded('result',load)};
$('fundSearch').onsubmit=e=>{e.preventDefault();offset=0;selected.clear();fundQuery=$('fundQuery').value.trim();guarded('result',load)};
$('fillDetails').onclick=()=>guarded('result',async()=>{const batch=visibleRows().filter(r=>r.status==='new'&&(!r.country||!r.finder_review?.description&&!r.finder_details?.description||!r.finder_details?.homepage)).slice(0,5);let done=0;for(const row of batch){try{await api('guided_enrich',{id:row.id});done++;}catch(error){if($('finder').hidden)throw error;}}await load();$('result').textContent=done+' von '+batch.length+' Funden ergänzt.';});$('refreshRows').onclick=()=>guarded('result',load);$('previous').onclick=()=>guarded('result',async()=>{offset=Math.max(0,offset-PAGE_SIZE);await load()});$('next').onclick=()=>guarded('result',async()=>{offset+=PAGE_SIZE;await load()});$('selectAll').onclick=()=>{for(const r of visibleRows())if(r.status==='new')selected.set(r.id,r);render()};$('clearAll').onclick=()=>{selected.clear();render()};
$('publish').onclick=()=>{if(busy){$('result').textContent='Bitte zuerst die laufende Suche stoppen und das Ende des aktuellen Suchschritts abwarten.';return}if(selected.size===0){$('result').textContent='Noch keine Wunschlisten ausgewählt. Markiere die Checkboxen bei den neuen Funden oder klicke auf „Alle neuen dieser Seite auswählen“.';$('selection').scrollIntoView({behavior:'smooth',block:'center'});return}guarded('result',async()=>{let n=0,d=0;const candidates=[...selected.values()];if(!window.confirm('Hast du für alle '+candidates.length+' ausgewählten Funde die öffentliche Amazon-Liste und die korrekte Namens-/Organisationszuordnung anhand der Quelle geprüft?\n\nEine Quellseiten-Überschrift beweist allein nicht, wem die Amazon-Liste gehört. Ungeprüfte Einträge bitte nicht veröffentlichen.')){$('result').textContent='Veröffentlichung abgebrochen. Bitte Namen, Quellen und Amazon-Links einzeln prüfen.';return}const ids=[...selected.keys()];$('result').textContent='Veröffentlichung wird geprüft …';for(let i=0;i<ids.length;i+=200){const result=await api('publish',{ids:ids.slice(i,i+200)});n+=result.published||0;d+=result.duplicates||0;for(const id of ids.slice(i,i+200))selected.delete(id)}await load();$('result').textContent=n+' Wunschlisten veröffentlicht; '+d+' bereits vorhandene übersprungen.'+(n>0?' Öffentliche Wunschlisten-Seite öffnen, um die Einträge zu sehen.':d===0?' Keine Einträge veröffentlicht. Bitte Finderstatus prüfen.':'')})};
$('dismiss').onclick=()=>{if(selected.size===0){$('result').textContent='Bitte zuerst mindestens einen neuen Fund auswählen.';return}guarded('result',async()=>{const ids=[...selected.keys()];for(let i=0;i<ids.length;i+=200){await api('dismiss',{ids:ids.slice(i,i+200)});for(const id of ids.slice(i,i+200))selected.delete(id)}await load()})};
function download(kind){const values=[...selected.values()];const fields=['name','type','logo_url','wishlist_url','email','source_url','country','found_at','status'];const clean=values.map(r=>Object.fromEntries(fields.map(f=>[f,r[f]||''])));const blob=new Blob([kind==='csv'?csv(clean):JSON.stringify(clean,null,2)],{type:kind==='csv'?'text/csv;charset=utf-8':'application/json'});const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='toolya-wunschlisten.'+kind;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}$('csv').onclick=()=>download('csv');$('json').onclick=()=>download('json');

client?.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){guided.reset();missingImages.clear();rows=[];selected.clear();$('rows').replaceChildren();$('managedProfiles').replaceChildren();$('finder').hidden=true;$('state').hidden=false;$('state').textContent='Bitte mit dem Administratorkonto anmelden.'}});

const directoryView=['profiles','lists'].includes(new URLSearchParams(location.search).get('view'))?new URLSearchParams(location.search).get('view'):null;
let directoryOffset=0;
async function directoryAdmin(){
 const host=$('managedProfiles');host.replaceChildren();
 const {profiles}=await api('directory_admin_list',{offset:directoryOffset,query:$('directoryQuery').value.trim(),view:directoryView});
 const action=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=()=>guarded('managedStatus',fn);return b};
 if(!profiles.length)host.append(el('p','Keine Einträge gefunden.'));
 for(const p of profiles){
  const box=el('details'),summary=privateCopy('summary'),profileId=privateCopy('p');
  if(directoryView==='lists'){for(const l of p.wishlist_directory_lists||[]){const d=el('details');d.append(privateCopy('summary',l.name+' · '+p.display_name),link('Amazon-Wunschliste ↗',l.url,true),action('Liste löschen',async()=>{if(!confirm('Diese Liste endgültig löschen?'))return;await api('directory_admin_list_delete',{id:l.id,profile_id:p.id});await directoryAdmin();$('managedStatus').textContent='Liste gelöscht.'}));host.append(d)}continue;}
  box.append(presentation.bind(summary,lang=>{const n=p.wishlist_directory_lists?.length||0;summary.textContent=p.display_name+' · '+adminNumber(n,lang)+(lang==='en'?(n===1?' list':' lists'):(n===1?' Liste':' Listen'))},currentAdminLocale()),presentation.bind(profileId,lang=>{profileId.textContent=(lang==='en'?'Profile ID: ':'Profil-ID: ')+p.id},currentAdminLocale()));
  const open=el('a','Öffentliches Profil ansehen');open.href=new URL('../tools/wishes/public.html?profile='+encodeURIComponent(p.id),import.meta.url).href;open.target='_blank';open.rel='noopener noreferrer';box.append(open);
  box.append(action('Profil endgültig löschen',async()=>{if(!confirm('Profil samt Listen endgültig löschen?'))return;await api('directory_admin_delete',{id:p.id});await directoryAdmin();$('managedStatus').textContent='Profil gelöscht.'}));host.append(box);
 }
 const previous=action('Vorherige Profile',async()=>{directoryOffset=Math.max(0,directoryOffset-100);await directoryAdmin()}),next=action('Weitere Profile',async()=>{if(profiles.length===100){directoryOffset+=100;await directoryAdmin()}});previous.disabled=directoryOffset===0;next.disabled=profiles.length<100;host.append(previous,next);
 host.append(action('Änderungsverlauf anzeigen',async()=>{const {rows}=await api('directory_admin_audit');const log=el('div');log.append(el('h3','Letzte 100 Admin-Aktionen'));for(const r of rows){const entry=privateCopy('p');log.append(presentation.bind(entry,lang=>{entry.textContent=adminDate(r.created_at,lang)+' · '+new Intl.DateTimeFormat(lang==='en'?'en-GB':'de-DE',{timeStyle:'short'}).format(new Date(r.created_at))+' · '+r.action+' · '+r.entity_id},currentAdminLocale()))}host.append(log)}));
}
$('openManaged').onclick=()=>guarded('managedStatus',directoryAdmin);
$('directorySearch').onsubmit=e=>{e.preventDefault();directoryOffset=0;guarded('managedStatus',directoryAdmin)};
if(directoryView){$('directoryManagement').hidden=false;for(const node of $('finder').children){if(!node.matches('.amazon-admin-nav,#directoryManagement'))node.hidden=true;}const title=directoryView==='profiles'?'Profile':'Listen';document.querySelector('main h1').textContent='Amazon · '+title;document.querySelector('main .intro').textContent='Eigenständige Wunschlisten verwalten.';$('admin-managed').textContent=title;}
for(const a of document.querySelectorAll('.amazon-admin-nav a')){if(new URL(a.href).searchParams.get('view')===directoryView)a.setAttribute('aria-current','page');}
try{if(directoryView)await directoryAdmin();else await load();$('finder').hidden=false;$('state').hidden=true}catch(e){$('state').textContent=e.message}
