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
// The active directory stores list titles and links, not individual Amazon prices.
export function mountDirectoryGiftBudget(root,snapshot,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 if(!snapshot.lists.length){root.append(el('p',t('Lege zuerst eine eigene Wunschliste an.','Create your own wishlist first.')));return;}
 const src=JSON.stringify(snapshot),form=el('form'),list=el('select'),limit=el('input'),status=el('p'),rows=el('fieldset');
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
 form.append(rows,add,submit,status);root.append(form);addPrice();
 add.onclick=()=>addPrice(true);
 list.onchange=()=>{limit.value='';prices.forEach(price=>{price.value='';});status.textContent='';};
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
  const items=values.map((price,id)=>({price,id,quantity:1}));
  const math=giftBudget(items,new Set(items.map(x=>x.id)),euroCents(limit.value));
  if(!math){status.textContent=t('Gib ein gültiges Budget und mindestens einen Preis ein.','Enter a valid budget and at least one price.');return;}
  const amount=money.format(Math.abs(math.balance)/100);
  status.textContent=t('Erfasste Preise: ','Entered prices: ')+money.format(math.known/100)+'. '+(math.balance<0
    ?t(amount+' über dem Budget.',amount+' over budget.')
    :t(amount+' im Budget übrig.',amount+' left in the budget.'));
 };
}
