import {accountBalances,createTransfer,validateAccounts} from './budget-accounts.mjs';
import {parseCents} from './budget-domain.mjs';
export function mountAccounts(root,picker,api){
 const en=()=>window.__toolyaUILocale==='en',t=(de,english)=>en()?english:de;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
 let busy=false;
 function render(){
  const selected=picker.value;root.replaceChildren();picker.replaceChildren();
  try{
   const ctx=api.context(),accounts=api.accounts(),result=accountBalances(accounts,api.entries());
   const name=a=>a.name||t('Standardkonto','Default account');
   const money=c=>new Intl.NumberFormat(en()?'en-GB':'de-DE',{style:'currency',currency:'EUR'}).format(c/100);
   const options=s=>{for(const a of result.accounts){const o=el('option',name(a));o.value=a.id;s.append(o);}};
   options(picker);if(result.accounts.some(a=>a.id===selected))picker.value=selected;
   const heading=el('h3',t('Meine Konten','My accounts'));heading.className='font-bold text-lg';
   const total=el('p',t('Gesamtbestand: ','Total balance: ')+money(result.totalCents));total.className='text-xl font-bold';
   const cards=el('div');cards.className='grid grid-cols-1 sm:grid-cols-2 gap-2';
   for(const a of result.accounts){const card=el('div');card.className='border rounded-xl p-3';card.append(el('p',name(a)),el('strong',money(a.balanceCents)));cards.append(card);}
   root.append(heading,total,cards);
   if(result.invalid)root.append(el('p',t('Nicht alle Buchungen konnten zugeordnet werden.','Some transactions could not be allocated.')));
   const status=el('p');status.setAttribute('role','status');
   const field=(label,n)=>{const l=el('label');l.className='block space-y-1';n.className='w-full border rounded-lg p-2';l.append(el('span',label),n);return l;};
   const action=(label,fn)=>{const b=el('button',label);b.type='button';b.className='border rounded-lg p-2';b.addEventListener('click',async()=>{if(busy||!api.sameContext(ctx)||!b.isConnected)return;busy=true;b.disabled=true;try{await fn();if(api.sameContext(ctx))render();}catch{if(status.isConnected)status.textContent=t('Änderung nicht gespeichert. Eingaben prüfen.','Change not saved. Check inputs.');}finally{busy=false;b.disabled=false;}});return b;};
   const create=el('details');create.append(el('summary',t('Konto hinzufügen','Add account')));
   const n=el('input'),opening=el('input');n.maxLength=120;opening.inputMode='decimal';opening.placeholder='0';
   create.append(field(t('Kontoname','Account name'),n),field(t('Anfangssaldo','Opening balance'),opening),action(t('Konto speichern','Save account'),()=>api.saveAccounts(ctx,old=>validateAccounts([...old,{id:crypto.randomUUID(),name:n.value.trim(),openingCents:parseCents(opening.value||'0',en()?'en':'de')}]))));
   root.append(create);
   if(accounts.length){const transfer=el('details');transfer.append(el('summary',t('Geld umbuchen','Transfer money')));const from=el('select'),to=el('select'),amount=el('input'),date=el('input');options(from);options(to);to.selectedIndex=1;amount.inputMode='decimal';date.type='date';date.valueAsDate=new Date();transfer.append(field(t('Von Konto','From account'),from),field(t('Auf Konto','To account'),to),field(t('Betrag','Amount'),amount),field(t('Datum','Date'),date),action(t('Umbuchung speichern','Save transfer'),()=>api.apply(ctx,entries=>({entries:createTransfer(api.accounts(),entries,{from:from.value,to:to.value,cents:parseCents(amount.value,en()?'en':'de'),date:date.value}),changed:2}))));root.append(transfer);}
   root.append(status);
  }catch{root.replaceChildren();picker.replaceChildren();}
 }
 document.addEventListener('toolya:locale-change',render);
 return {render,clear(){root.replaceChildren();picker.replaceChildren();}};
}
