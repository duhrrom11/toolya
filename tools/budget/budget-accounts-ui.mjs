import {accountBalances,createTransfer,validateAccounts} from './budget-accounts.mjs';
import {parseCents} from './budget-domain.mjs';
export function mountAccounts(root,picker,api){
 const locale=()=>window.__toolyaUILocale==='en'?'en':'de',t=(de,english)=>locale()==='en'?english:de;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
 let busy=false,context=null,translations=[];
 function clear(){context=null;translations=[];root.replaceChildren();picker.replaceChildren();}
 function bind(node,read){const refresh=()=>{node.textContent=read()};translations.push(refresh);refresh();return node;}
 const copy=(tag,de,en)=>bind(el(tag),()=>t(de,en));
 // The numeric syntax belongs to a nonempty draft, not to the current UI language.
 // Keep raw text and its parsing locale together; clearing starts a new draft.
 function amountField(input,id){
  let format=locale();
  input.inputMode='decimal';
  const hint=el('small');hint.id=id;
  input.setAttribute('aria-describedby',id);
  const refresh=()=>{
   if(!input.value)format=locale();
   const example=format==='en'?'1,234.56':'1.234,56';
   hint.textContent=t('Betragsformat: ','Amount format: ')+example;
  };
  translations.push(refresh);input.addEventListener('input',refresh);refresh();
  return {hint,cents:(fallback)=>parseCents(input.value||fallback,format)};
 }
 function render(){
  const selected=picker.value;
  clear();
  try{
   const ctx=api.context(),accounts=api.accounts(),result=accountBalances(accounts,api.entries());
   context=ctx;
   const name=a=>a.name||t('Standardkonto','Default account');
   const money=c=>new Intl.NumberFormat(locale()==='en'?'en-GB':'de-DE',{style:'currency',currency:'EUR'}).format(c/100);
   const options=s=>{for(const a of result.accounts){const o=bind(el('option'),()=>name(a));o.value=a.id;s.append(o);}};
   options(picker);if(result.accounts.some(a=>a.id===selected))picker.value=selected;
   const heading=copy('h3','Meine Konten','My accounts');heading.className='font-bold text-lg';
   const total=bind(el('p'),()=>t('Gesamtbestand: ','Total balance: ')+money(result.totalCents));total.className='text-xl font-bold';
   const cards=el('div');cards.className='grid grid-cols-1 sm:grid-cols-2 gap-2';
   for(const a of result.accounts){const card=el('div');card.className='border rounded-xl p-3';card.append(bind(el('p'),()=>name(a)),bind(el('strong'),()=>money(a.balanceCents)));cards.append(card);}
   root.append(heading,total,cards);
   if(result.invalid)root.append(copy('p','Nicht alle Buchungen konnten zugeordnet werden.','Some transactions could not be allocated.'));
   let failed=false;
   const status=bind(el('p'),()=>failed?t('Änderung nicht gespeichert. Eingaben prüfen.','Change not saved. Check inputs.'):'');status.setAttribute('role','status');
   let fieldIndex=0;
   const field=(de,en,n)=>{const l=el('label'),caption=copy('span',de,en);caption.id='budget-account-field-'+(++fieldIndex);n.setAttribute('aria-labelledby',caption.id);l.className='block space-y-1';n.className='w-full border rounded-lg p-2';l.append(caption,n);return l;};
   const action=(de,en,fn)=>{const b=copy('button',de,en);b.type='button';b.className='border rounded-lg p-2';b.addEventListener('click',async()=>{if(busy||!api.sameContext(ctx)||!b.isConnected)return;busy=true;b.disabled=true;try{await fn();if(api.sameContext(ctx))render();}catch{if(status.isConnected&&api.sameContext(ctx)){failed=true;status.textContent=t('Änderung nicht gespeichert. Eingaben prüfen.','Change not saved. Check inputs.');}}finally{busy=false;b.disabled=false;}});return b;};
   const create=el('details');create.append(copy('summary','Konto hinzufügen','Add account'));
   const n=el('input'),opening=el('input');n.maxLength=120;opening.placeholder='0';
   const openingDraft=amountField(opening,'budget-opening-format');
   create.append(field('Kontoname','Account name',n),field('Anfangssaldo','Opening balance',opening),openingDraft.hint,action('Konto speichern','Save account',()=>api.saveAccounts(ctx,old=>validateAccounts([...old,{id:crypto.randomUUID(),name:n.value.trim(),openingCents:openingDraft.cents('0')}]))));
   root.append(create);
   if(accounts.length){const transfer=el('details');transfer.append(copy('summary','Geld umbuchen','Transfer money'));const from=el('select'),to=el('select'),amount=el('input'),date=el('input');options(from);options(to);to.selectedIndex=1;const transferDraft=amountField(amount,'budget-transfer-format');date.type='date';date.valueAsDate=new Date();transfer.append(field('Von Konto','From account',from),field('Auf Konto','To account',to),field('Betrag','Amount',amount),transferDraft.hint,field('Datum','Date',date),action('Umbuchung speichern','Save transfer',()=>api.apply(ctx,entries=>({entries:createTransfer(api.accounts(),entries,{from:from.value,to:to.value,cents:transferDraft.cents(''),date:date.value}),changed:2}))));root.append(transfer);}
   root.append(status);
  }catch{clear();}
 }
 function translate(){
  if(!root.isConnected)return;
  if(!context||!api.sameContext(context)){clear();return;}
  // Update text only: keep controls, focus, selection, open panels and drafts.
  for(const refresh of translations)refresh();
 }
 document.addEventListener('toolya:locale-change',translate);
 return {render,clear};
}
