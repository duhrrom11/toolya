/* Sicherungen und Exporte gehören zu Premium. Anzeigen, Bearbeiten, Speichern
 * im Konto und das Einlesen einer Sicherung bleiben ohne Premium möglich.
 * Schutzkopien vor einer Datenübernahme laufen über eigene Wege und bleiben frei. */
(function(root){
 'use strict';
 const doc=root.document;
 const HANDLERS=['exportPDF','exportBackup','exportAllBookingsCSV','exportSteuerCSV','exportHandoverPDF','exportInventoryPDF','exportQrLabelsPDF','exportAbrechnungPDF','downloadICS','downloadEventICS','downloadIcsCalendar','exportGlobalBackup'];
 const MARK='[data-premium-export]';
 let state=null,owner=null,checking=null,dialog;
 const en=()=>(root.__toolyaUILocale||root.__toolyaWishesLocale||root.__toolyaEstateLocale||doc.documentElement.lang)==='en';
 const t=(de,english)=>en()?english:de;
 function set(next){state=next;doc.documentElement.classList.toggle('toolya-premium-active',next===true);}
 async function check(){
  const client=root.toolyaAuth?.get();
  if(!client?.auth?.getUser)throw Error('account');
  const {data,error}=await client.auth.getUser();
  const id=data?.user&&!data.user.is_anonymous?data.user.id:null;
  if(!id){if(error&&error.name!=='AuthSessionMissingError'&&error.status!==401&&error.status!==403)throw error;owner=null;set(false);return false;}
  if(owner===id&&state!==null)return state;
  const pass=await client.rpc('toolya_my_pass');
  if(pass.error||typeof pass.data?.active!=='boolean')throw Error('pass');
  owner=id;set(pass.data.active);
  return state;
 }
 async function allowed(){
  checking??=check().finally(()=>{checking=null;});
  try{if(await checking)return true;show();}
  catch{show(true);}
  return false;
 }
 function openPremium(){
  const group=doc.querySelector('[data-pass]');
  if(!group){root.location.assign(en()?'/en/premium-terms.html':'/premium-terms.html');return;}
  if(!group.getClientRects().length)doc.querySelector('.ty-tool-hero-settings,#settingsBtn,.b3-settings-trigger,.toolya-settings-trigger')?.click();
  group.open=true;group.scrollIntoView({block:'start'});group.querySelector('summary')?.focus({preventScroll:true});
 }
 function show(failed=false){
  if(dialog?.open)return;
  dialog?.remove();
  dialog=doc.createElement('dialog');dialog.className='toolya-soft-auth-dialog toolya-premium-export';dialog.setAttribute('aria-labelledby','toolya-premium-export-title');
  dialog.innerHTML='<div class="toolya-soft-auth-form"><h2 id="toolya-premium-export-title"></h2><p></p><button type="button" data-login></button><button type="button" data-browse></button><p data-note></p></div>';
  const q=s=>dialog.querySelector(s);
  q('h2').textContent=failed?t('Premium gerade nicht prüfbar','Cannot check Premium right now'):t('Export gehört zu Premium','Export is part of Premium');
  q('p').textContent=failed?t('Prüfe deine Internetverbindung und versuche es erneut. Deine Einträge sind davon nicht betroffen.','Check your internet connection and try again. Your entries are not affected.'):
   t('Mit Premium lädst du Sicherungen, PDF-Berichte, Tabellen und Kalenderdateien aus allen Toolya-Tools herunter. Ansehen, bearbeiten und im Konto speichern bleibt kostenlos.','With Premium you can download backups, PDF reports, tables and calendar files from every Toolya tool. Viewing, editing and saving in your account stay free.');
  q('[data-login]').textContent=t('Premium ansehen','View Premium');q('[data-login]').hidden=failed;
  q('[data-browse]').textContent=t('Schließen','Close');
  const note=q('[data-note]');note.hidden=failed;
  note.textContent=t('Eine Kopie deiner eigenen Daten bekommst du auf Anfrage kostenlos: ','You can request a free copy of your own data: ');
  const link=doc.createElement('a');link.href='mailto:info@toolya.app';link.textContent='info@toolya.app';note.append(link);
  q('[data-login]').onclick=()=>{dialog.close();openPremium();};
  q('[data-browse]').onclick=()=>dialog.close();
  doc.body.append(dialog);dialog.showModal();
 }
 function gate(original,self){
  const gated=async function(...args){return await allowed()?original.apply(self,args):undefined;};
  // Nur für die Schutzkopie, bevor eine Sicherung vorhandene Daten ersetzt.
  gated.safetyCopy=(...args)=>original.apply(self,args);
  return gated;
 }
 function wrap(){
  for(const name of HANDLERS){
   const original=root[name];
   if(typeof original==='function'&&!original.safetyCopy)root[name]=gate(original,root);
  }
 }
 let passing=null;
 doc.addEventListener('click',event=>{
  const target=event.target?.closest?.(MARK);
  if(!target||passing===target)return;
  event.preventDefault();event.stopImmediatePropagation();
  void allowed().then(ok=>{if(!ok||!target.isConnected)return;passing=target;try{target.click();}finally{passing=null;}});
 },true);
 root.print=gate(root.print,root);
 doc.addEventListener('toolya:premium-state',event=>{if(typeof event.detail==='boolean')set(event.detail);});
 function ready(){
  wrap();
  // Seiten ohne die gemeinsame Gestaltung (Startseite) laden sie erst hier nach.
  if(!doc.querySelector('link[href*="auth-page-gate.css"]')){const sheet=doc.createElement('link');sheet.rel='stylesheet';sheet.href='/shared/toolya/auth-page-gate.css';doc.head.append(sheet);}
  const quiet=()=>{check().catch(()=>{});};
  // Mit gültigem Pass sollen die Premium-Hinweise gar nicht erst stehen bleiben.
  if(doc.documentElement.hasAttribute('data-toolya-pass'))root.toolyaGuestAccess?.ready.then(result=>{if(result==='verified')quiet();});
  doc.getElementById('datensicherung')?.addEventListener('toggle',quiet);
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 root.toolyaPremiumExport=Object.freeze({allowed,handlers:HANDLERS});
})(window);
