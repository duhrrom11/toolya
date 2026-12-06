// Private read-only connector snapshots, not direct provider integrations.
import {isoDay} from './operator-social-analytics.mjs';
const networks=['facebook','instagram','tiktok','youtube'];
const validStatus=(v,allowed)=>{if(!allowed.includes(v))throw Error('Invalid provider status');return v;};
const integer=(n,max)=>{if(!Number.isSafeInteger(n)||n<0||n>max)throw Error('Invalid count');return n;};
const text=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw Error('Invalid text');return v;};
const list=(v,max)=>{if(!Array.isArray(v)||v.length>max)throw Error('Invalid list');return v;};
export function validateProviderFeed(v){
 if(!v||v.format!=='toolya-provider-feed-v1'||!isoDay(v.generatedDate))throw Error('Invalid provider feed');
 const b=v.bestTimes;
 if(!b||b.timezone!=='Europe/Berlin'||!isoDay(b.from)||!isoDay(b.to)||b.from>b.to||Date.parse(b.to)-Date.parse(b.from)>6*86400000||!b.networks||Object.keys(b.networks).length!==4)throw Error('Invalid time window');
 const times=Object.fromEntries(networks.map(n=>{
  const data=b.networks[n],status=validStatus(data?.status,['ok','no_positive_scores','unavailable']);
  const rows=list(data.rows,20).map(r=>{const day=integer(r?.day,7),hour=integer(r?.hour,23),score=r?.score;if(day<1||typeof score!=='number'||!Number.isFinite(score)||score<=0||score>1000000)throw Error('Invalid score');return {day,hour,score};});
  if(new Set(rows.map(r=>r.day+':'+r.hour)).size!==rows.length||(status==='ok')!==!!rows.length)throw Error('Invalid time scores');
  return [n,{status,rows:rows.sort((a,b)=>b.score-a.score)}];
 }));
 const functions=list(v.supabase?.functions,100).map(f=>{const name=text(f?.name,80);if(!/^[a-z0-9-]+$/.test(name))throw Error('Invalid function name');return {name,status:validStatus(f.status,['ACTIVE','INACTIVE','THROTTLED','UNKNOWN','REMOVED']),version:integer(f.version,1000000)};});
 if(new Set(functions.map(f=>f.name)).size!==functions.length)throw Error('Duplicate function');
 const seoStatus=validStatus(v.openseo?.status,['ok','unavailable']),savedCount=v.openseo.savedCount===null?null:integer(v.openseo.savedCount,1000000);
 if(seoStatus==='unavailable'&&savedCount!==null)throw Error('Unexpected keyword count');
 const keywords=list(v.openseo.keywords??[],100).map(k=>text(k,200));
 const audits=list(v.openseo.audits??[],10).map(a=>{const status=text(a?.status,50),pagesCrawled=a.pagesCrawled===null?null:integer(a.pagesCrawled,10000000),completedDate=a.completedDate===null?null:isoDay(a.completedDate);if(a.completedDate!==null&&!completedDate)throw Error('Invalid audit date');return {status,pagesCrawled,completedDate};});
 if((seoStatus!=='ok'&&(keywords.length||audits.length))||(savedCount!==null&&keywords.length>savedCount))throw Error('Unexpected SEO inventory');
 const driveStatus=validStatus(v.drive?.status,['ok','unavailable']),items=list(v.drive.items,30).map(f=>({name:text(f?.name,160),type:validStatus(f.type,['file','folder'])}));
 if(driveStatus!=='ok'&&items.length)throw Error('Unexpected inventory');
 const amplitude=validStatus(v.amplitude?.status,['no_matching_content','unavailable']);
 const ahrefs=validStatus(v.ahrefs?.status,['ok','unavailable']),rating=v.ahrefs.rating;
 if(ahrefs==='ok'?(typeof rating!=='number'||!Number.isFinite(rating)||rating<0||rating>100):rating!==null)throw Error('Invalid domain rating');
 return {format:v.format,generatedDate:v.generatedDate,bestTimes:{timezone:b.timezone,from:b.from,to:b.to,networks:times},supabase:{functions},openseo:{status:seoStatus,savedCount,keywords,audits},drive:{status:driveStatus,items},amplitude:{status:amplitude},ahrefs:{status:ahrefs,rating}};
}
export function renderProviderFeed(ctx){
 const {active,provider,providerStatus,en,card,el,note,button,link,onReload,busy}=ctx;
 const t=(de,english)=>en?english:de;
 if(!['social','connections','development','security','seo','competition','creative','knowledge','tools','impact','newsletter'].includes(active))return;
 const c=card(t('Verbundene Dienste · private Momentaufnahme','Connected services · private snapshot'));
 note(c,t('Aus vorhandenen ChatGPT-Verbindungen; kein direkter Live-Abruf beim Anbieter, keine neue API oder Kostenfreigabe.','From existing ChatGPT connections; not a direct provider live request, no new API or cost approval.'));
 const reload=button(t('Gespeicherten Bericht laden','Load saved report'),onReload);reload.disabled=busy;c.append(reload);
 if(!provider){note(c,providerStatus||t('Noch kein gespeicherter Bericht.','No saved report yet.'));return;}
 note(c,t('Stand: ','As of: ')+provider.generatedDate);
 const block=name=>{const d=el('details','operator-details');d.open=true;d.append(el('summary','',name));c.append(d);return d;};
 if(['social','connections'].includes(active)){
  const d=block(t('Metricool · beste Veröffentlichungszeiten','Metricool · best posting times'));
  note(d,provider.bestTimes.from+' – '+provider.bestTimes.to+' · '+provider.bestTimes.timezone);
  note(d,t('Anbieter-Score, keine vorhergesagte Reichweite; Tagnummer 1 = Montag, 7 = Sonntag.','Provider score, not predicted reach; day number 1 = Monday, 7 = Sunday.'));
  for(const n of networks){const sub=el('details','operator-details'),r=provider.bestTimes.networks[n];sub.append(el('summary','',n+' · '+r.rows.length));
   if(r.status!=='ok')note(sub,r.status==='no_positive_scores'?t('Keine positiven Empfehlungen im Abruf.','No positive recommendations returned.'):t('Nicht verfügbar.','Unavailable.'));
   for(const row of r.rows)note(sub,t('Wochentag ','Weekday ')+row.day+' · '+String(row.hour).padStart(2,'0')+':00 · '+row.score.toLocaleString(en?'en':'de'));d.append(sub);
  }note(d,t('Pinterest, Threads und Bluesky nicht vom Bestzeiten-Connector unterstützt.','Pinterest, Threads and Bluesky are not supported by the best-time connector.'));
 }
 if(['connections','development','security'].includes(active)){
  const d=block(t('Supabase · Funktionsinventar','Supabase · function inventory'));
  note(d,t('Verwaltungsstatus zum Abrufzeitpunkt; ACTIVE bedeutet nicht, dass die Funktion im Betrieb fehlerfrei ist.','Management status at retrieval time; ACTIVE does not prove runtime health.'));
  for(const f of provider.supabase.functions)note(d,f.name+' · '+f.status+' · v'+f.version);
  note(d,t('Healthchecks: unabhängiger Providerstatus nicht bestätigt.','Healthchecks: independent provider status not confirmed.'));
 }
 if(['connections','seo','competition','impact'].includes(active)){
  const d=block('OpenSEO');note(d,t('Gespeicherte Keywords (kein neuer kostenpflichtiger Scan): ','Saved keywords (no new paid scan): ')+(provider.openseo.savedCount??'—'));const kw=el('details','operator-details');kw.append(el('summary','',t('Gespeicherte Suchbegriffe','Saved search terms')+' · '+provider.openseo.keywords.length));for(const k of provider.openseo.keywords)note(kw,k);d.append(kw);const au=el('details','operator-details');au.append(el('summary','',t('Vorhandene Audits','Existing audits')+' · '+provider.openseo.audits.length));for(const a of provider.openseo.audits)note(au,(a.completedDate||'—')+' · '+a.status+' · '+(a.pagesCrawled??'—')+t(' gecrawlte Seiten',' crawled pages'));d.append(au,link('OpenSEO','https://app.openseo.so/'));
  const a=block('Ahrefs');note(a,provider.ahrefs.rating===null?'—':provider.ahrefs.rating.toLocaleString(en?'en':'de')+' / 100');a.append(el('span','','Domain Rating by '),link('Ahrefs','https://ahrefs.com/'));note(a,t('Kein Backlink- oder Keyword-Export enthalten.','No backlink or keyword export included.'));
 }
 if(['connections','creative','knowledge'].includes(active)){
  const d=block(t('Google Drive · Medieninventar','Google Drive · media inventory'));
  note(d,t('Begrenzte Liste privater Medien und Unterordner im bestätigten Toolya-Produktionsordner. Keine Dateien oder Freigaben verändert.','Limited inventory of private media and subfolders in the verified Toolya production folder. No files or sharing changed.'));
  for(const item of provider.drive.items)note(d,item.type+' · '+item.name);
  d.append(link(t('Drive öffnen','Open Drive'),'https://drive.google.com/'));
 }
 if(['connections','tools','impact'].includes(active)){const d=block('Amplitude');note(d,provider.amplitude.status==='no_matching_content'?t('Kein Toolya-Projekt und kein passender Chart gefunden. Keine Ereignisstatistik bestätigt.','No Toolya project or matching chart found. No event statistics confirmed.'):t('Nicht verfügbar.','Unavailable.'));}
 if(['connections','newsletter'].includes(active)){const d=block('Brevo');note(d,t('Kein bestätigter Statistikzugang; kein Versand und kein Schlüssel im Browser.','No confirmed analytics access; no sending and no browser key.'));}
}
