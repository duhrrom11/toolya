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
export function mountTariffPreview(root,rows,en,current){
 const t=(de,english)=>en?english:de;
 const labelNames={Strom:t('Strom (HT / Einzeltarif)','Electricity (day / single rate)'),Kaltwasser:t('Kaltwasser','Cold water'),Gas:t('Gas','Gas')};
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const money=new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'});
 root.append(el('p',t('Was macht ein anderer Arbeitspreis aus? Die Rechnung nutzt deine bestehende Verbrauchsprognose. Grundpreis, Abschläge und saisonale Änderungen bleiben außen vor.',
  'How much would a different unit rate change your costs? This uses your existing consumption forecast and excludes standing charges, advance payments and seasonal changes.')));
 const source=JSON.stringify(rows);
 if(!rows.length){root.append(el('p',t('Du brauchst eine Verbrauchsprognose mit hinterlegtem Arbeitspreis.','You need a consumption forecast with a saved unit rate.')));return;}
 const form=el('form'),select=el('select'),price=el('input'),days=el('input'),status=el('p'),context=el('p');
 const field=(title,input)=>{const label=el('label',title);label.append(input);form.append(label);};
 for(const [i,row] of rows.entries())select.append(new Option(labelNames[row.type],String(i)));
 field(t('Zählerart','Meter type'),select);
 field(t('Neuer Arbeitspreis','New unit rate'),price);
 field(t('Tage zum neuen Preis (1–365)','Days at the new rate (1–365)'),days);
 price.inputMode='decimal';price.required=true;price.maxLength=11;price.setAttribute('aria-describedby','premium-meter-assumptions');
 days.type='number';days.min='1';days.max='365';days.value='365';days.required=true;
 context.id='premium-meter-assumptions';
 status.setAttribute('role','status');
 form.append(context,el('button',t('Unterschied berechnen','Calculate difference')),status);
 const assumptions=()=>{
  const row=rows[Number(select.value)],unit=row.type==='Kaltwasser'?'m³':'kWh';
  const formatted=new Intl.NumberFormat(en?'en-IE':'de-DE',{maximumFractionDigits:5}).format(row.price);
  context.textContent=t('Bisher: ','Current: ')+formatted+' € / '+unit+' · '+
   t('Prognose aus '+row.sampleDays+' Messtagen.','Forecast based on '+row.sampleDays+' days of readings.');
 };
 assumptions();root.append(form);
 form.oninput=()=>{status.textContent='';};
 select.onchange=()=>{price.value='';assumptions();};
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==source){
   form.replaceChildren(status);
   status.textContent=t('Die Prognose hat sich geändert. Öffne den Vergleich erneut.','The forecast changed. Reopen the comparison.');
   return;
  }
  const difference=costDifference(rows[Number(select.value)],price.value,days.valueAsNumber);
  if(difference===null){status.textContent=t('Gib einen gültigen Preis und eine gültige Anzahl Tage ein.','Enter a valid rate and number of days.');return;}
  const amount=money.format(Math.abs(difference)/100);
  status.textContent=difference>0?t('Geschätzt '+amount+' mehr.','Estimated '+amount+' more.')
   :difference<0?t('Geschätzt '+amount+' weniger.','Estimated '+amount+' less.')
   :t('Kein Unterschied bei den Verbrauchskosten.','No difference in usage costs.');
 };
}
