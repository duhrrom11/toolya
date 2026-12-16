export function costDifference(row,enteredPrice,days){
 const priceText=String(enteredPrice??'').trim();
 if(!row||!/^\d{1,5}(?:[.,]\d{1,5})?$/.test(priceText)||
    !Number.isInteger(days)||days<1||days>365||
    !Number.isFinite(row.annualUnits)||row.annualUnits<0||
    !Number.isFinite(row.price)||row.price<0)return null;
 const prospective=Number(priceText.replace(',','.'));
 const difference=Math.round(row.annualUnits*days/365*(prospective-row.price)*100);
 return Number.isSafeInteger(difference)?difference:null;
}
const fixedCents=value=>{
 const m=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(String(value??'').trim());
 return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):null;
};
export function tariffDifference(row,enteredPrice,days,currentFixed,newFixed){
 const usage=costDifference(row,enteredPrice,days);
 if(usage===null)return null;
 if(!String(currentFixed??'').trim()&&!String(newFixed??'').trim())return {usage,fixed:null,total:usage};
 const before=fixedCents(currentFixed),after=fixedCents(newFixed);
 if(before===null||after===null||!Number.isSafeInteger(usage+after-before))return null;
 return {usage,fixed:after-before,total:usage+after-before};
}
export function mountTariffPreview(root,rows,en,current){
 const t=(de,english)=>en?english:de;
 const labelNames={Strom:t('Strom (HT / Einzeltarif)','Electricity (day / single rate)'),Kaltwasser:t('Kaltwasser','Cold water'),Gas:t('Gas','Gas')};
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const money=new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'});
 root.append(el('p',t('Was macht ein anderer Arbeitspreis aus? Die Rechnung nutzt deine bestehende Verbrauchsprognose. Grundpreise kannst du ergänzen. Abschläge und saisonale Änderungen bleiben außen vor.',
  'How much would a different unit rate change your costs? This uses your existing consumption forecast. You can add standing charges; advance payments and seasonal changes are excluded.')));
 const source=JSON.stringify(rows);
 if(!rows.length){root.append(el('p',t('Du brauchst eine Verbrauchsprognose mit hinterlegtem Arbeitspreis.','You need a consumption forecast with a saved unit rate.')));return;}
 const form=el('form'),select=el('select'),price=el('input'),days=el('input'),status=el('p'),context=el('p');
 const field=(title,input,host=form)=>{const label=el('label',title);label.append(input);host.append(label);};
 for(const [i,row] of rows.entries())select.append(new Option(labelNames[row.type],String(i)));
 field(t('Zählerart','Meter type'),select);
 field(t('Neuer Arbeitspreis','New unit rate'),price);
 field(t('Tage zum neuen Preis (1–365)','Days at the new rate (1–365)'),days);
 price.inputMode='decimal';price.required=true;price.maxLength=11;price.setAttribute('aria-describedby','premium-meter-assumptions');
 days.type='number';days.min='1';days.max='365';days.value='365';days.required=true;
 context.id='premium-meter-assumptions';
 status.setAttribute('role','status');
 const fixed=el('details'),oldFixed=el('input'),newFixed=el('input'),fixedMessage=el('p');
 fixed.append(el('summary',t('Grundpreise für denselben Zeitraum ergänzen','Add standing charges for the same period')));
 fixed.append(el('p',t('Trage pro Tarif den gesamten Grundpreis für die oben gewählten Tage ein, nicht den Monats- oder Jahrespreis. Kein Grundpreis? Trage 0 ein.',
  'For each tariff, enter the total standing charge for the selected days, not the monthly or annual rate. If there is no charge, enter 0.')));
 for(const field of [oldFixed,newFixed]){field.inputMode='decimal';field.maxLength=10;}
 field(t('Bisheriger Grundpreis für alle Tage (€)','Current total standing charge (€)'),oldFixed,fixed);
 field(t('Neuer Grundpreis für alle Tage (€)','New total standing charge (€)'),newFixed,fixed);
 fixedMessage.setAttribute('role','status');fixed.append(fixedMessage);
 form.append(context,fixed,el('button',t('Unterschied berechnen','Calculate difference')),status);
 const assumptions=()=>{
  const row=rows[Number(select.value)],unit=row.type==='Kaltwasser'?'m³':'kWh';
  const formatted=new Intl.NumberFormat(en?'en-IE':'de-DE',{maximumFractionDigits:5}).format(row.price);
  context.textContent=t('Bisher: ','Current: ')+formatted+' € / '+unit+' · '+
   t('Prognose aus '+row.sampleDays+' Messtagen.','Forecast based on '+row.sampleDays+' days of readings.');
 };
 assumptions();root.append(form);
 const resetFixed=()=>{
  if(!oldFixed.value&&!newFixed.value)return;
  oldFixed.value=newFixed.value='';
  fixedMessage.textContent=t('Zeitraum oder Zähler geändert. Trage beide Grundpreise erneut passend ein.',
   'The period or meter changed. Enter both standing charges again for this comparison.');
 };
 form.oninput=()=>{status.textContent='';fixedMessage.textContent='';};
 days.onchange=resetFixed;
 select.onchange=()=>{price.value='';resetFixed();assumptions();};
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==source){
   form.replaceChildren(status);
   status.textContent=t('Die Prognose hat sich geändert. Öffne den Vergleich erneut.','The forecast changed. Reopen the comparison.');
   return;
  }
  const result=tariffDifference(rows[Number(select.value)],price.value,days.valueAsNumber,oldFixed.value,newFixed.value);
  if(!result){status.textContent=t('Prüfe Arbeitspreis und Tage. Trage beide Grundpreise ein oder lass beide leer.',
   'Check the unit rate and days. Enter both standing charges or leave both blank.');return;}
  const difference=result.total, amount=money.format(Math.abs(difference)/100);
  const old= difference>0?t('Geschätzt '+amount+' mehr.','Estimated '+amount+' more.')
   :difference<0?t('Geschätzt '+amount+' weniger.','Estimated '+amount+' less.')
   :result.fixed===null?t('Kein Unterschied bei den Verbrauchskosten.','No difference in usage costs.')
    :t('Geschätzt gleich teuer.','Estimated to cost the same.');
  const signed=x=>(x>0?'+':'')+money.format(x/100);
  status.textContent=old+(result.fixed===null?'':t(' Verbrauch: ',' Usage: ')+signed(result.usage)+
   t('. Grundpreise: ','. Standing charges: ')+signed(result.fixed)+'.');
 };
}
