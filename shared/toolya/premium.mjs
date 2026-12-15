import { requireVerifiedUser } from './cloud-auth-gate.mjs';

// Only enable after validating shop receipts, delivery, terms and refund handling.
export const pilot = Object.freeze({enabled:false, downloads:[], products:[]});
const names = {
 estate:['Familienmappe','Family folder'], budget:['Bis zum Zahltag','Until payday'],
 moving:['Kistenübergabe','Box handover'], baking:['Backversuch','Baking trial'],
 'pet-health':['Besuchsübergabe','Visit handover'], plants:['Pflanzenbesuch','Plant visit'],
 car:['Fahrzeugvergleich','Vehicle comparison'], parking:['Rückweg','Return route'],
 loans:['Teilrückgaben','Partial returns'], wishes:['Geschenkbudget','Gift budget'],
 meters:['Rechnungscheck','Bill check'], housemates:['Tauschvorschau','Swap preview'],
};

export function mountPass(surface, tool, language, config=pilot) {
 if(!config.enabled || !Object.hasOwn(names,tool) || surface.querySelector('[data-pass]'))return;
 const create=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const group=create('details');group.dataset.pass='';group.className='ty-settings-group';
 const panel=create('div');panel.className='ty-settings-content';
 const heading=create('summary','Toolya Premium');group.append(heading,panel);
 surface.append(group);
 let generation=0,subscription;
 function reset(){
   generation++;panel.replaceChildren();subscription?.unsubscribe();subscription=null;
 }
 group.ontoggle=async()=>{
  reset();
  if(!group.open)return;
  const n=generation;
  const en=language()==='en',t=(de,eng)=>en?eng:de;
  const status=create('p',t('Konto wird geprüft …','Checking account…'));
  status.setAttribute('role','status');panel.append(status);
  const unavailable=t('Prüfung nicht möglich. Basic bleibt verfügbar.','Cannot verify access. Basic remains available.');
  try {
   const client=window.toolyaAuth.get();
   const user=await requireVerifiedUser(client);
   if(n!==generation)return;
   if(!user.email_confirmed_at)throw Error();
   subscription=client.auth.onAuthStateChange((event,session)=>{
     if(!session || session.user.id!==user.id || event==='SIGNED_OUT'){group.open=false;reset()}
   }).data.subscription;
   const {data:pass,error}=await client.rpc('toolya_my_pass');
   if(n!==generation)return;
   if(error||typeof pass?.active!=='boolean')throw Error();
   status.textContent=pass.active?(pass.lifetime?t('Dauerzugang','Lifetime access'):
     t('Aktiv bis ','Active until ')+new Date(pass.until).toLocaleString(en?'en-GB':'de-DE')):'Basic';
   const message=create('p');message.setAttribute('role','status');
   if(pass.active){
    const files=[...new Set([tool,...config.downloads])].filter(x=>config.downloads.includes(x)&&Object.hasOwn(names,x));
    for(const id of files){
     const download=create('button',names[id][Number(en)]+' · ZIP');download.type='button';
     download.onclick=async()=>{
       download.disabled=true;message.textContent=t('Lade Datei …','Fetching file…');
       try{
         const {data,error}=await client.functions.invoke('premium-download',{body:{tool:id}});
         if(n!==generation)return;
         if(error || !(data instanceof Blob) || !data.size)throw Error();
         const a=create('a');a.download='Toolya-'+id+'.zip';a.href=URL.createObjectURL(data);
         a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
         message.textContent=t('Downloadordner prüfen.','Check your Downloads folder.');
       }catch{message.textContent=t('Download nicht verfügbar.','Download unavailable.')}
       finally{download.disabled=false}
     };
     panel.append(download);
    }
   }
   if(!pass.lifetime){
    if(!pass.active)for(const {url,months,price} of config.products){
     if(!/^https:\/\/ko-fi\.com\/s\/[a-zA-Z0-9_-]+$/.test(url))continue;
     const a=create('a',(months?months+t(' Monat(e)',' month(s)'):t('Dauerzugang','Lifetime access'))+' · '+price+' €');
     a.href=url;a.target='_blank';a.rel='noopener noreferrer';panel.append(a);
    }
    const label=create('label',t('Bereits gekauft? Ko-fi-Kaufreferenz','Already purchased? Ko-fi receipt reference'));
    const input=create('input');input.type='password';input.maxLength=128;input.autocomplete='off';label.append(input);
    const claim=create('button',t('Diesem Konto zuordnen','Link to this account'));claim.type='button';
    claim.onclick=async()=>{
      claim.disabled=true;
      try{
        const transaction=input.value.trim();input.value='';
        if(!/^[a-zA-Z0-9_-]{16,128}$/.test(transaction))throw Error();
        const {data,error}=await client.functions.invoke('premium-claim',{body:{transaction}});
        if(n!==generation)return;
        if(error||data?.claimed!==true)throw Error();
        await group.ontoggle();
      }catch{message.textContent=t('Noch nicht zugeordnet. Kaufadresse und Referenz prüfen. Bitte nicht erneut kaufen.','Not linked yet. Check your purchase email and reference. Do not buy again.')}
      finally{claim.disabled=false}
    };
    panel.append(label,claim);
   }
   panel.append(message);
  }catch{if(n===generation)status.textContent=unavailable}
 };
}
