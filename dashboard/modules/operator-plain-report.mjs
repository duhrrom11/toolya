// Plain-language reports from confirmed data only; no model, network or storage calls.
import {summarizeEvolution} from './operator-social-analytics.mjs';
import {financeSummary,goalProgress,datedEntries,approvalEntries} from './operator-registers.mjs';
import {toolRanking,seoSeries} from './operator-reporting.mjs';
import {monitoringState} from './operator-monitoring.mjs';
import {growthReport} from './operator-growth-radar.mjs';
const channelMetrics={
 Facebook:['Page Followers','Feed Posts Impressions','Beitragsanzeigen','post impressions'],
 Instagram:['Followers','Views','Aufrufe','views'],
 TikTok:['Followers','Views','Videoaufrufe','video views'],
 YouTube:['Subscribers','Video Views','Videoaufrufe','video views'],
 Pinterest:['Followers','Impressions in period','Anzeigen','impressions'],
 Threads:['Followers','Post Views','Beitragsaufrufe','post views'],
 Bluesky:['Followers','Interactions','Reaktionen','interactions']
};
const actions={
 overview:['Öffne den Bereich, der gerade wichtig ist. Du musst nicht jede Zahl prüfen.','Open the area that matters now. You do not need to check every number.'],
 social:['Plane die nächsten Beiträge und nutze die vorgeschlagenen Veröffentlichungszeiten, wenn vorhanden.','Plan your next posts and use suggested posting times when available.'],
 connections:['Prüfe nur die Dienste, bei denen Daten fehlen.','Review only the services with missing data.'],
 amazon:['Lade vorhandene Listen und prüfe interessante Fundstücke, bevor du sie veröffentlichst.','Load existing lists and review interesting results before publishing.'],
 seo:['Verbessere zuerst Seiten, die bereits in der Suche erscheinen, und prüfe später die Klickzahlen.','Improve pages already appearing in search first, then review clicks later.'],
 users:['Aktualisiere die Besucherzahlen und vergleiche denselben Zeitraum.','Refresh visitor counts and compare the same period.'],
 tools:['Verbessere zuerst die häufig genutzten Werkzeuge.','Improve the most frequently used tools first.'],
 finance:['Trage echte Einnahmen und Ausgaben ein.','Enter actual income and expenses.'],
 automation:['Prüfe den letzten gespeicherten Tagesbericht und offene Aufgaben.','Review the last saved daily report and open tasks.'],
 newsletter:['Trage die Ergebnisse deiner Newsletter ein, sobald sie vorliegen.','Enter newsletter results when they become available.'],
 development:['Prüfe offene Änderungen und fehlgeschlagene Prüfungen zuerst.','Review open changes and failed checks first.'],
 ideas:['Wähle die nächste Idee mit dem größten Nutzen aus.','Choose the next idea with the greatest benefit.'],
 knowledge:['Ergänze wichtige Entscheidungen und Quellen.','Add important decisions and sources.'],
 creative:['Wähle die nächsten benötigten Medien aus.','Choose the next media items you need.'],
 magazine:['Entscheide, welcher Artikel als Nächstes fertig werden soll.','Choose the next article to finish.'],
 security:['Prüfe gemeldete Fehler und fällige Sicherheitsaufgaben.','Review reported errors and due security tasks.'],
 support:['Bearbeite dringende Rückmeldungen zuerst.','Handle urgent feedback first.'],
 competition:['Vergleiche ein relevantes Angebot und notiere eine konkrete Verbesserung.','Compare one relevant offering and note a concrete improvement.'],
 languages:['Prüfe zuerst die wichtigsten noch offenen Übersetzungen.','Review the most important unfinished translations first.'],
 experiments:['Lege vor einem Versuch fest, woran du Erfolg erkennst.','Define what success looks like before an experiment.'],
 impact:['Prüfe, welche Besucher zu tatsächlichen Werkzeugaufrufen führen; gleiche Zeiträume vergleichen.','Review how visits relate to actual tool opens; compare matching periods.'],
 goals:['Aktualisiere deine Zielwerte und wähle den nächsten kleinen Schritt.','Update your goal progress and choose the next small step.'],
 approvals:['Entscheide über die noch offenen Freigaben.','Decide on outstanding approvals.'],
 calendar:['Prüfe die nächsten Termine und geplanten Beiträge.','Review upcoming dates and planned posts.'],
 assistant:['Beschreibe deine Aufgabe in normalen Worten. Unter Details kannst du einen Arbeitsauftrag für ChatGPT erstellen.','Describe your task in ordinary words. Under details you can prepare a request for ChatGPT.'],
 activity:['Öffne Details, wenn du nachvollziehen möchtest, was du in dieser Sitzung gemacht hast.','Open details to see what you did in this session.']
};
export function buildPlainReport(ctx){
 if(ctx.active==='statistics')return buildPlainReport({...ctx,active:'impact'});
 if(ctx.active==='growth')return growthReport(ctx.growth,ctx.en,ctx.now);
 const {active,en=false,stats=null,feed=null,social={},socialSource='auto',planning=null,provider=null,monitoring=null,registers={},records=[],cloudLoaded=false,development=null,website=null,finder={},activity=[],now=new Date()}=ctx;
 const t=(de,english)=>en?english:de,fmt=n=>Number(n).toLocaleString(en?'en':'de',{maximumFractionDigits:2}),day=s=>{const d=new Date(s);return s&&Number.isFinite(d.getTime())?d.toLocaleDateString(en?'en-GB':'de-DE',{timeZone:'Europe/Berlin'}):t('unbekannt','unknown');};
 const paragraphs=[],attention=[],next=actions[active]?.[en?1:0]||t('Prüfe die Details, wenn du etwas ändern möchtest.','Review details if you want to make changes.');
 const add=(de,english)=>paragraphs.push(t(de,english)),warn=(de,english)=>attention.push(t(de,english));
 const today=now.toISOString().slice(0,10),done=new Set(['done','archived','approved']);
 const relevant=active==='overview'?records:records.filter(r=>r.section===active),open=relevant.filter(r=>!r.done&&['task','goal','approval','draft'].includes(r.type));
 const dated=datedEntries(registers),overdue=dated.filter(x=>(active==='overview'||x.section===active)&&x.row.date<today&&x.row.status&&!done.has(x.row.status));
 const rows=registers[active]||[],activeRows=rows.filter(r=>r.status&&!done.has(r.status));
 const channels=socialSource==='auto'&&feed?feed.channels:social;
 const nChannels=Object.keys(channelMetrics).filter(n=>Array.isArray(channels[n])&&channels[n].some(r=>r.Status==='ok')).length;
 const readMetric=label=>{const rows=(stats?.metrics||[]).filter(m=>m.label===label&&Number.isFinite(m.value)&&m.value>=0);return rows.length===1?rows[0].value:null;};
 const statLine=(label,de,english)=>{const n=readMetric(label);if(n!==null)add(fmt(n)+' '+de,fmt(n)+' '+english);};
 const statsScope=()=>{if(stats)add('Website- und Suchzahlen: Bericht vom '+day(stats.generatedAt)+', angefragter Zeitraum '+(Number.isFinite(stats.days)?stats.days:t('nicht angegeben','not specified'))+' Tage.','Website and search figures: report dated '+day(stats.generatedAt)+', requested period '+(Number.isFinite(stats.days)?stats.days:'not specified')+' days.');else warn('Aktuelle Website- und Suchzahlen wurden noch nicht abgerufen.','Current website and search figures have not been requested yet.');};
 const plan=()=>{if(!planning){warn('Der gespeicherte Veröffentlichungsplan ist noch nicht verfügbar.','The saved publishing plan is not available yet.');return;}
  const posts=planning.posts.filter(p=>!p.draft),placements=posts.flatMap(p=>p.networks),pending=placements.filter(n=>n.status==='PENDING').length,published=placements.filter(n=>n.status==='PUBLISHED').length;
  add('Im gespeicherten Plan vom '+day(planning.generatedDate)+' für '+day(planning.period.from)+' bis '+day(planning.period.to)+' stehen '+fmt(planning.posts.length)+' Beiträge. Davon sind '+fmt(pending)+' Veröffentlichungen auf einzelnen Kanälen als ausstehend und '+fmt(published)+' als veröffentlicht gemeldet.','The saved plan dated '+day(planning.generatedDate)+' for '+day(planning.period.from)+' to '+day(planning.period.to)+' contains '+fmt(planning.posts.length)+' posts. '+fmt(pending)+' channel placements are marked pending and '+fmt(published)+' published.');
  if(planning.period.to<today)warn('Der Plan ist abgelaufen.','The plan has expired.');
 };
 const monitor=()=>{if(!monitoring){warn('Ein gespeicherter Betriebsbericht fehlt noch.','A saved operations report is missing.');return;}const d=monitoring.dispatcher,state=monitoringState(monitoring,now.getTime());
  if(d.samples)add('Im Betriebsbericht vom '+day(monitoring.generatedAt)+' waren '+fmt(d.ok)+' von '+fmt(d.samples)+' aufgezeichneten Systemprüfungen erfolgreich. '+fmt(d.errors)+' meldeten einen Fehler; '+fmt(monitoring.alerts.filter(a=>a.pending).length)+' Alarmarten waren offen.','In the operations report dated '+day(monitoring.generatedAt)+', '+fmt(d.ok)+' of '+fmt(d.samples)+' recorded system checks succeeded. '+fmt(d.errors)+' reported an error; '+fmt(monitoring.alerts.filter(a=>a.pending).length)+' alert types were pending.');else warn('Im Betriebsbericht fehlen aufgezeichnete Systemprüfungen.','Recorded system checks are missing from the operations report.');
  if(active!=='overview'&&monitoring.cron.length){const good=monitoring.cron.filter(j=>j.active&&j.samples>0&&j.failed===0&&j.succeeded===j.samples).length;add(good+' von '+monitoring.cron.length+' überwachten Hintergrundaufgaben sind im gespeicherten Bericht aktiv und ohne gemeldete Fehler gelaufen.',good+' of '+monitoring.cron.length+' monitored background tasks are active and ran without reported errors in the saved report.');}
  if(state==='stale')warn('Der Betriebsbericht ist veraltet. Er sagt nichts über den jetzigen Zustand aus.','The operations report is stale. It does not show the current state.');
  else if(state==='attention')warn('Im Betriebsbericht gibt es etwas zu prüfen.','The operations report needs attention.');
  else if(state==='incomplete')warn('Die Betriebsbeobachtungen sind unvollständig.','The operations observations are incomplete.');
  if(active!=='overview')add('Das ist eine Momentaufnahme, keine Bestätigung der durchgehenden Erreichbarkeit oder E-Mail-Zustellung.','This is a snapshot, not proof of continuous availability or email delivery.');
 };
 const providerDate=()=>provider?day(provider.generatedDate):t('unbekannt','unknown');
 const providerRelevant=['social','connections','development','security','seo','competition','creative'].includes(active);
 if(providerRelevant&&provider&&now.getTime()-Date.parse(provider.generatedDate)>8*86400000)warn('Der Anbieterbericht ist älter als eine Woche.','The provider report is more than a week old.');
 if(['overview','social','automation'].includes(active)&&feed&&now.getTime()-Date.parse(feed.generatedAt)>36*3600000)warn('Der automatische Tagesbericht ist veraltet.','The automatic daily report is stale.');
 if(!cloudLoaded)warn('Deine gespeicherten Arbeitsdaten sind noch nicht bestätigt.','Your saved workspace data is not confirmed yet.');
 if(active==='overview'||active==='social'){
  if(nChannels)add('Für '+nChannels+' von sieben Social-Media-Kanälen liegen gespeicherte Auswertungen vor.','Saved analytics are available for '+nChannels+' of seven social channels.');
  else warn('Es sind noch keine bestätigten Social-Media-Zahlen verfügbar.','No confirmed social media figures are available yet.');
  if(active==='social'){
   let incompleteDays=false;
   for(const [name,[f,a,de,eng]] of Object.entries(channelMetrics)){
    const s=summarizeEvolution(channels[name]||[],name,30),parts=[];
    const follower=s.metrics.find(m=>m.label===f&&m.value!==null&&m.value>=0),metric=s.metrics.find(m=>m.label===a&&m.value!==null&&m.value>=0);
    if(follower&&follower.lastDate)parts.push(fmt(follower.value)+' '+(name==='YouTube'?t('Abonnenten','subscribers'):t('Follower','followers'))+' ('+day(follower.lastDate)+')');
    if(metric?.aggregation==='SUM'&&metric.observations&&s.period){const unit=metric.value===1?({Beitragsanzeigen:'Beitragsanzeige',Aufrufe:'Aufruf',Videoaufrufe:'Videoaufruf',Anzeigen:'Anzeige',Beitragsaufrufe:'Beitragsaufruf',Reaktionen:'Reaktion'}[de]||de):de;parts.push(fmt(metric.value)+' '+t(unit,eng)+' '+t('an '+metric.observations+' von '+s.period.days+' Tagen','on '+metric.observations+' of '+s.period.days+' days')+' ('+day(s.period.start)+'–'+day(s.period.end)+')');if(metric.observations<s.period.days)incompleteDays=true;}
    if(parts.length)add(name+': '+parts.join('; ')+'.',name+': '+parts.join('; ')+'.');
    else if(channels[name]?.length) add(name+': Zahlen gespeichert, aber keine eindeutige Kurzkennzahl verfügbar.',name+': figures saved, but no unambiguous headline figure available.');
    else warn(name+': keine gespeicherten Zahlen.',name+': no saved figures.');
   }
   if(incompleteDays)warn('Bei einigen Kanälen fehlen viele Tage. Deshalb lässt sich daraus noch kein sicherer Monatsvergleich ableiten.','Many days are missing for some channels. A reliable monthly comparison is not yet possible.');
   if(provider){const weekdays=en?['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']:['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];const times=Object.entries(provider.bestTimes.networks).filter(([,n])=>n.status==='ok'&&n.rows.length).map(([k,n])=>{const r=n.rows[0];return ({facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube'}[k]||k)+' '+weekdays[r.day-1]+' '+String(r.hour).padStart(2,'0')+':00';});add('Vorgeschlagene Zeiten für deine Beiträge: '+(times.join(', ')||'keine positiven Empfehlungen')+' (Bericht vom '+providerDate()+', Berliner Zeit). Das sind Empfehlungen, keine Erfolgsgarantie.','Suggested times for your posts: '+(times.join(', ')||'no positive recommendations')+' (report dated '+providerDate()+', Berlin time). These are suggestions, not guaranteed success.');if(provider.bestTimes.to<today)warn('Die Vorschläge zur Veröffentlichungszeit beziehen sich auf einen vergangenen Zeitraum.','The posting time suggestions refer to a past period.');}
  }
  plan();
 }
 if(['overview','users','tools','impact','seo'].includes(active)){
  statsScope();
  if(['overview','users','impact'].includes(active)){statLine('Aktive Nutzer','aktive Besucher im gemeldeten Zeitraum.','active visitors in the reported period.');statLine('Seitenaufrufe','Seitenaufrufe.','page views.');if(stats&&readMetric('Aktive Nutzer')===null&&readMetric('Seitenaufrufe')===null)warn('Es sind keine bestätigten Besucherzahlen im abgerufenen Bericht enthalten.','The loaded report contains no confirmed visitor counts.');}
  if(['tools','impact'].includes(active)){const rank=toolRanking(stats);if(rank.total!==null)add(fmt(rank.total)+' erfasste Werkzeugaufrufe (keine Anzahl einzelner Personen).',fmt(rank.total)+' recorded tool opens (not a count of individual people).');if(rank.rows.length)add('Am häufigsten erfasst: '+rank.rows[0].name+' ('+fmt(rank.rows[0].value)+' Aufrufe).','Most frequently recorded: '+rank.rows[0].name+' ('+fmt(rank.rows[0].value)+' opens).');else if(stats)warn('Eine bestätigte Rangliste der Werkzeuge fehlt noch.','A confirmed tool ranking is still missing.');}
  if(['seo','impact'].includes(active))for(const s of seoSeries(stats)){const name=s.source==='google'?'Google':'Bing';if(s.points.length)add(name+': '+fmt(s.points.reduce((a,p)=>a+p.clicks,0))+' Suchklicks an '+s.points.length+' erfassten Tagen.',name+': '+fmt(s.points.reduce((a,p)=>a+p.clicks,0))+' search clicks across '+s.points.length+' observed days.');else warn(name+': keine bestätigten Tageswerte.',name+': no confirmed daily figures.');}
 }
 if(['seo','competition'].includes(active)&&provider?.openseo.status==='ok'){add('Für die Suchmaschinen-Optimierung sind '+(provider.openseo.savedCount===null?'unbekannt viele':fmt(provider.openseo.savedCount))+' Suchbegriffe gespeichert. '+provider.openseo.audits.length+' vorhandene Website-Prüfungen (Stand '+providerDate()+').','For search optimization, '+(provider.openseo.savedCount===null?'an unknown number of':fmt(provider.openseo.savedCount))+' search terms are saved. '+provider.openseo.audits.length+' existing site reviews (as of '+providerDate()+').');if(provider.ahrefs.rating!==null)add('Ahrefs bewertet die Verlinkungsstärke mit '+fmt(provider.ahrefs.rating)+' von 100; das ist keine Bewertung der Website-Qualität.','Ahrefs rates link strength at '+fmt(provider.ahrefs.rating)+' out of 100; this is not a website quality rating.');}
 if(['overview','security','development','connections','automation'].includes(active))monitor();
 if(['connections','development','security'].includes(active)&&provider){add('Im Anbieterbericht vom '+providerDate()+' sind '+provider.supabase.functions.length+' bereitgestellte Hintergrundfunktionen erfasst.','The provider report dated '+providerDate()+' lists '+provider.supabase.functions.length+' deployed background functions.');if(provider.supabase.functions.some(f=>f.status!=='ACTIVE'))warn('Nicht alle Hintergrundfunktionen sind als aktiv gemeldet.','Not all background functions are reported active.');}
 if(active==='connections'){if(!provider)warn('Der gespeicherte Anbieterbericht fehlt noch.','The saved provider report is missing.');if(provider)add('Gespeicherte Berichte stehen für Metricool, Supabase, OpenSEO, Ahrefs und Google Drive zur Verfügung, soweit Daten vorhanden sind.','Saved reports are available for Metricool, Supabase, OpenSEO, Ahrefs and Google Drive where data is present.');warn('Für Brevo, Healthchecks und Amplitude fehlen bestätigte externe Statistikzugänge.','Confirmed external analytics access is missing for Brevo, Healthchecks and Amplitude.');}
 if(['development','connections','security'].includes(active)&&!website)warn('Die öffentlichen Seiten wurden in dieser Sitzung noch nicht geprüft.','Public pages have not yet been checked in this session.');
 if(['development','connections','security'].includes(active)&&website){const n=website.rows.filter(r=>r.status==='reachable').length;add('Bei der letzten Seitenprüfung waren '+n+' von '+website.rows.length+' Seiten erreichbar ('+day(website.checkedAt)+').','At the last site check, '+n+' of '+website.rows.length+' pages were reachable ('+day(website.checkedAt)+').');if(n!==website.rows.length)warn('Mindestens eine Seitenprüfung war nicht erfolgreich.','At least one page check did not succeed.');}
 if(['development','connections'].includes(active)&&!development)warn('Der aktuelle Entwicklungsstand wurde in dieser Sitzung noch nicht abgerufen.','The current development status has not been requested in this session.');
 if(['development','connections','automation'].includes(active)&&development){if(development.pulls.status==='ok')add('Im zuletzt geladenen Ausschnitt stehen '+development.pulls.rows.length+' offene Änderungsvorschläge.','The last loaded sample contains '+development.pulls.rows.length+' open change proposals.');if(development.runs.status==='ok'){const failed=development.runs.rows.filter(x=>x.conclusion==='failure').length;add('Unter '+development.runs.rows.length+' geladenen automatischen Prüfungen sind '+failed+' fehlgeschlagen.','Of '+development.runs.rows.length+' loaded automated checks, '+failed+' failed.');}}
 if(active==='amazon'){if(finder.loaded&&!finder.error)add('Die aktuell geladene Ergebnisliste enthält '+finder.rows.length+' Einträge (gefilterter Ausschnitt, nicht alle Ergebnisse).','The currently loaded results contain '+finder.rows.length+' entries (filtered sample, not all results).');else warn('Die vorhandenen Listen wurden noch nicht erfolgreich geladen.','Existing lists have not been successfully loaded yet.');if(cloudLoaded)add('Du hast '+rows.filter(r=>r.kind==='list').length+' Listen und '+rows.filter(r=>r.kind==='product').length+' Produkte im privaten Register erfasst.','You have recorded '+rows.filter(r=>r.kind==='list').length+' lists and '+rows.filter(r=>r.kind==='product').length+' products in the private register.');}
 if(active==='finance'&&cloudLoaded){const totals=financeSummary(rows);if(!totals.length)add('Es sind noch keine Einnahmen oder Ausgaben eingetragen. Das bedeutet nicht, dass du keine Ausgaben hast.','No income or expenses have been entered. This does not mean you have no expenses.');for(const v of totals){const money=n=>(n/100).toLocaleString(en?'en':'de',{style:'currency',currency:v.currency});add('Bisher eingetragen: '+money(v.income)+' Einnahmen, '+money(v.expense)+' Ausgaben. Unterschied: '+money(v.net)+'.','Recorded so far: '+money(v.income)+' income, '+money(v.expense)+' expenses. Difference: '+money(v.net)+'.');}}
 if(active==='calendar'){plan();if(cloudLoaded){const nextDates=dated.filter(x=>x.row.date>=today&&!done.has(x.row.status)).slice(0,3);add('Im privaten Terminplan stehen '+dated.filter(x=>x.row.date>=today&&!done.has(x.row.status)).length+' kommende Einträge.','Your private schedule contains '+dated.filter(x=>x.row.date>=today&&!done.has(x.row.status)).length+' upcoming items.');for(const x of nextDates)add(day(x.row.date)+': '+x.row.title,day(x.row.date)+': '+x.row.title);}}
 if(active==='goals'&&cloudLoaded)for(const r of rows.slice(0,3)){const p=goalProgress(r);if(p)add(r.title+': '+fmt(p.percent)+' % des eingetragenen Ziels erreicht.',r.title+': '+fmt(p.percent)+'% of the recorded goal reached.');}
 if(['overview','approvals'].includes(active)&&cloudLoaded){const a=approvalEntries(registers);add('Es warten '+a.length+' erfasste Einträge auf eine Freigabe.','There are '+a.length+' recorded items awaiting approval.');}
 if(active==='creative'&&provider?.drive.status==='ok')add('Im gespeicherten Medienverzeichnis sind '+provider.drive.items.length+' Medien und Ordner erfasst (begrenzte Liste, Stand '+providerDate()+').','The saved media inventory contains '+provider.drive.items.length+' media items and folders (limited list, as of '+providerDate()+').');
 if(active==='newsletter'&&cloudLoaded&&rows.length){for(const r of rows.slice(0,3)){const fields=[['delivered',t('zugestellt','delivered')],['opened',t('geöffnet','opened')],['clicked',t('angeklickt','clicked')]].filter(([k])=>r[k]!==''&&r[k]!=null&&Number.isSafeInteger(Number(r[k]))&&Number(r[k])>=0);if(fields.length)add(r.title+': '+fields.map(([k,l])=>fmt(Number(r[k]))+' '+l).join(', ')+' (manuell erfasst).',r.title+': '+fields.map(([k,l])=>fmt(Number(r[k]))+' '+l).join(', ')+' (entered manually).');}}
 if(active==='newsletter')warn('Automatische Versand-, Öffnungs- und Klickzahlen von Brevo sind noch nicht bestätigt.','Automatic Brevo send, open and click figures are not confirmed yet.');
 if(active==='automation'){if(feed)add('Der letzte gespeicherte Tagesbericht stammt vom '+day(feed.generatedAt)+'.','The last saved daily report is dated '+day(feed.generatedAt)+'.');else warn('Ein automatischer Tagesbericht wurde noch nicht gespeichert.','No automatic daily report has been saved yet.');}
 if(active==='activity')add('In dieser Sitzung wurden '+activity.length+' Aktionen protokolliert.','This session recorded '+activity.length+' actions.');
 if(active==='assistant')add('Hier kannst du eine Aufgabe für ChatGPT vorbereiten. Es wird nichts automatisch übertragen.','Here you can prepare a task for ChatGPT. Nothing is transferred automatically.');
 if(cloudLoaded&&rows.length&&active!=='finance'&&active!=='amazon')add('Im privaten Arbeitsregister stehen '+rows.length+' Einträge'+(activeRows.length?', davon '+activeRows.length+' noch nicht abgeschlossen':'')+'.','Your private work register contains '+rows.length+' entries'+(activeRows.length?', '+activeRows.length+' unfinished':'')+'.');
 if(cloudLoaded&&activeRows.length&& !['finance','amazon','goals','calendar','approvals','overview','newsletter'].includes(active)){const upcoming=activeRows.filter(r=>r.date&&r.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];if(upcoming)add('Als Nächstes steht an: '+upcoming.title+' ('+day(upcoming.date)+').','Next on the schedule: '+upcoming.title+' ('+day(upcoming.date)+').');}
 if(cloudLoaded&&open.length)warn('Du hast '+open.length+' offene eigene Arbeitseinträge.','You have '+open.length+' open workspace items.');
 if(cloudLoaded&&overdue.length)warn(overdue.length+' eingetragene Termine sind überfällig.',''+overdue.length+' recorded dates are overdue.');
 if(!paragraphs.length)add('Für diesen Bereich gibt es noch keinen bestätigten Bericht. Du kannst unten Einträge ergänzen oder vorhandene Daten abrufen.','There is no confirmed report for this area yet. Add entries or load existing data below.');
 return {paragraphs,attention:[...new Set(attention)],next};
}
