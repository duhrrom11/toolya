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
export function mountGiftBudget(root,snapshot,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const money=new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'});
 const signed=JSON.stringify(snapshot);
 root.append(el('p',t('Wähle Wünsche aus der geöffneten Liste. Die Rechnung nutzt deine Zielpreise in Euro, keine aktuellen Shoppreise. Nichts wird gespeichert oder geteilt.',
  'Choose wishes from the open list. This uses your euro target prices, not current shop prices. Nothing is saved or shared.')));
 if(!snapshot.items.length){root.append(el('p',t('In dieser Liste sind noch keine Wünsche.','This list has no wishes yet.')));return;}
 const form=el('form'), budgetLabel=el('label',t('Budget (€)','Budget (€)')), budget=el('input');
 budget.type='text';budget.inputMode='decimal';budget.required=true;budget.maxLength=10;
 budgetLabel.append(budget);form.append(budgetLabel);
 const choices=el('fieldset');choices.append(el('legend',t('Wünsche für diesen Einkauf','Wishes for this purchase')));
 const chosen=new Set();
 for(const item of snapshot.items){
  const row=el('div'), label=el('label'), check=el('input');
  check.type='checkbox';
  const unit=euroCents(item.price);
  const price=unit===null?t('Zielpreis fehlt','No target price'):money.format(unit/100)+' × '+item.quantity;
  label.append(check,document.createTextNode(' '+(item.title||t('Wunsch','Wish'))+' · '+price));
  row.append(label);choices.append(row);
  check.onchange=()=>{if(check.checked)chosen.add(item.id);else chosen.delete(item.id);};
 }
 const submit=el('button',t('Budget prüfen','Check budget')),status=el('p');
 status.setAttribute('role','status');
 form.append(choices,submit,status);root.append(form);
 form.oninput=()=>{status.textContent='';};
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==signed){
   form.replaceChildren(status);
   status.textContent=t('Die Liste wurde geändert. Öffne den Budgetcheck erneut.','The list changed. Reopen the budget check.');
   return;
  }
  const limit=euroCents(budget.value);
  const result=giftBudget(snapshot.items,chosen,limit);
  if(!result){status.textContent=t('Gib ein gültiges Budget ein und wähle mindestens einen Wunsch aus.','Enter a valid budget and choose at least one wish.');return;}
  const {known,unknown,balance}=result;
  const total=t('Bekannte Zielkosten: ','Known target cost: ')+money.format(known/100)+'. ';
  const cost=money.format(Math.abs(balance)/100);
  if(balance<0)status.textContent=total+t('Mindestens '+cost+' über dem Budget.','At least '+cost+' over budget.');
  else if(unknown)status.textContent=total+t('Höchstens '+cost+' übrig. Ohne vollständige Preise ist nicht klar, ob das Budget reicht.','At most '+cost+' left. Without all prices, we can’t tell whether the budget is enough.');
  else status.textContent=total+t(cost+' im Budget übrig.',cost+' left in the budget.');
 };
}
