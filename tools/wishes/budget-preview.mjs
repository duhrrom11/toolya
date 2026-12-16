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
export function giftBudgetDetails(prices,limit,shippingText,missing,contributors){
 const shippingKnown=String(shippingText??'').trim()!=='';
 const shipping=shippingKnown?euroCents(shippingText):0;
 if(shipping===null||limit===null||!Number.isInteger(missing)||missing<0||missing>30||
  !Number.isInteger(contributors)||contributors<1||contributors>20)return null;
 const items=prices.map((price,id)=>({price,id,quantity:1}));
 const totals=giftBudget(items,new Set(items.map(x=>x.id)),limit);
 if(!totals||totals.unknown)return null;
 const total=totals.known+shipping,balance=limit-total;
 return {total,balance,shippingKnown,missing,contributors,
  remainingAverage:missing>0&&balance>=0?Math.floor(balance/missing):null,
  split:shippingKnown&&!missing&&contributors>1?{lower:Math.floor(total/contributors),extra:total%contributors}:null};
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
 let prices=[];
 const add=el('button',t('Preisfeld hinzufügen','Add a price field'));add.type='button';
 const submit=el('button',t('Budget prüfen','Check budget'));
 function addPrice(focus=false){
  if(prices.length>=30)return;
  const price=el('input');price.inputMode='decimal';price.maxLength=10;
  field(t('Geschenkpreis ','Gift price ')+(prices.length+1),price,rows);prices.push(price);
  add.disabled=prices.length>=30;
  if(focus)price.focus();
 }
 field(t('Versand insgesamt (€)','Total shipping (€)'),shipping,extras);
 field(t('Geschenke ohne bekannten Preis','Gifts without a known price'),missing,extras);
 field(t('Personen, die sich Kosten teilen','People sharing the cost'),contributors,extras);
 extras.append(el('p',t('Bei kostenlosem Versand 0 eintragen. Diese Aufteilung enthält keine Kauf- oder Reservierungsdaten.','Enter 0 for free shipping. The split contains no purchase or reservation information.')));
 form.append(rows,add,extras,submit,status);root.append(form);addPrice();
 add.onclick=()=>addPrice(true);
 list.onchange=()=>{
  limit.value=shipping.value='';missing.value='0';contributors.value='1';
  prices.forEach(price=>{price.value='';});status.textContent='';
 };
 form.oninput=()=>{status.textContent='';};
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==src){
   form.replaceChildren(status);
   status.textContent=t('Die Wunschlisten haben sich geändert. Öffne den Budgetcheck erneut.','Your wishlists changed. Reopen the budget check.');
   return;
  }
  const values=prices.map(p=>p.value.trim()).filter(Boolean);
  if(values.some(x=>euroCents(x)===null)){
   status.textContent=t('Bitte gib alle Preise als Beträge mit höchstens zwei Nachkommastellen ein.','Enter prices as amounts with no more than two decimal places.');return;
  }
  const math=giftBudgetDetails(values,euroCents(limit.value),shipping.value,missing.valueAsNumber,contributors.valueAsNumber);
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
 };
}
