// Private offline analysis and backup helpers. No network, provider writes, or new storage.
import {moneyCents} from './operator-registers.mjs';
import {isoDay} from './operator-social-analytics.mjs';
export const BACKUP_FORMAT='toolya-control-center-backup-v1';
export function makeBackup(workspace,validate,now=new Date()){
 const snapshot=validate(workspace);
 return {format:BACKUP_FORMAT,createdAt:now.toISOString(),workspace:snapshot};
}
export function readBackup(value,validate){
 if(!value||value.format!==BACKUP_FORMAT||typeof value.createdAt!=='string'||!Number.isFinite(Date.parse(value.createdAt)))throw Error('Backup format');
 const w=value.workspace;
 if(!w||!Object.hasOwn(w,'records')||!Object.hasOwn(w,'social')||!Object.hasOwn(w,'registers'))throw Error('Incomplete backup');
 const validated=validate(w);
 if(new TextEncoder().encode(JSON.stringify(validated)).byteLength>3_800_000)throw Error('Backup exceeds safe storage limit');
 return validated;
}
export function backupCounts(w){
 return {records:w.records.length,channels:Object.keys(w.social).length,registers:Object.values(w.registers||{}).reduce((n,a)=>n+a.length,0)};
}
export function financePeriods(rows){
 return [...new Set(rows.filter(r=>isoDay(r.date)).map(r=>r.date.slice(0,7)))].sort().reverse();
}
export function financeBreakdown(rows,month='all'){
 if(month!=='all'&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Invalid month');
 const totals=new Map(),categories=new Map();
 for(const r of rows){
  if(!isoDay(r.date)||(month!=='all'&&!r.date.startsWith(month+'-')))continue;
  const cents=moneyCents(r.amount);
  if(cents===null||!['income','expense'].includes(r.direction)||!['EUR','USD','GBP','CHF','CAD','AUD'].includes(r.currency))continue;
  const v=totals.get(r.currency)||{currency:r.currency,income:0,expense:0,count:0};
  v[r.direction]+=cents;v.count++;totals.set(r.currency,v);
  const category=String(r.category||'—'),key=JSON.stringify([r.currency,r.direction,category]);
  const c=categories.get(key)||{currency:r.currency,direction:r.direction,category,cents:0,count:0};
  c.cents+=cents;c.count++;categories.set(key,c);
 }
 return {totals:[...totals.values()].map(v=>({...v,net:v.income-v.expense})).sort((a,b)=>a.currency.localeCompare(b.currency)),categories:[...categories.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||b.cents-a.cents||a.category.localeCompare(b.category))};
}
export function renderFinanceReport(ctx){
 const {active,registers,en,card,el,note,button,save,csvExport}=ctx;
 if(active!=='finance')return;
 const t=(de,english)=>en?english:de,locale=en?'en':'de',rows=registers.finance||[];
 const c=card(t('Monats- und Kategorienauswertung','Monthly and category report'));
 note(c,t('Nur manuell erfasste Buchungen. Beträge werden je Währung getrennt in Cent berechnet; keine Kontenanbindung und keine Wechselkurse.','Manual bookings only. Amounts calculated in cents separately by currency; no bank connection or exchange rates.'));
 const select=el('select','operator-input');select.setAttribute('aria-label',t('Buchungsmonat','Booking month'));
 for(const m of ['all',...financePeriods(rows)]){const o=el('option','',m==='all'?t('Alle Monate','All months'):m);o.value=m;o.selected=m==='all';select.append(o);}
 const output=el('div','operator-results');c.append(select,output);
 const fmt=(n,currency)=>(n/100).toLocaleString(locale,{style:'currency',currency});
 function draw(){
  output.replaceChildren();const r=financeBreakdown(rows,select.value||'all');
  if(!r.totals.length){note(output,t('Keine erfassten Buchungen für diesen Zeitraum.','No recorded bookings for this period.'));return;}
  const grid=el('div','operator-grid');for(const v of r.totals){const tile=el('div','operator-metric');tile.append(el('span','',v.currency),el('strong','',fmt(v.net,v.currency)),el('p','',t('Einnahmen: ','Income: ')+fmt(v.income,v.currency)),el('p','',t('Ausgaben: ','Expenses: ')+fmt(v.expense,v.currency)),el('p','',v.count+t(' Buchungen',' bookings')));grid.append(tile);}output.append(grid);
  const d=el('details','operator-details');d.append(el('summary','',t('Kategorien','Categories')+' · '+r.categories.length));
  for(const item of r.categories)d.append(el('p','',item.currency+' · '+(item.direction==='income'?t('Einnahme','Income'):t('Ausgabe','Expense'))+' · '+item.category+' · '+fmt(item.cents,item.currency)+' ('+item.count+')'));output.append(d);
  output.append(button(t('Auswertung als CSV','Export report CSV'),()=>save('toolya-finance-report.csv',csvExport(r.categories.map(x=>({...x,amount:(x.cents/100).toFixed(2)}))),'text/csv')));
 }
 select.addEventListener('change',draw);draw();
}
