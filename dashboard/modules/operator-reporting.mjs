// Read-only calculations from existing owner-scoped data; no provider calls.
import {isoDay} from './operator-social-analytics.mjs';
import {financeSummary,datedEntries,approvalEntries,validateRegisterRow,validateRegisters} from './operator-registers.mjs';

export function seoSeries(stats){
 return ['google','bing'].map(source=>{
  const matches=Array.isArray(stats?.seoTrends)?stats.seoTrends.filter(s=>s?.source===source):[];
  const item=matches.length===1?matches[0]:null;
  const byDay=new Map(),conflicts=new Set();
  for(const p of Array.isArray(item?.points)?item.points.slice(0,1000):[]){
   const date=isoDay(p?.date);
   if(!date||!Number.isSafeInteger(p.clicks)||p.clicks<0||!Number.isSafeInteger(p.impressions)||p.impressions<0)continue;
   if(byDay.has(date)&&(byDay.get(date).clicks!==p.clicks||byDay.get(date).impressions!==p.impressions))conflicts.add(date);
   else byDay.set(date,{date,clicks:p.clicks,impressions:p.impressions});
  }
  for(const d of conflicts)byDay.delete(d);
  return {source,status:item?.status==='ok'&&byDay.size?'ok':item?.status==='empty'?'empty':'unavailable',detail:String(item?.detail||'').slice(0,400),conflicts:conflicts.size,points:item?.status==='ok'?[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)):[]};
 });
}
export function toolRanking(stats){
 const valid=new Map(),conflicts=new Set();
 for(const m of Array.isArray(stats?.metrics)?stats.metrics:[]){
  if(typeof m?.label!=='string'||!m.label.startsWith('Tool-Start: ')||!Number.isSafeInteger(m.value)||m.value<0)continue;
  const name=m.label.slice(12).trim();if(!name||name.length>100)continue;
  if(valid.has(name)&&valid.get(name)!==m.value)conflicts.add(name);else valid.set(name,m.value);
 }
 for(const name of conflicts)valid.delete(name);
 const totals=(stats?.metrics||[]).filter(m=>m.label==='GA4-Tool-Open-Gesamt'&&Number.isSafeInteger(m.value)&&m.value>=0);
 return {rows:[...valid].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name)),total:totals.length===1?totals[0].value:null,diagnostic:String((stats?.metrics||[]).find(m=>m.label==='Tool-Ranking-Diagnose')?.detail||'').slice(0,400),conflicts:conflicts.size};
}
export function monthlyReport(registers,stats,month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Invalid month');
 const entries=datedEntries(registers).filter(({row})=>row.date.startsWith(month+'-'));
 const finance=financeSummary(entries.filter(e=>e.section==='finance').map(e=>e.row));
 const projects=entries.filter(e=>e.section!=='finance');
 const statusCounts=Object.entries(projects.reduce((a,{row})=>{const key=row.status||'unspecified';a[key]=(a[key]||0)+1;return a;},Object.create(null))).map(([status,count])=>({status,count}));
 const seo=seoSeries(stats).map(s=>{const points=s.points.filter(p=>p.date.startsWith(month+'-'));return {source:s.source,observedDays:points.length,clicks:points.length?points.reduce((a,p)=>a+p.clicks,0):null,impressions:points.length?points.reduce((a,p)=>a+p.impressions,0):null};});
 return {month,finance,projects:projects.length,statusCounts,seo};
}
export function canonicalWishlistUrl(raw){
 try{
  const u=new URL(String(raw));
  if(u.protocol!=='https:'||u.port||u.username||u.password||! /^(?:www\.)?amazon\.(?:de|com|co\.uk|fr|it|es|ca|com\.au|co\.jp|nl|se|pl|com\.be)$/.test(u.hostname))return '';
  const m=/^\/(?:hz\/wishlist\/ls|gp\/registry\/wishlist|registry\/wishlist)\/([a-z0-9]{6,40})(?:\/)?$/i.exec(u.pathname);
  if(!m)return '';
  return 'https://'+'www.'+u.hostname.replace(/^www\./,'')+'/hz/wishlist/ls/'+m[1].toUpperCase();
 }catch{return '';}
}
export function addListFavourite(registers,row,id){
 const url=canonicalWishlistUrl(row?.wishlist_url);
 if(!url)throw Error('Invalid list link');
 const rows=registers.amazon||[];
 if(rows.some(r=>r.kind==='list'&&canonicalWishlistUrl(r.url)===url))return {registers,added:false};
 const entry=validateRegisterRow('amazon',{id,title:String(row.name||'Amazon wishlist').slice(0,200),kind:'list',status:'planned',url});
 return {registers:validateRegisters({...registers,amazon:[entry,...rows]}),added:true};
}
export function notificationSummary({registers={},stats=null,feed=null,planning=null,now=new Date()}={}){
 const today=now.toISOString().slice(0,10);
 const overdue=datedEntries(registers).filter(({row})=>row.date<today&&row.status&&!['done','archived','approved'].includes(row.status));
 const soon=datedEntries(registers).filter(({row})=>row.date>=today&&Date.parse(row.date)-Date.parse(today)<=3*86400000&&row.status&&!['done','archived','approved'].includes(row.status));
 const pending=approvalEntries(registers);
 return {overdue,soon,pending,errors:(stats?.sources||[]).filter(s=>s.status==='error'),feedMissing:!feed,plannerMissing:!planning,plannerExpired:!!planning&&(planning.period.to<today||planning.period.from>today)};
}
export function renderReporting(ctx){
 const {active,registers,stats,feed,planning,en,doc,card,el,note,button,save,csvExport,onOpen,cloudLoaded}=ctx;
 const t=(de,english)=>en?english:de,fmt=n=>n==null?'—':Number(n).toLocaleString(en?'en':'de',{maximumFractionDigits:2});
 function metric(parent,label,value){const a=el('div','operator-metric');a.append(el('span','',label),el('strong','',fmt(value)));parent.append(a);}
 if(['overview','impact'].includes(active)){
  const c=card(t('Persönliche KPI-Übersicht','Personal KPI overview')),grid=el('div','operator-grid');c.append(grid);
  for(const label of ['Aktive Nutzer','Sitzungen','Seitenaufrufe','GSC Klicks','Bing Klicks','GA4-Tool-Open-Gesamt']){
   const found=(stats?.metrics||[]).filter(m=>m.label===label&&typeof m.value==='number'&&Number.isFinite(m.value));metric(grid,label,found.length===1?found[0].value:null);
  }
  metric(grid,t('Offene Freigaben','Pending approvals'),cloudLoaded?approvalEntries(registers).length:null);
  metric(grid,t('Kalenderplatzierungen','Calendar placements'),planning?planning.posts.reduce((a,p)=>a+p.networks.length,0):null);
  note(c,t('Datenstand und Zeitraum je Quelle beachten. Keine Zusammenrechnung von Personen über Plattformen.','Check source timestamps and periods. No cross-platform person totals.'));
  if(stats)note(c,t('Admin-Statistik: ','Admin statistics: ')+String(stats.generatedAt||'')+' · '+String(stats.days||'—')+t(' Tage',' days'));
  if(planning)note(c,t('Kalender: ','Calendar: ')+planning.period.from+' – '+planning.period.to);
 }
 if(['seo','impact'].includes(active)){
  const c=card(t('SEO-Tagesverläufe','Daily search trends'));
  note(c,t('Tatsächlich gemeldete Google-/Bing-Tage; fehlende Tage bleiben Lücken.','Observed Google/Bing days only; missing days remain gaps.'));
  for(const s of seoSeries(stats)){
   const d=el('details','operator-details');d.open=true;d.append(el('summary','',s.source==='google'?'Google Search Console':'Bing Webmaster'));
   note(d,s.status+' · '+s.points.length+t(' beobachtete Tage',' observed days')+(s.conflicts?' · '+s.conflicts+t(' widersprüchliche Tage',' conflicting days'):''));
   if(s.detail)note(d,s.detail);
   if(s.points.length){
    const select=el('select','operator-input');select.setAttribute('aria-label',t('SEO-Kennzahl','SEO metric'));
    for(const [k,l] of [['clicks',t('Klicks','Clicks')],['impressions',t('Impressionen','Impressions')]]){const o=el('option','',l);o.value=k;o.selected=k==='clicks';select.append(o);}
    const chart=el('div','operator-results');d.append(select,chart);
    const draw=()=>{chart.replaceChildren();const key=select.value||'clicks',points=s.points,max=Math.max(1,...points.map(p=>p[key]));
     const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 320 120');svg.setAttribute('width','100%');svg.setAttribute('role','img');svg.setAttribute('aria-label',(s.source+' '+key+' '+points[0].date+' – '+points.at(-1).date));
     const from=Date.parse(points[0].date),span=Math.max(86400000,Date.parse(points.at(-1).date)-from),x=p=>10+300*(Date.parse(p.date)-from)/span,y=p=>110-100*p[key]/max;
     for(let i=0;i<points.length;i++){const p=points[i];if(i&&Date.parse(p.date)-Date.parse(points[i-1].date)===86400000){const l=doc.createElementNS('http://www.w3.org/2000/svg','line');for(const [k,v] of Object.entries({x1:x(points[i-1]),x2:x(p),y1:y(points[i-1]),y2:y(p),stroke:'currentColor','stroke-width':2}))l.setAttribute(k,String(v));svg.append(l);}
      const circle=doc.createElementNS('http://www.w3.org/2000/svg','circle');for(const [k,v] of Object.entries({cx:x(p),cy:y(p),r:2.5,fill:'currentColor'}))circle.setAttribute(k,String(v));svg.append(circle);}
     chart.append(svg);note(chart,points[0].date+' – '+points.at(-1).date+' · '+t('Maximum: ','Maximum: ')+fmt(max===1&&points.every(p=>p[key]===0)?0:max));
    };select.addEventListener('change',draw);draw();
    const data=el('details','operator-details');data.append(el('summary','',t('Tageswerte','Daily values')));for(const p of s.points)data.append(el('p','',p.date+' · '+fmt(p.clicks)+' / '+fmt(p.impressions)));d.append(data,button('CSV',()=>save('toolya-seo-'+s.source+'.csv',csvExport(s.points),'text/csv')));
   }c.append(d);
  }
 }
 if(['tools','impact'].includes(active)){
  const c=card(t('Werkzeug-Rangliste (GA4)','Tool ranking (GA4)')),r=toolRanking(stats);
  note(c,t('Erfasste tool_open-Ereignisse, keine eindeutigen Nutzer. Gesamtwert kann weitere/nicht zugeordnete Starts enthalten.','Recorded tool_open events, not unique users. Total can include additional/unassigned events.'));
  if(r.diagnostic)note(c,r.diagnostic);note(c,t('Gesamtstarts: ','Total opens: ')+fmt(r.total));
  if(r.conflicts)note(c,t('Widersprüchliche Werkzeugwerte ausgelassen: ','Conflicting tool values omitted: ')+r.conflicts);
  const max=Math.max(1,...r.rows.map(x=>x.value));for(const [i,row] of r.rows.slice(0,30).entries()){const line=el('div','operator-entry'),bar=el('progress','operator-goal-progress');bar.max=max;bar.value=row.value;bar.setAttribute('aria-label',row.name);line.append(el('span','',(i+1)+'. '+row.name+' · '+fmt(row.value)),bar);c.append(line);}
  if(!r.rows.length)note(c,t('Keine bestätigten Werkzeugwerte geladen.','No confirmed tool values loaded.'));
  if(r.rows.length)c.append(button('CSV',()=>save('toolya-tool-ranking.csv',csvExport(r.rows),'text/csv')));
 }
 if(['impact','finance'].includes(active)){
  const c=card(t('Monatsbericht','Monthly report')),month=el('input','operator-input');month.type='month';month.value=new Date().toISOString().slice(0,7);month.setAttribute('aria-label',t('Berichtsmonat','Report month'));const out=el('div','operator-results');c.append(month,out);
  function draw(){out.replaceChildren();let r;try{r=monthlyReport(registers,stats,month.value);}catch{return;}
   note(out,t('Manuelle Projekte und Buchungen nach Datum; SEO nur beobachtete Tage, kein garantierter vollständiger Monat.','Manual projects and entries by date; SEO observed days only, not necessarily a full month.'));
   note(out,t('Datierte Projekte: ','Dated projects: ')+(cloudLoaded?r.projects:'—'));
   for(const s of r.statusCounts)note(out,s.status+' · '+s.count);
   for(const f of r.finance)note(out,f.currency+' · '+t('Einnahmen / Ausgaben / Saldo: ','Income / expenses / balance: ')+[f.income,f.expense,f.net].map(n=>fmt(n/100)).join(' / '));
   for(const s of r.seo)note(out,s.source+' · '+s.observedDays+t(' Tage · Klicks / Impressionen: ',' days · clicks / impressions: ')+fmt(s.clicks)+' / '+fmt(s.impressions));
   out.append(button(t('Bericht exportieren','Export report'),()=>save('toolya-month-'+r.month+'.json',JSON.stringify({...r,workspaceLoaded:cloudLoaded,statsGeneratedAt:stats?.generatedAt||null},null,2))));
  }month.addEventListener('change',draw);draw();
 }
 if(['overview','activity','security'].includes(active)){
  const c=card(t('Benachrichtigungszentrale','Notification center')),r=notificationSummary({registers,stats,feed,planning});
  note(c,t('Aktueller geladener Zustand; keine Push-Nachrichten oder externen Alarme.','Current loaded state; no push notifications or external alerts.'));
  for(const [title,entries] of [[t('Überfällig','Overdue'),r.overdue],[t('Nächste 3 Tage','Next 3 days'),r.soon],[t('Freigaben','Approvals'),r.pending]]){
   const d=el('details','operator-details');d.append(el('summary','',title+' · '+(cloudLoaded?entries.length:'—')));for(const {section,row} of entries.slice(0,25))d.append(button(row.title+' · '+row.date,()=>onOpen(section,row.id)));c.append(d);}
  for(const s of r.errors)note(c,t('Datenquelle prüfen: ','Review source: ')+s.label);
  if(r.feedMissing)note(c,t('Kein automatischer Statistikbericht geladen.','No automated analytics report loaded.'));
  if(r.plannerMissing||r.plannerExpired)note(c,t('Planungssnapshot fehlt oder deckt heute nicht mehr ab.','Planner snapshot missing or no longer covers today.'));
 }
}
