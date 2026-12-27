export function euroCents(value){
 const match=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(String(value??'').trim());
 return match?Number(match[1])*100+Number((match[2]||'').padEnd(2,'0')):null;
}
export function giftBudget(items,chosen,limit){
 let known=0,unknown=0;
 const seen=new Set();
 for(const item of items){
  if(!chosen.has(item.id)||seen.has(item.id))continue;
  seen.add(item.id);
  const unit=euroCents(item.price);
  if(unit===null||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>999){unknown++;continue;}
  known+=unit*item.quantity;
 }
 if(!seen.size||limit===null)return null;
 return {known,unknown,balance:limit-known};
}
export function giftBudgetDetails(prices,limit,shippingText,missing,contributors,quantities=prices.map(()=>1)){
 const shippingKnown=String(shippingText??'').trim()!=='';
 const shipping=shippingKnown?euroCents(shippingText):0;
 if(shipping===null||limit===null||!Number.isInteger(missing)||missing<0||missing>30||
  !Number.isInteger(contributors)||contributors<1||contributors>20)return null;
 if(quantities.length!==prices.length||quantities.some(q=>!Number.isInteger(q)||q<1||q>99))return null;
 const items=prices.map((price,id)=>({price,id,quantity:quantities[id]}));
 const totals=giftBudget(items,new Set(items.map(x=>x.id)),limit);
 if(!totals||totals.unknown)return null;
 const total=totals.known+shipping,balance=limit-total;
 return {total,balance,shippingKnown,missing,contributors,
  remainingAverage:missing>0&&balance>=0?Math.floor(balance/missing):null,
  split:shippingKnown&&!missing&&contributors>1?{lower:Math.floor(total/contributors),extra:total%contributors}:null};
}

// Numbered, anonymous budget only. No account IDs, list titles, product links or buyer information.
export function giftPlanCard(prices,quantities,limit,shipping,missing,contributors,en){
 const math=giftBudgetDetails(prices,limit,shipping,missing,contributors,quantities);
 if(!math)throw Error('invalid-plan');
 const t=(de,english)=>en?english:de;
 const fmt=c=>new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'}).format(c/100);
 const lines=prices.map((price,i)=>'<tr><td>'+(i+1)+'</td><td>'+quantities[i]+'</td><td>'+fmt(euroCents(price))+'</td><td>'+fmt(euroCents(price)*quantities[i])+'</td></tr>').join('');
 const shippingCopy=math.shippingKnown?fmt(euroCents(shipping)):t('Noch nicht bekannt','Not known yet');
 const balanceLabel=math.balance<0?t('Über dem Budget','Over budget'):t('Im Budget übrig','Left in the budget');
 const bound=!math.shippingKnown||math.missing?math.balance<0?t('Mindestens ','At least '):t('Höchstens ','At most '):'';
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
  '<title>Toolya · '+t('Geschenkplan','Gift plan')+'</title><style>body{margin:1rem auto;padding:0 1rem;max-width:40rem;font:1rem/1.5 system-ui;color:#17233a;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;font-size:.95rem}th,td{border-bottom:1px solid #bbb;padding:.4rem;text-align:right}th:first-child,td:first-child{text-align:left}@media print{body{padding:0}}</style>'+
  '<body><strong>Toolya</strong><h1>'+t('Geschenkplan','Gift plan')+'</h1><p>'+t('Budget: ','Budget: ')+fmt(limit)+'</p>'+
  '<table><thead><tr><th scope="col">'+t('Nr.','No.')+'</th><th scope="col">'+t('Anzahl','Qty')+'</th><th scope="col">'+t('Einzelpreis','Unit price')+'</th><th scope="col">'+t('Summe','Total')+'</th></tr></thead><tbody>'+lines+'</tbody></table>'+
  '<p>'+t('Versand: ','Shipping: ')+shippingCopy+' · '+t('Geschenke ohne Preis: ','Gifts without a price: ')+math.missing+'</p>'+
  '<p>'+t('Erfasste Kosten: ','Entered costs: ')+fmt(math.total)+' · '+balanceLabel+': '+bound+fmt(Math.abs(math.balance))+'</p>'+
  (math.split?'<p>'+t('Aufteilung: ','Split: ')+(math.split.extra?math.split.extra+' × '+fmt(math.split.lower+1)+' · ':'')+(contributors-math.split.extra)+' × '+fmt(math.split.lower)+'</p>':'')+
  '<p>'+t('Nur eine private Budgetplanung. Keine Bestätigung von Käufen oder Reservierungen; keine Käuferdaten.',
    'Private budget plan only. No confirmation of purchases or reservations; no buyer information.')+'</p></body></html>';
}

// The active directory stores list titles and links, not individual Amazon prices.
export function mountDirectoryGiftBudget(root,snapshot,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 if(!snapshot.lists.length){root.append(el('p',t('Lege zuerst eine eigene Wunschliste an.','Create your own wishlist first.')));return;}
 const src=JSON.stringify(snapshot),form=el('form'),list=el('select'),limit=el('input'),status=el('p'),rows=el('fieldset');
 const extras=el('details'),shipping=el('input'),missing=el('input'),contributors=el('input');
 extras.append(el('summary',t('Versand, offene Preise und Gruppe','Shipping, unknown prices and group')));
 shipping.inputMode='decimal';shipping.maxLength=10;
 missing.type=contributors.type='number';missing.min='0';missing.max='30';missing.value='0';
 contributors.min='1';contributors.max='20';contributors.value='1';
 const money=new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'});
 root.append(el('p',t('Wähle deine Liste und trage nur die Preise ein, die du vergleichen möchtest. Toolya fragt Amazon nicht ab, ordnet keine Käufe zu und speichert die Rechnung nicht.',
 'Choose your list and enter only the prices you want to compare. Toolya does not query Amazon, associate purchases, or save this calculation.')));
 status.setAttribute('role','status');
 const field=(title,input,host=form)=>{const label=el('label',title);label.append(input);host.append(label);};
 for(const [i,row] of snapshot.lists.entries())list.append(new Option(row.name,String(i)));
 field(t('Eigene Wunschliste','Your wishlist'),list);
 limit.required=true;limit.inputMode='decimal';limit.maxLength=10;field(t('Budget (€)','Budget (€)'),limit);
 rows.append(el('legend',t('Preise der geplanten Geschenke','Prices of planned gifts')));
 let prices=[],quantities=[],calculated=null;
 const download=el('button',t('Anonymen Geschenkplan herunterladen','Download anonymous gift plan'));download.type='button';download.disabled=true;
 const clear=()=>{calculated=null;download.disabled=true;status.textContent='';};
 const add=el('button',t('Preisfeld hinzufügen','Add a price field'));add.type='button';
 const submit=el('button',t('Budget prüfen','Check budget'));
 function addPrice(focus=false){
  if(prices.length>=30)return;
  const price=el('input');price.inputMode='decimal';price.maxLength=10;
  field(t('Geschenkpreis ','Gift price ')+(prices.length+1),price,rows);prices.push(price);
  const quantity=el('input');quantity.type='number';quantity.min='1';quantity.max='99';quantity.step='1';quantity.value='1';
  field(t('Anzahl für Geschenk ','Quantity for gift ')+prices.length,quantity,rows);quantities.push(quantity);clear();
  add.disabled=prices.length>=30;
  if(focus)price.focus();
 }
 field(t('Versand insgesamt (€)','Total shipping (€)'),shipping,extras);
 field(t('Geschenke ohne bekannten Preis','Gifts without a known price'),missing,extras);
 field(t('Personen, die sich Kosten teilen','People sharing the cost'),contributors,extras);
 extras.append(el('p',t('Bei kostenlosem Versand 0 eintragen. Diese Aufteilung enthält keine Kauf- oder Reservierungsdaten.','Enter 0 for free shipping. The split contains no purchase or reservation information.')));
 form.append(rows,add,extras,download,submit,status);root.append(form);addPrice();
 add.onclick=()=>addPrice(true);
 list.onchange=()=>{
  limit.value=shipping.value='';missing.value='0';contributors.value='1';
  prices.forEach(price=>{price.value='';});quantities.forEach(q=>{q.value='1';});clear();
 };
 form.oninput=clear;
 const valid=()=>{
  if(JSON.stringify(current())===src)return true;
  clear();form.replaceChildren(status);
  status.textContent=t('Die Wunschlisten haben sich geändert. Öffne den Budgetcheck erneut.','Your wishlists changed. Reopen the budget check.');return false;
 };
 download.onclick=()=>{
  if(!valid()||!calculated)return;
  const html=giftPlanCard(...calculated,en);
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})),a=el('a');
  a.href=url;a.download=en?'Toolya-Gift-Plan.html':'Toolya-Geschenkplan.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 form.onsubmit=event=>{
  event.preventDefault();
  clear();
  if(!valid())return;
  const entries=prices.map((p,i)=>({price:p.value.trim(),qty:quantities[i].valueAsNumber}));
  if(entries.some(x=>!x.price&&x.qty!==1)){
   status.textContent=t('Bei mehreren Exemplaren bitte auch den Einzelpreis eintragen.','Enter the unit price when planning multiple copies.');return;
  }
  const selected=entries.filter(x=>x.price),values=selected.map(x=>x.price),qty=selected.map(x=>x.qty);
  if(values.some(x=>euroCents(x)===null)){
   status.textContent=t('Bitte gib alle Preise als Beträge mit höchstens zwei Nachkommastellen ein.','Enter prices as amounts with no more than two decimal places.');return;
  }
  const amountLimit=euroCents(limit.value);
  const math=giftBudgetDetails(values,amountLimit,shipping.value,missing.valueAsNumber,contributors.valueAsNumber,qty);
  if(!math){status.textContent=t('Prüfe Budget, Preise, Versand und Personenanzahl. Mindestens ein Preis ist nötig.',
    'Check the budget, prices, shipping and group size. Enter at least one price.');return;}
  const fmt=c=>money.format(c/100),amount=fmt(Math.abs(math.balance));
  const incomplete=!math.shippingKnown||math.missing>0;
  let copy=t('Erfasste Kosten: ','Entered costs: ')+fmt(math.total)+'. ';
  if(math.balance<0)copy+=t((incomplete?'Mindestens ':'')+amount+' über dem Budget.',(incomplete?'At least ':'')+amount+' over budget.');
  else copy+=t((incomplete?'Höchstens ':'')+amount+' im Budget übrig.',(incomplete?'At most ':'')+amount+' left in the budget.');
  if(!math.shippingKnown)copy+=t(' Versand ist noch nicht eingerechnet.',' Shipping is not included yet.');
  if(math.remainingAverage!==null)copy+=t(' Für jedes der noch ungepreisten Geschenke bleiben im Schnitt höchstens ',
    'For each gift without a price, the average remaining cap is ')+fmt(math.remainingAverage)+'.';
  if(math.contributors>1){
   if(!math.split)copy+=t(' Eine Aufteilung pro Person gibt es erst, wenn alle Preise und der Versand feststehen.',
    'Per-person shares are available once all prices and shipping are known.');
   else{
    const {extra,lower}=math.split;
    copy+=extra?t(' Aufteilung: '+extra+' × '+fmt(lower+1)+' und '+(math.contributors-extra)+' × '+fmt(lower)+'.',
     ' Split: '+extra+' × '+fmt(lower+1)+' and '+(math.contributors-extra)+' × '+fmt(lower)+'.'):
     t(' Pro Person: ',' Per person: ')+fmt(lower)+'.';
   }
  }
  status.textContent=copy;
  calculated=[values,qty,amountLimit,shipping.value,missing.valueAsNumber,contributors.valueAsNumber];
  // Function takes quantities before the budget only for the downloadable card.
  download.disabled=false;
 };
}
