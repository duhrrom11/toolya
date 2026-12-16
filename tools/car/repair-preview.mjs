const dayMs=86_400_000;
function dateStamp(text){
 if(typeof text!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(text))return NaN;
 const stamp=Date.parse(text);
 return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===text?stamp:NaN;
}
export function annualHistory(events,id,today){
 const now=dateStamp(today);
 let total=0,count=0;
 for(const row of events){
  if(row.carId!==id||typeof row.cost!=='number'||!Number.isFinite(row.cost)||row.cost<=0)continue;
  const event=dateStamp(row.date),cents=Math.round(row.cost*100);
  if(!Number.isSafeInteger(cents)||!(event<=now&&event>now-365*dayMs))continue;
  total+=cents;count++;
 }
 return count&&Number.isSafeInteger(total)?{total,count}:null;
}
const parseEuro=value=>{
 const m=/^(\d{1,7})(?:[,.](\d{1,2}))?$/.exec(String(value??'').trim());
 return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):null;
};
export function repairScenario(fields){
 const [repair,running,replacement,sale,replacementRunning]=fields.map(parseEuro);
 if([repair,running,replacement,sale,replacementRunning].some(x=>x==null))return null;
 const keep=repair+running, change=replacement-sale+replacementRunning;
 return {keep,change,difference:change-keep};
}
export function ownershipScenario(fields,keepValue,replaceValue){
 const cash=repairScenario(fields),ownValue=parseEuro(fields[3]);
 if(!cash)return null;
 if(!String(keepValue??'').trim()&&!String(replaceValue??'').trim())return {cash,ownership:null,incomplete:false};
 const endKeep=parseEuro(keepValue),endReplace=parseEuro(replaceValue);
 if(endKeep===null||endReplace===null)return {cash,ownership:null,incomplete:true};
 const keep=cash.keep+ownValue-endKeep,change=cash.change+ownValue-endReplace;
 return {cash,ownership:{keep,change,difference:change-keep},incomplete:false};
}
export function mountRepairPreview(root,snapshot,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const money=new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'});
 root.append(el('p',t('Vergleiche den Geldabfluss in den nächsten 12 Monaten. Mit eigenen Restwerten kannst du zusätzlich die Kosten inklusive Wertänderung vergleichen. Toolya schätzt keine Fahrzeugwerte.',
 'Compare cash out over the next 12 months. Add your own resale estimates to compare costs including changes in value. Toolya does not estimate vehicle values.')));
 if(!snapshot.cars.length){root.append(el('p',t('Lege zuerst ein Fahrzeug an.','Add a vehicle first.')));return;}
 const src=JSON.stringify(snapshot),form=el('form'),select=el('select'),history=el('p'),status=el('p');
 status.setAttribute('role','status');
 const field=(title,input,host=form)=>{const label=el('label',title);label.append(input);host.append(label);};
 snapshot.cars.forEach((car,i)=>select.append(new Option(car.name||t('Fahrzeug','Vehicle'),String(i))));
 field(t('Fahrzeug','Vehicle'),select);form.append(history);
 const copy=el('button',t('Historische Summe zum Bearbeiten übernehmen','Use recorded costs as an editable starting point'));
 copy.type='button';form.append(copy);
 const fields=[
  t('Anstehende Reparatur (€)','Upcoming repair (€)'),
  t('Weitere Kosten für das aktuelle Auto (€)','Other costs for your current car (€)'),
  t('Kaufpreis des Ersatzautos (€)','Replacement purchase price (€)'),
  t('Verkaufserlös des aktuellen Autos (€)','Sale proceeds for your current car (€)'),
  t('Weitere Kosten für das Ersatzauto (€)','Other costs for the replacement car (€)')
 ].map(title=>{const input=el('input');input.inputMode='decimal';input.required=true;input.maxLength=10;field(title,input);return input;});
 const advanced=el('details');
 advanced.append(el('summary',t('Geschätzte Werte nach 12 Monaten ergänzen','Add estimated values after 12 months')));
 advanced.append(el('p',t('Als heutigen Wert des alten Autos verwendet die Rechnung deinen eingetragenen Verkaufserlös. Finanzierungskosten, falls relevant, gehören in die weiteren Kosten.',
  'The calculation uses the sale proceeds you entered as your current car’s value today. Include any financing costs under other costs.')));
 const residual=[
  t('Wert des behaltenen Autos nach 12 Monaten (€)','Value of the kept car after 12 months (€)'),
  t('Wert des Ersatzautos nach 12 Monaten (€)','Value of the replacement after 12 months (€)')
 ].map(title=>{const input=el('input');input.inputMode='decimal';input.maxLength=10;field(title,input,advanced);return input;});
 form.append(advanced);
 const today=new Date();
 const localDate=[today.getFullYear(),today.getMonth()+1,today.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
 let known;
 const renderHistory=()=>{
  known=annualHistory(snapshot.events,snapshot.cars[Number(select.value)].id,localDate);
  history.textContent=known?t('Erfasst in den letzten 365 Tagen: ','Recorded over the past 365 days: ')+money.format(known.total/100)+t('. Prüfe fehlende und einmalige Posten, bevor du den Betrag nutzt.','. Check for missing and one-off costs before using this figure.')
    :t('Keine bezifferten Kosten der letzten 365 Tage gefunden.','No recorded costs found for the past 365 days.');
  copy.disabled=!known;
 };
 const submit=el('button',t('Kosten vergleichen','Compare costs'));
 form.append(submit,status);root.append(form);renderHistory();
 const stillCurrent=()=>{
  if(JSON.stringify(current())===src)return true;
  form.replaceChildren(status);
  status.textContent=t('Die Fahrzeugdaten haben sich geändert. Öffne den Vergleich erneut.','The vehicle data changed. Reopen the comparison.');
  return false;
 };
 copy.onclick=()=>{if(stillCurrent()&&known){fields[1].value=(known.total/100).toFixed(2);fields[1].focus();status.textContent='';}};
 select.onchange=()=>{[...fields,...residual].forEach(input=>{input.value='';});renderHistory();};
 form.oninput=()=>{status.textContent='';};
 form.onsubmit=event=>{
  event.preventDefault();
  if(!stillCurrent())return;
  const result=ownershipScenario(fields.map(input=>input.value),...residual.map(input=>input.value));
  if(!result){status.textContent=t('Gib für jeden Posten einen Betrag ein, bei Bedarf 0.','Enter an amount for each item, using 0 where appropriate.');return;}
  const fmt=c=>money.format(c/100);
  const summary=(cost,lead)=>lead+t('Reparieren und behalten: ','Repair and keep: ')+fmt(cost.keep)+
    t(' · Ersetzen: ',' · Replace: ')+fmt(cost.change)+
    t(' · Unterschied: ',' · Difference: ')+fmt(Math.abs(cost.difference))+'.';
  status.replaceChildren(el('p',summary(result.cash,t('Geldabfluss. ','Cash out. '))));
  if(result.ownership)status.append(el('p',summary(result.ownership,t('Mit deinen geschätzten Restwerten. ','Using your estimated resale values. '))));
  else if(result.incomplete)status.append(el('p',t('Für den Vergleich mit Wertänderung bitte beide Restwerte ergänzen.',
    'Enter both resale estimates to compare changes in value.')));
 };
}
