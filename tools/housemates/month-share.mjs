export function billingDays(month){
 const parts=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(month||'');
 if(!parts||Number(parts[1])<1900||Number(parts[1])>2200)return null;
 return new Date(Date.UTC(Number(parts[1]),Number(parts[2]),0)).getUTCDate();
}
const gcd=(a,b)=>b===0n?a:gcd(b,a%b);
export function monthShare(cents,days,periods){
 if(!Number.isSafeInteger(cents)||cents<0||!Number.isInteger(days)||days<28||days>31||
  !Array.isArray(periods)||!periods.length||periods.length>30||
  periods.some(p=>p!==null&&(!Number.isInteger(p.from)||!Number.isInteger(p.to)||p.from<1||p.to>days||p.from>p.to)))return null;
 const present=Array.from({length:days},(_,n)=>periods.flatMap((p,i)=>p&&n+1>=p.from&&n+1<=p.to?[i]:[]));
 const denominator=present.reduce((m,ids)=>{
  const k=BigInt(ids.length||1);return m/gcd(m,k)*k;
 },1n)*BigInt(days);
 const weights=Array(periods.length+1).fill(0n);
 for(const occupants of present){
  const perDay=denominator/BigInt(days);
  if(!occupants.length){weights[periods.length]+=perDay;continue;}
  for(const person of occupants)weights[person]+=perDay/BigInt(occupants.length);
 }
 const shares=weights.map((weight,i)=>{
  const weighted=BigInt(cents)*weight;
  return {i,cents:weighted/denominator,remainder:weighted%denominator};
 });
 let left=BigInt(cents)-shares.reduce((a,x)=>a+x.cents,0n);
 for(const x of [...shares].sort((a,b)=>a.remainder===b.remainder?a.i-b.i:a.remainder>b.remainder?-1:1)){
  if(left===0n)break;
  x.cents++;left--;
 }
 return {members:shares.slice(0,-1).map(x=>Number(x.cents)),unassigned:Number(shares.at(-1).cents),
  emptyDays:present.filter(x=>!x.length).length};
}
export function mountMonthShare(root,snapshot,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const money=new Intl.NumberFormat(en?'en-IE':'de-DE',{style:'currency',currency:'EUR'});
 root.append(el('p',t('Wenn sich die Belegung im Monat ändert, kannst du eine Rechnung nach Tagen aufteilen. Jeder Tag kostet gleich viel; an jedem Tag teilen sich nur die dort wohnenden Personen den Tagesbetrag. Das ist eine Vorschau, keine Buchung oder mietrechtliche Berechnung.',
  'When occupancy changes mid-month, split a bill by day. Every day costs the same; only the people living there on that day share its cost. This is a preview, not a transaction or legal rent calculation.')));
 const people=snapshot.members;
 if(!people.length||people.length>30){root.append(el('p',t('Für diese Vorschau braucht deine WG 1 bis 30 eingetragene Personen.','Your household needs 1 to 30 recorded members for this preview.')));return;}
 const form=el('form'),month=el('input'),value=el('input'),status=el('p'),result=el('ul');
 const field=(title,input,host=form)=>{const label=el('label',title);label.append(input);host.append(label);};
 month.type='month';month.required=true;month.min='1900-01';month.max='2200-12';
 month.value=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit'}).format(new Date()).replace(/[^0-9-]/g,'').slice(0,7);
 if(!billingDays(month.value)){
  const now=new Date();month.value=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
 }
 value.inputMode='decimal';value.required=true;value.maxLength=10;
 field(t('Abrechnungsmonat','Billing month'),month);field(t('Rechnungsbetrag (€)','Bill amount (€)'),value);
 const peopleFields=el('fieldset');peopleFields.append(el('legend',t('Wer wohnte vom ersten bis zum letzten eingetragenen Tag dort?','Who lived there from the first to the last date entered?')));
 const rows=people.map((name,i)=>{
  const item=el('fieldset');item.append(el('legend',name));
  const active=el('input');active.type='checkbox';active.checked=true;
  const from=el('input'),to=el('input');
  for(const input of [from,to]){input.type='number';input.min='1';input.step='1';input.required=true;}
  field(t('In diesem Monat dabei','Included this month'),active,item);
  field(t('Ab Tag ','From day ')+name,from,item);field(t('Bis Tag ','To day ')+name,to,item);
  active.onchange=()=>{from.disabled=to.disabled=!active.checked;};
  peopleFields.append(item);return {active,from,to};
 });
 let previousMax=null;
 function limit(){
  const days=billingDays(month.value);
  if(!days)return;
  rows.forEach(({from,to})=>{
   from.max=to.max=String(days);
   if(!from.value)from.value='1';
   if(!to.value||Number(to.value)===previousMax)to.value=String(days);
  });
  previousMax=days;
 }
 limit();month.onchange=limit;
 status.setAttribute('role','status');
 form.append(peopleFields,el('button',t('Tagesanteile berechnen','Calculate daily shares')),status,result);root.append(form);
 form.oninput=()=>{status.textContent='';result.replaceChildren();};
 const context=JSON.stringify([snapshot.groupId,people]);
 form.onsubmit=event=>{
  event.preventDefault();
  const live=current();
  if(!live||JSON.stringify([live.groupId,live.members])!==context){
   form.replaceChildren(status);status.textContent=t('Die WG hat sich geändert. Öffne die Aufteilung erneut.','The household changed. Reopen the split.');return;
  }
  const parsed=/^(\d{1,7})(?:[,.](\d{1,2}))?$/.exec(value.value.trim());
  const cents=parsed?Number(parsed[1])*100+Number((parsed[2]||'').padEnd(2,'0')):null;
  const split=monthShare(cents,billingDays(month.value),rows.map(row=>row.active.checked?{from:row.from.valueAsNumber,to:row.to.valueAsNumber}:null));
  result.replaceChildren();
  if(!split){status.textContent=t('Prüfe Betrag, Monat und die eingegebenen Tage.','Check the amount, month and dates.');return;}
  split.members.forEach((share,i)=>result.append(el('li',people[i]+': '+money.format(share/100))));
  status.textContent=split.emptyDays?t('Nicht verteilt: ','Unassigned: ')+money.format(split.unassigned/100)+t(' für '+split.emptyDays+' Tage ohne eingetragene Person.',' for '+split.emptyDays+' days with nobody listed.')
   :t('Gesamter Rechnungsbetrag verteilt.','The full bill is allocated.');
 };
}
