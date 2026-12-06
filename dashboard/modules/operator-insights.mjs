// Private offline utilities. No provider requests, no tracking changes, no automatic publication.
import {summarizeEvolution,isoDay} from './operator-social-analytics.mjs';
import {datedEntries,approvalEntries} from './operator-registers.mjs';

const dayMs=86400000;
function shiftDay(day,offset){return new Date(Date.parse(day+'T00:00:00Z')+offset*dayMs).toISOString().slice(0,10);}
export function compareSocialPeriods(rows,channel,days=7){
 if(![7,14].includes(days))throw Error('Invalid comparison window');
 const result=summarizeEvolution(rows,channel,0);
 if(!result.period)return {period:null,metrics:[]};
 const end=result.period.end,start=shiftDay(end,1-days),prevEnd=shiftDay(start,-1),prevStart=shiftDay(prevEnd,1-days);
 const period={start,end,prevStart,prevEnd,days,available:prevStart>=result.period.sourceStart};
 const metrics=result.metrics.filter(m=>m.aggregation!=='SINGLE').map(m=>{
  const current=m.points.filter(p=>p.date>=start&&p.date<=end),previous=m.points.filter(p=>p.date>=prevStart&&p.date<=prevEnd);
  // Missing observations are never zero-filled. Require full coverage for flow/average metrics,
  // and a real observation on each period's closing date for stock metrics.
  function aggregate(points,last){
   if(m.conflicts||!period.available)return null;
   if(m.aggregation==='LAST')return points.find(p=>p.date===last)?.value??null;
   if(points.length!==days)return null;
   const sum=points.reduce((a,p)=>a+p.value,0);
   return m.aggregation==='SUM'?sum:m.aggregation==='AVG'?sum/days:null;
  }
  const a=aggregate(current,end),b=aggregate(previous,prevEnd);
  const delta=a!==null&&b!==null&&Number.isFinite(a-b)?a-b:null;
  return {key:m.key,label:m.label,aggregation:m.aggregation,current:a,previous:b,delta,percent:delta!==null&&b>0&&Number.isFinite(delta/b*100)?delta/b*100:null,currentCoverage:current.length,previousCoverage:previous.length};
 });
 return {period,metrics};
}
export function buildCampaignUrl(path,fields){
 const raw=String(path??'').trim();
 if(!raw||raw.length>2048)throw Error('Invalid destination');
 const url=new URL(raw,'https://toolya.app/');
 if(url.protocol!=='https:'||url.hostname!=='toolya.app'||url.port||url.username||url.password)throw Error('Only Toolya URLs');
 // Never put personal values or credentials into tracking links. Only simple campaign identifiers.
 const allowed=['source','medium','campaign','content','term'];
 for(const key of allowed){
  const value=String(fields?.[key]??'').trim();
  if(!value){if(['source','medium','campaign'].includes(key))throw Error('Required campaign field');url.searchParams.delete('utm_'+key);continue;}
  if(!/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(value))throw Error('Invalid campaign identifier');
  url.searchParams.set('utm_'+key,value);
 }
 // No unapproved query parameters, private wishlist/profile IDs or settings/account links.
 if(!/^\/(?:$|tools\/[a-z0-9-]+\/(?:index\.html)?$|(?:en\/)?(?:magazin|magazine)(?:\/[a-z0-9-]+)*\/?$)/i.test(url.pathname)||[...url.searchParams.keys()].some(k=>!allowed.map(x=>'utm_'+x).includes(k))||url.hash)throw Error('Public landing page required');
 return url.href;
}
export function operationalAlerts({registers={},stats=null,feed=null,now=new Date()}={}){
 const today=now.toISOString().slice(0,10),alerts=[];
 const pending=approvalEntries(registers);
 if(pending.length)alerts.push({kind:'approval',section:'approvals',count:pending.length});
 const late=datedEntries(registers).filter(({row})=>row.date<today&&row.status&&!['done','archived','approved'].includes(row.status));
 if(late.length)alerts.push({kind:'overdue',section:'calendar',count:late.length});
 for(const source of stats?.sources||[])if(source.status==='error')alerts.push({kind:'source',section:'connections',title:String(source.label||'').slice(0,100)});
 const stamp=Date.parse(feed?.generatedAt||'');
 if(!Number.isFinite(stamp))alerts.push({kind:'missing',section:'social'});
 else if(now.getTime()-stamp>2*dayMs||stamp>now.getTime()+dayMs)alerts.push({kind:'stale',section:'social'});
 return alerts;
}
function escapeIcs(text){return String(text??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');}
function foldIcs(line){
 const enc=new TextEncoder();let out='',bytes=0;
 for(const c of line){const n=enc.encode(c).length;if(bytes+n>75){out+='\r\n ';bytes=1;}out+=c;bytes+=n;}
 return out;
}
export function exportProjectCalendar(registers,now=new Date()){
 const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Toolya//Private Control Center//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const {section,row} of datedEntries(registers)){
  if(['done','archived'].includes(row.status)||!isoDay(row.date)||!/^[a-z0-9-]{1,80}$/i.test(row.id)||!/^[a-z-]+$/.test(section))continue;
  lines.push('BEGIN:VEVENT','UID:'+section+'-'+row.id+'@toolya.app','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+row.date.replace(/-/g,''),'DTEND;VALUE=DATE:'+shiftDay(row.date,1).replace(/-/g,''),'SUMMARY:'+escapeIcs(row.title),'CLASS:PRIVATE','END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.map(foldIcs).join('\r\n')+'\r\n';
}
export function renderInsights(ctx){
 const {active,registers,stats,feed,social,source,channel,en,card,el,note,button,onOpen,save}=ctx;
 const t=(de,english)=>en?english:de;
 if(active==='overview'||active==='security'||active==='connections'){
  const c=card(t('Hinweise & Handlungsbedarf','Notices & action items'));
  const alerts=operationalAlerts({registers,stats,feed});
  note(c,t('Aus bereits geladenen Daten; keine externe Überwachung oder automatische Alarmierung.','Based on loaded data only; no external monitoring or automatic alerts.'));
  for(const a of alerts){
   const text=a.kind==='approval'?t('Interne Freigaben offen: ','Internal approvals pending: ')+a.count:a.kind==='overdue'?t('Überfällige Einträge: ','Overdue items: ')+a.count:a.kind==='source'?t('Fehler bei Datenquelle: ','Source error: ')+a.title:a.kind==='stale'?t('Automatischer Bericht veraltet oder Zeitstempel auffällig.','Automatic report stale or timestamp unusual.'):t('Noch kein automatischer Bericht.','No automatic report yet.');
   const line=el('div','operator-entry');line.append(el('span','',text),button(t('Öffnen','Open'),()=>onOpen(a.section)));c.append(line);
  }
  if(!alerts.length)note(c,t('Keine Hinweise aus den geladenen Daten.','No notices from loaded data.'));
 }
 if(active==='calendar'){
  const c=card(t('Kalenderexport','Calendar export'));
  note(c,t('ICS-Datei für deinen Kalender. Enthält nur Titel und Datum offener Projekte; keine Notizen, Kontakte oder automatischen Einladungen.','ICS file for your calendar. Contains only title and date of open projects; no notes, contacts or automatic invitations.'));
  c.append(button(t('Projektkalender als ICS exportieren','Export project calendar as ICS'),()=>save('toolya-project-calendar.ics',exportProjectCalendar(registers),'text/calendar;charset=utf-8')));
 }
 if(['social','impact','seo'].includes(active)){
  const c=card(t('Kampagnenlink (UTM)','Campaign link (UTM)'));
  note(c,t('Nur öffentliche Toolya-Zielseiten. Verwende Kampagnenkürzel statt personenbezogener Daten. Kein zusätzliches Tracking installiert.','Public Toolya landing pages only. Use campaign codes instead of personal data. No additional tracking installed.'));
  const form=el('form','operator-form'),fields={};
  for(const [key,title,initial] of [['path',t('Zielseite','Landing page'),'https://toolya.app/'],['source','utm_source','instagram'],['medium','utm_medium','social'],['campaign','utm_campaign',''],['content','utm_content','']]){
   const l=el('label','operator-field',title),i=el('input','operator-input');i.value=initial;i.required=['path','source','medium','campaign'].includes(key);i.maxLength=key==='path'?2048:100;fields[key]=i;l.append(i);form.append(l);
  }
  const submit=el('button','operator-link',t('Link erstellen','Create link'));submit.type='submit';const out=el('textarea','operator-input');out.rows=3;out.readOnly=true;out.setAttribute('aria-label',t('Erzeugter Link','Generated link'));const error=el('p','operator-note');error.setAttribute('role','status');
  form.append(submit,out,button(t('Link markieren','Select link'),()=>{out.focus();out.select();}),error);
  form.addEventListener('submit',e=>{e.preventDefault();try{out.value=buildCampaignUrl(fields.path.value,Object.fromEntries(Object.entries(fields).filter(([k])=>k!=='path').map(([k,v])=>[k,v.value])));error.textContent='';}catch{out.value='';error.textContent=t('Bitte öffentliche Zielseite und einfache Kampagnenkürzel prüfen.','Check the public destination and simple campaign identifiers.');}});
  c.append(form);
 }
 if(active==='social'){
  const c=card(t('Zeitraumvergleich','Period comparison'));
  note(c,t('Gleiche Plattform, gleiches Metrikfeld, zwei gleich lange Zeiträume. Nur vollständige Beobachtungen bzw. bestätigte Endbestände ergeben eine Veränderung.','Same platform and metric, two equal windows. Only complete observations or confirmed ending balances yield a change.'));
  const select=el('select','operator-input');select.setAttribute('aria-label',t('Vergleichszeitraum','Comparison window'));for(const n of [7,14]){const o=el('option','',n+t(' Tage',' days'));o.value=String(n);o.selected=n===7;select.append(o);}const output=el('div','operator-results');c.append(select,output);
  function draw(){
   output.replaceChildren();const rows=(source==='auto'&&feed?feed.channels:social)?.[channel]||[];
   const r=compareSocialPeriods(rows,channel,Number(select.value)||7);
   if(!r.period?.available){note(output,t('Kein ausreichend langer Snapshot für diesen Vergleich.','Snapshot does not cover this comparison.'));return;}
   note(output,channel+' · '+r.period.prevStart+' – '+r.period.prevEnd+' / '+r.period.start+' – '+r.period.end);
   const usable=r.metrics.filter(m=>m.delta!==null);
   note(output,usable.length+t(' vergleichbare Kennzahlen von ',' comparable metrics out of ')+r.metrics.length);
   for(const m of r.metrics){const d=el('details','operator-details');const fmt=n=>n===null?'—':n.toLocaleString(en?'en':'de',{maximumFractionDigits:2});d.append(el('summary','',m.label+' · '+(m.delta===null?'—':(m.delta>0?'+':'')+fmt(m.delta))),el('p','',t('Vorher / aktuell: ','Previous / current: ')+fmt(m.previous)+' / '+fmt(m.current)),el('p','',t('Beobachtete Tage: ','Observed days: ')+m.previousCoverage+' / '+m.currentCoverage+' · '+t('Veränderung: ','Change: ')+(m.percent===null?'—':fmt(m.percent)+' %')));output.append(d);}
   if(r.metrics.length)output.append(button('CSV',()=>save('toolya-period-comparison.csv',ctx.csvExport(r.metrics),'text/csv')));
  }
  select.addEventListener('change',draw);draw();
 }
}

export function validatePlannerFeed(value){
 if(!value||value.format!=='toolya-planner-feed-v1'||value.timezone!=='Europe/Berlin'||!Array.isArray(value.posts)||value.posts.length>1000)throw Error('Invalid planner feed');
 const generatedDate=isoDay(value.generatedDate),from=isoDay(value.period?.from),to=isoDay(value.period?.to);
 if(!generatedDate||!from||!to||from>to||(Date.parse(to)-Date.parse(from))/dayMs>30)throw Error('Invalid planner period');
 const allowed=['facebook','instagram','tiktok','youtube','pinterest','threads','bluesky'];
 const posts=value.posts.map(p=>{
  const date=isoDay(p?.date);
  if(!p||typeof p.id!=='string'||!/^[a-z0-9-]{1,80}$/i.test(p.id)||!date||date<from||date>to||typeof p.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)||typeof p.title!=='string'||p.title.length>160||typeof p.draft!=='boolean'||typeof p.autoPublish!=='boolean'||!Array.isArray(p.networks)||!p.networks.length||p.networks.length>7)throw Error('Invalid planner entry');
  const networks=p.networks.map(n=>{if(!n||!allowed.includes(n.network)||typeof n.status!=='string'||!/^[a-z0-9_-]{1,50}$/i.test(n.status))throw Error('Invalid provider status');return {network:n.network,status:n.status};});
  if(new Set(networks.map(n=>n.network)).size!==networks.length)throw Error('Duplicate network');
  return {id:p.id,date,time:p.time,title:p.title,draft:p.draft,autoPublish:p.autoPublish,networks};
 });
 if(new Set(posts.map(p=>p.id)).size!==posts.length)throw Error('Duplicate post');
 return {format:value.format,generatedDate,period:{from,to},timezone:value.timezone,posts:posts.sort((a,b)=>(a.date+'T'+a.time).localeCompare(b.date+'T'+b.time))};
}
export function renderPlanner(ctx){
 const {active,planning,planningStatus,en,card,el,note,button,save,csvExport,onReload,busy}=ctx;
 if(!['social','calendar'].includes(active))return;
 const t=(de,english)=>en?english:de;
 const c=card(t('Metricool-Redaktionskalender (Snapshot)','Metricool editorial calendar (snapshot)'));
 note(c,t('Nur lesende Momentaufnahme. Keine Veröffentlichung, keine Terminänderung und keine kostenpflichtige API. Status je Kanal entspricht der Providerantwort.','Read-only snapshot. No publication, schedule changes or paid API. Each channel status reflects the provider response.'));
 const reload=button(t('Gespeicherten Kalender neu laden','Reload saved calendar'),onReload);reload.disabled=busy;c.append(reload);
 if(!planning){note(c,planningStatus||t('Noch kein gespeicherter Kalender.','No saved calendar yet.'));return;}
 note(c,t('Stand: ','As of: ')+planning.generatedDate+' · '+planning.period.from+' – '+planning.period.to+' · '+planning.timezone);
 const filter=el('select','operator-input');filter.setAttribute('aria-label',t('Kalenderkanal','Calendar channel'));
 for(const name of ['all','facebook','instagram','tiktok','youtube','pinterest','threads','bluesky']){const o=el('option','',name==='all'?t('Alle Kanäle','All channels'):name);o.value=name;o.selected=name==='all';filter.append(o);}
 const q=el('input','operator-input');q.type='search';q.placeholder=t('Kalender durchsuchen','Search calendar');q.setAttribute('aria-label',q.placeholder);
 const output=el('div','operator-results');c.append(filter,q,output);let page=0;
 function draw(){
  output.replaceChildren();const channel=filter.value||'all',query=String(q.value||'').trim().toLowerCase();
  const rows=planning.posts.filter(p=>(channel==='all'||p.networks.some(n=>n.network===channel))&&(!query||[p.title,p.date,p.time,...p.networks.map(n=>n.network+' '+n.status)].some(v=>v.toLowerCase().includes(query))));
  const max=Math.max(0,Math.ceil(rows.length/15)-1);page=Math.max(0,Math.min(page,max));
  note(output,rows.length+t(' Beiträge · ',' posts · ')+rows.reduce((n,p)=>n+p.networks.filter(x=>channel==='all'||x.network===channel).length,0)+t(' Kanalplatzierungen · Seite ',' placements · page ')+(page+1)+' / '+(max+1));
  const groups=new Map();for(const p of rows.slice(page*15,(page+1)*15)){if(!groups.has(p.date))groups.set(p.date,[]);groups.get(p.date).push(p);}
  for(const [date,items] of groups){const group=el('details','operator-details');group.append(el('summary','',date+' · '+items.length));for(const p of items){const d=el('details','operator-details');d.append(el('summary','',p.time+' · '+p.title),el('p','',p.networks.filter(n=>channel==='all'||n.network===channel).map(n=>n.network+': '+n.status).join(' · ')));if(p.draft)note(d,t('Entwurf','Draft'));group.append(d);}output.append(group);}
  const prev=button(t('Vorherige Seite','Previous page'),()=>{page--;draw();}),next=button(t('Nächste Seite','Next page'),()=>{page++;draw();});prev.disabled=page===0;next.disabled=page===max;output.append(prev,next);
  if(rows.length)output.append(button('CSV',()=>save('toolya-metricool-planner.csv',csvExport(rows.flatMap(p=>p.networks.filter(n=>channel==='all'||n.network===channel).map(n=>({date:p.date,time:p.time,timezone:planning.timezone,title:p.title,channel:n.network,status:n.status})))),'text/csv')));
 }
 filter.addEventListener('change',()=>{page=0;draw();});q.addEventListener('input',()=>{page=0;draw();});draw();
}
