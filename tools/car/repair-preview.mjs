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
export function repairScenario(fields){
 const [repair,running,replacement,sale,replacementRunning]=fields.map(value=>{
  const m=/^(\d{1,7})(?:[,.](\d{1,2}))?$/.exec(String(value??'').trim());
  return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):null;
 });
 if([repair,running,replacement,sale,replacementRunning].includes(null))return null;
 const keep=repair+running, change=replacement-sale+replacementRunning;
 return {keep,change,difference:change-keep};
}
export function mountRepairPreview(root,snapshot,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const money=new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'});
 root.append(el('p',t('Vergleiche, wie viel Geld in den nächsten 12 Monaten abfließt. Das ist keine Bewertung des Fahrzeugs: Restwerte nach 12 Monaten sind nicht eingerechnet.',
 'Compare cash out over the next 12 months. This is not a vehicle valuation: the remaining value after 12 months is not included.')));
 if(!snapshot.cars.length){root.append(el('p',t('Lege zuerst ein Fahrzeug an.','Add a vehicle first.')));return;}
 const src=JSON.stringify(snapshot),form=el('form'),select=el('select'),history=el('p'),status=el('p');
 status.setAttribute('role','status');
 const field=(title,input)=>{const label=el('label',title);label.append(input);form.append(label);};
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
 select.onchange=()=>{fields.forEach(input=>{input.value='';});renderHistory();};
 form.oninput=()=>{status.textContent='';};
 form.onsubmit=event=>{
  event.preventDefault();
  if(!stillCurrent())return;
  const result=repairScenario(fields.map(input=>input.value));
  if(!result){status.textContent=t('Gib für jeden Posten einen Betrag ein, bei Bedarf 0.','Enter an amount for each item, using 0 where appropriate.');return;}
  status.textContent=t('Reparieren und behalten: ','Repair and keep: ')+money.format(result.keep/100)+
    t(' · Ersetzen: ',' · Replace: ')+money.format(result.change/100)+
    t(' · Unterschied: ',' · Difference: ')+money.format(Math.abs(result.difference)/100)+'.';
 };
}
