// Read-only internal monitoring snapshot. Never claim external delivery or continuous uptime.
const count=(n,max=10000000)=>{if(!Number.isSafeInteger(n)||n<0||n>max)throw Error('Invalid count');return n;};
const stamp=(v,optional=false)=>{if(v===null&&optional)return null;if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v)))throw Error('Invalid timestamp');return new Date(v).toISOString();};
const kinds=['three_failed_runs','overdue_pending','stalled_scan','slow_dispatch','missing_dispatch'];
const names=['dashboard-monitor-watchdog','dashboard-push-dispatch'];
export function validateMonitoringFeed(v){
 if(v?.format!=='toolya-monitoring-feed-v1')throw Error('Invalid format');
 const generatedAt=stamp(v.generatedAt),end=Date.parse(generatedAt),start=end-86400000;
 const within=(value)=>{const s=stamp(value,true);if(s!==null&&(Date.parse(s)<start||Date.parse(s)>end+1000))throw Error('Outside observation window');return s;};
 const d=v.dispatcher,samples=count(d?.samples),ok=count(d.ok),errors=count(d.errors),earliest=within(d.earliest),latest=within(d.latest),max_ms=d.max_ms===null?null:count(d.max_ms),mean_ms=d.mean_ms===null?null:count(d.mean_ms);
 if(ok+errors!==samples||(samples===0?[earliest,latest,max_ms,mean_ms].some(x=>x!==null):!earliest||!latest||earliest>latest||max_ms===null||mean_ms===null||mean_ms>max_ms))throw Error('Invalid dispatcher totals');
 if(!Array.isArray(v.cron)||v.cron.length!==2)throw Error('Invalid cron list');
 const cron=names.map(name=>{const matches=v.cron.filter(j=>j?.name===name);if(matches.length!==1)throw Error('Invalid job');const j=matches[0],samples=count(j.samples),succeeded=count(j.succeeded),failed=count(j.failed),latest=within(j.latest);if(typeof j.active!=='boolean'||succeeded+failed>samples||(samples===0)!==(latest===null))throw Error('Invalid cron totals');return {name,active:j.active,samples,succeeded,failed,latest};});
 if(!Array.isArray(v.alerts)||v.alerts.length>5)throw Error('Invalid alert list');
 const alerts=v.alerts.map(a=>{if(!kinds.includes(a?.kind)||typeof a.pending!=='boolean')throw Error('Invalid alert');const last_sent_at=stamp(a.last_sent_at,true);if(last_sent_at&&Date.parse(last_sent_at)>end+1000)throw Error('Future alert');return {kind:a.kind,pending:a.pending,attempts:count(a.attempts,10),last_sent_at};});
 if(new Set(alerts.map(a=>a.kind)).size!==alerts.length)throw Error('Duplicate alert');
 return {format:v.format,generatedAt,dispatcher:{samples,ok,errors,earliest,latest,max_ms,mean_ms},cron,alerts};
}
export function monitoringState(feed,now=Date.now()){
 if(!feed)return 'missing';
 const age=now-Date.parse(feed.generatedAt);
 if(!Number.isFinite(age)||age<0||age>36*3600000)return 'stale';
 if(feed.dispatcher.errors||feed.alerts.some(a=>a.pending)||feed.cron.some(j=>!j.active||j.failed))return 'attention';
 if(!feed.dispatcher.samples||!feed.dispatcher.latest||Date.parse(feed.generatedAt)-Date.parse(feed.dispatcher.latest)>300000||feed.cron.some(j=>!j.samples||!j.latest||Date.parse(feed.generatedAt)-Date.parse(j.latest)>300000))return 'incomplete';
 return 'observed';
}
export function renderMonitoring(ctx){
 const {active,monitoring,monitoringStatus,en,card,el,note,button,onReload,busy,save}=ctx;
 if(!['overview','security','development','connections','automation'].includes(active))return;
 const t=(de,english)=>en?english:de,fmt=n=>n===null?'—':Number(n).toLocaleString(en?'en':'de');
 const c=card(t('Interne Monitoring-Zentrale','Internal monitoring center'));
 note(c,t('Privater Bericht aus vorhandenen Supabase-Protokollen. Kein Live-Ping, keine Testmail, keine dauerhafte Verfügbarkeitsgarantie.','Private report from existing Supabase logs. No live ping, test email or continuous availability guarantee.'));
 const reload=button(t('Gespeicherten Betriebsbericht laden','Load saved operations report'),onReload);reload.disabled=busy;c.append(reload);
 if(!monitoring){note(c,monitoringStatus||t('Noch kein Betriebsbericht gespeichert.','No operations report saved yet.'));return;}
 const state=monitoringState(monitoring),d=monitoring.dispatcher;
 const labels={observed:t('Beobachtungen ohne gemeldete Fehler','Observations without reported errors'),attention:t('Prüfbedarf im gespeicherten Bericht','Attention required in saved report'),incomplete:t('Unvollständige Beobachtungen','Incomplete observations'),stale:t('Bericht veraltet oder Zeit ungültig','Stale report or invalid timestamp')};
 note(c,labels[state]+' · '+monitoring.generatedAt);
 note(c,t('Abfragefenster: 24 Stunden; nur tatsächlich aufgezeichnete Beobachtungen.','Query window: 24 hours; recorded observations only.'));
 const g=el('div','operator-grid');c.append(g);
 for(const [label,value] of [[t('HTTP 200','HTTP 200'),fmt(d.ok)+' / '+fmt(d.samples)],[t('HTTP-Fehler','HTTP errors'),fmt(d.errors)],[t('Mittlere Dauer (ms)','Mean duration (ms)'),fmt(d.mean_ms)],[t('Maximale Dauer (ms)','Maximum duration (ms)'),fmt(d.max_ms)],[t('Offene Alarmarten','Pending alert types'),fmt(monitoring.alerts.filter(a=>a.pending).length)]]){
  const m=el('div','operator-metric');m.append(el('span','',label),el('strong','',value));g.append(m);
 }
 note(c,t('Erste / letzte Dispatcher-Beobachtung: ','First / last dispatcher observation: ')+(d.earliest||'—')+' / '+(d.latest||'—'));
 for(const j of monitoring.cron)note(c,j.name+' · '+(j.active?t('aktiv','active'):t('inaktiv','inactive'))+' · '+fmt(j.succeeded)+' / '+fmt(j.samples)+' '+t('erfolgreich','successful')+' · '+fmt(j.failed)+' '+t('fehlgeschlagen','failed')+' · '+(j.latest||'—'));
 const alerts=el('details','operator-details');alerts.append(el('summary','',t('Interne Alarmhistorie','Internal alert history')+' · '+monitoring.alerts.length));for(const a of monitoring.alerts)note(alerts,a.kind+' · '+(a.pending?t('offen','pending'):t('nicht offen','not pending'))+' · '+t('Versuche: ','Attempts: ')+a.attempts+' · '+t('Letzter bestätigter Sendererfolg: ','Last acknowledged sender success: ')+(a.last_sent_at||'—'));c.append(alerts);
 note(c,t('Healthchecks-Empfang und Brevo-Zustellung/Öffnungen sind nicht durch diese internen Daten bestätigt.','Healthchecks receipt and Brevo delivery/opens are not confirmed by these internal records.'));
 c.append(button(t('Betriebsbericht exportieren','Export operations report'),()=>save('toolya-monitoring.json',JSON.stringify(monitoring,null,2))));
}
