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
// Annual projection at the saved rate. Never infer payments from scheduled amounts.
export function estimatedBill(row,standing,paid){
 const fixed=fixedCents(standing),credit=fixedCents(paid);
 if(fixed===null||credit===null||!Number.isFinite(row?.annualUnits)||row.annualUnits<0||
    !Number.isFinite(row.price)||row.price<0)return null;
 const raw=row.annualUnits*row.price*100;
 const usage=Math.round(raw+Number.EPSILON*raw);
 const total=usage+fixed;
 return Number.isSafeInteger(total)?{usage,total,balance:total-credit}:null;
}
const isoDay=value=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value??''))return null;
 const n=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n:null;
};
const scaledDecimal=(value,whole,scale)=>{
 const match=new RegExp('^(\\d{1,'+whole+'})(?:[.,](\\d{1,'+scale+'}))?$').exec(String(value??'').trim());
 return match?BigInt(match[1])*10n**BigInt(scale)+BigInt((match[2]||'').padEnd(scale,'0')):null;
};
// An invoice check, not a forecast or ledger entry. Every payment must be explicitly confirmed.
export function reconcileBill({from,to,units,rate,standing,payments,noPayments=false}){
 const start=isoDay(from),end=isoDay(to),quantity=scaledDecimal(units,7,3),unitPrice=scaledDecimal(rate,5,5);
 const fixed=fixedCents(standing);
 if(start===null||end===null||end<start||end-start>731*86400000||quantity===null||unitPrice===null||
    fixed===null||!Array.isArray(payments)||payments.length>30||(!payments.length&&!noPayments)||(payments.length&&noPayments))return null;
 // Both fixed charges and confirmed payments are whole cents; round consumption once.
 const usage=Number((quantity*unitPrice+500000n)/1000000n),total=usage+fixed;
 if(!Number.isSafeInteger(total))return null;
 const seen=new Set();let credit=0;
 for(const receipt of payments){
  const key=String(receipt?.proof??'').trim().normalize('NFKC').toLowerCase();
  const amount=fixedCents(receipt?.amount);
  if(!key||key.length>40||amount===null||amount<=0)return null;
  if(seen.has(key))return {error:'duplicate-proof'};
  seen.add(key);credit+=amount;
 }
 if(!Number.isSafeInteger(credit))return null;
 return {days:(end-start)/86400000+1,usage,total,paid:credit,balance:total-credit,count:seen.size};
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
 const bill=el('details'),standing=el('input'),paid=el('input'),estimate=el('p');
 bill.append(el('summary',t('Jahresrechnung abschätzen','Estimate annual bill')),
  el('p',t('Für 12 Monate zum bisherigen Preis. Zähle nur tatsächlich gezahlte Abschläge für diesen Zeitraum. Es wird nichts gebucht.',
   'For 12 months at the current rate. Include only payments already made for this period. No transactions are created.')));
 for(const input of [standing,paid]){input.inputMode='decimal';input.maxLength=10;}
 field(t('Grundpreis im Jahr (€)','Annual standing charge (€)'),standing,bill);
 field(t('Schon gezahlt (€)','Already paid (€)'),paid,bill);
 estimate.setAttribute('role','status');
 const calculate=el('button',t('Restbetrag schätzen','Estimate balance'));
 calculate.type='button';
 bill.append(calculate,estimate);
 bill.oninput=()=>{estimate.textContent='';};
 calculate.onclick=()=>{
  if(!valid())return;
  const result=estimatedBill(rows[Number(select.value)],standing.value,paid.value);
  if(!result){estimate.textContent=t('Trage beide Beträge ein, bei Bedarf 0.','Enter both amounts, including 0 where applicable.');return;}
  const fmt=c=>money.format(c/100);
  estimate.textContent=t('Verbrauchskosten ','Usage cost ')+fmt(result.usage)+
   t(' · Gesamt ',' · Total ')+fmt(result.total)+
   (result.balance===0?t(' · Ausgeglichen',' · Paid in full'):
    (result.balance>0?t(' · Noch offen ',' · Still due '):t(' · Guthaben ',' · Credit '))+fmt(Math.abs(result.balance)));
 };
 bill.onkeydown=event=>{
  if(event.key==='Enter'&&event.target.tagName==='INPUT'){event.preventDefault();calculate.click();}
 };
 const invoice=el('details'),from=el('input'),to=el('input'),actual=el('input'),actualRate=el('input'),actualFixed=el('input'),
  none=el('input'),proofs=el('fieldset'),invoiceStatus=el('p'),unitHint=el('p');
 invoice.append(el('summary',t('Rechnung mit Belegen abgleichen','Check an invoice against payments')),
  el('p',t('Trage den Zeitraum und Verbrauch aus deiner Rechnung ein. Zähle nur tatsächlich gezahlte Beträge, die zu genau dieser Rechnung gehören. Es wird nichts ins Haushaltsbuch geschrieben.',
   'Enter the period and consumption from your bill. Include only payments actually made for that bill. Nothing is written to the budget.')));
 from.type=to.type='date';
 field(t('Rechnung von','Billing period from'),from,invoice);field(t('Rechnung bis','Billing period to'),to,invoice);
 invoice.append(unitHint);
 for(const input of [actual,actualRate,actualFixed]){input.inputMode='decimal';input.maxLength=12;}
 field(t('Abgerechnete Verbrauchsmenge','Billed consumption'),actual,invoice);
 field(t('Abgerechneter Arbeitspreis','Billed unit rate'),actualRate,invoice);
 field(t('Grundpreis im Rechnungszeitraum (€)','Standing charge for billing period (€)'),actualFixed,invoice);
 none.type='checkbox';field(t('Für diese Rechnung noch nichts gezahlt','No payments for this bill yet'),none,invoice);
 proofs.append(el('legend',t('Bestätigte Zahlungen','Confirmed payments')),
  el('p',t('Nutze pro Beleg ein eigenes kurzes Kürzel, z. B. A1. Keine Kontonummer eingeben. Doppelte Kürzel werden abgelehnt.',
   'Use a distinct short label for each receipt, e.g. A1. Do not enter bank details. Duplicate labels are rejected.')));
 const paymentRows=[];
 const add=el('button',t('Weiteren Beleg hinzufügen','Add another receipt'));add.type='button';
 const appendPayment=(focus=false)=>{
  if(paymentRows.length>=30)return;
  const proof=el('input'),amount=el('input');
  proof.maxLength=40;amount.inputMode='decimal';amount.maxLength=10;
  field(t('Belegkürzel ','Receipt label ')+(paymentRows.length+1),proof,proofs);
  field(t('Gezahlter Betrag (€) ','Paid amount (€) ')+(paymentRows.length+1),amount,proofs);
  paymentRows.push({proof,amount});add.disabled=paymentRows.length>=30;invoiceStatus.textContent='';
  if(focus)proof.focus();
 };
 appendPayment();add.onclick=()=>appendPayment(true);
 const verify=el('button',t('Rechnung abgleichen','Check invoice'));verify.type='button';
 invoiceStatus.setAttribute('role','status');
 invoice.append(proofs,add,verify,invoiceStatus);
 const clearPaymentRows=()=>paymentRows.forEach(row=>{row.proof.value=row.amount.value='';});
 const clearInvoice=()=>{
  actual.value=actualRate.value=actualFixed.value='';none.checked=false;
  clearPaymentRows();proofs.hidden=add.hidden=false;invoiceStatus.textContent='';
 };
 const updateHint=()=>{unitHint.textContent=t('Verbrauchseinheit: ','Consumption unit: ')+(rows[Number(select.value)].type==='Kaltwasser'?'m³':'kWh');};
 none.onchange=()=>{proofs.hidden=add.hidden=none.checked;if(none.checked)clearPaymentRows();};
 invoice.oninput=()=>{invoiceStatus.textContent='';};
 for(const date of [from,to])date.onchange=()=>{
  const hadEntries=Boolean(actual.value||actualRate.value||actualFixed.value||none.checked||paymentRows.some(row=>row.proof.value||row.amount.value));
  clearInvoice();
  if(hadEntries)invoiceStatus.textContent=t('Zeitraum geändert. Trage Verbrauch, Preise und Zahlungen für den neuen Zeitraum ein.',
   'Period changed. Enter consumption, rates and payments for the new period.');
 };
 verify.onclick=()=>{
  if(!valid())return;
  const payments=paymentRows.map(row=>({proof:row.proof.value.trim(),amount:row.amount.value.trim()})).filter(row=>row.proof||row.amount);
  const result=reconcileBill({from:from.value,to:to.value,units:actual.value,rate:actualRate.value,standing:actualFixed.value,payments,noPayments:none.checked});
  if(result?.error==='duplicate-proof'){invoiceStatus.textContent=t('Dieses Belegkürzel kommt mehrfach vor. Prüfe, ob dieselbe Zahlung doppelt eingetragen ist.',
   'A receipt label occurs more than once. Check whether the payment was entered twice.');return;}
  if(!result){invoiceStatus.textContent=t('Prüfe Zeitraum, Verbrauch, Preis, Grundpreis und bestätigte Zahlungen. Falls nichts gezahlt wurde, setze das Häkchen.',
   'Check the period, consumption, rate, standing charge and confirmed payments. If none were made, tick the checkbox.');return;}
  const fmt=c=>money.format(c/100);
  invoiceStatus.textContent=t('Rechnungszeitraum: ','Billing period: ')+result.days+t(' Tage · Verbrauchskosten ',' days · Usage cost ')+fmt(result.usage)+
   t(' · Gesamt ',' · Total ')+fmt(result.total)+t(' · Gezahlt ',' · Paid ')+fmt(result.paid)+
   (result.balance===0?t(' · Ausgeglichen',' · Paid in full'):
    (result.balance>0?t(' · Noch offen ',' · Still due '):t(' · Guthaben ',' · Credit '))+fmt(Math.abs(result.balance)));
 };
 invoice.onkeydown=event=>{if(event.key==='Enter'&&event.target.tagName==='INPUT'){event.preventDefault();verify.click();}};
 assumptions();updateHint();root.append(form,bill,invoice);
 const resetFixed=()=>{
  if(!oldFixed.value&&!newFixed.value)return;
  oldFixed.value=newFixed.value='';
  fixedMessage.textContent=t('Zeitraum oder Zähler geändert. Trage beide Grundpreise erneut passend ein.',
   'The period or meter changed. Enter both standing charges again for this comparison.');
 };
 form.oninput=()=>{status.textContent='';fixedMessage.textContent='';};
 days.onchange=resetFixed;
 select.onchange=()=>{standing.value=paid.value=estimate.textContent='';price.value='';from.value=to.value='';clearInvoice();resetFixed();assumptions();updateHint();};
 const valid=()=>{
  if(JSON.stringify(current())!==source){
   bill.remove();invoice.remove();
   form.replaceChildren(status);
   status.textContent=t('Die Prognose hat sich geändert. Öffne den Vergleich erneut.','The forecast changed. Reopen the comparison.');
   return false;
  }
  return true;
 };
 form.onsubmit=event=>{
  event.preventDefault();
  if(!valid())return;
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
