/* Tools ohne Konto ausprobieren. Einträge bleiben nur in diesem Tab.
 * Erst beim Anmelden oder Registrieren werden sie für höchstens sieben Tage
 * im Browser abgelegt und danach in das Konto mit derselben E-Mail übernommen. */
(function(root){
 'use strict';
 const SESSION='toolya-trial-v1:',PENDING='toolya-trial-pending-v1',KEEP=7*86400000;
 const memory=new Map(),unsaved=new Set();
 let active=false,started=false,leaving=false,asked=-1,changes=0,bar,dialog;
 const doc=root.document;
 const copy=value=>JSON.parse(JSON.stringify(value));
 const en=()=>(root.__toolyaUILocale||root.__toolyaEstateLocale||doc?.documentElement.lang)==='en';
 const t=(de,english)=>en()?english:de;
 const mail=value=>typeof value==='string'?value.trim().toLowerCase():'';

 function read(tool){
  if(memory.has(tool))return memory.get(tool);
  let row=null;
  try{
   const saved=JSON.parse(root.sessionStorage.getItem(SESSION+tool)||'null');
   if(saved&&Number.isSafeInteger(saved.revision)&&saved.revision>0&&saved.data&&typeof saved.data==='object'&&!Array.isArray(saved.data))row=saved;
  }catch{}
  memory.set(tool,row);
  return row;
 }
 function write(tool,row){
  memory.set(tool,row);
  // Große Fotos können den Speicher des Tabs sprengen. Dann bleiben die
  // Einträge im Arbeitsspeicher, bis die Seite neu geladen wird.
  try{root.sessionStorage.setItem(SESSION+tool,JSON.stringify(row));}
  catch{try{root.sessionStorage.removeItem(SESSION+tool);}catch{}}
  changes++;paint();
 }
 function repository(tool){
  return Object.freeze({
   async read(){const row=read(tool);return row?{exists:true,data:copy(row.data),revision:row.revision}:{exists:false,data:null,revision:null};},
   async save(data,expected){
    const row=read(tool);
    if((row?.revision??null)!==expected)throw new Error('Datenstand hat sich verändert.');
    const next={revision:(expected??0)+1,data:copy(data)};
    write(tool,next);
    return {revision:next.revision,data:copy(next.data)};
   }
  });
 }
 function all(){
  const found={};
  try{for(let i=0;i<root.sessionStorage.length;i++){const key=root.sessionStorage.key(i);if(key?.startsWith(SESSION)){const row=read(key.slice(SESSION.length));if(row)found[key.slice(SESSION.length)]=row.data;}}}catch{}
  for(const [tool,row] of memory)if(row)found[tool]=row.data;
  return found;
 }
 const hasEntries=()=>unsaved.size>0||Object.keys(all()).length>0;
 function pending(){
  try{
   const saved=JSON.parse(root.localStorage.getItem(PENDING)||'null');
   if(!saved)return null;
   if(!mail(saved.email)||!Number.isFinite(saved.at)||Date.now()-saved.at>KEEP||!saved.tools||typeof saved.tools!=='object'){root.localStorage.removeItem(PENDING);return null;}
   return saved;
  }catch{return null;}
 }
 // Vor einer Anmeldung aufrufen. false heißt: Es konnte nichts abgelegt werden.
 function stash(email){
  if(!active||!mail(email))return true;
  const tools=all();
  if(!Object.keys(tools).length)return true;
  const before=pending(),same=before&&mail(before.email)===mail(email);
  try{root.localStorage.setItem(PENDING,JSON.stringify({email:mail(email),at:Date.now(),tools:{...(same?before.tools:{}),...copy(tools)}}));return true;}
  catch{return false;}
 }
 function waiting(tool,email){
  const saved=pending();
  if(!saved||mail(saved.email)!==mail(email)||!Object.hasOwn(saved.tools,tool))return null;
  return copy(saved.tools[tool]);
 }
 function discard(tool){
  memory.delete(tool);
  try{root.sessionStorage.removeItem(SESSION+tool);}catch{}
  const saved=pending();
  if(!saved||!Object.hasOwn(saved.tools,tool))return;
  delete saved.tools[tool];
  try{if(Object.keys(saved.tools).length)root.localStorage.setItem(PENDING,JSON.stringify(saved));else root.localStorage.removeItem(PENDING);}catch{}
 }
 // Neue Einträge an vorhandene anhängen. Nichts überschreiben oder verdoppeln.
 function merge(existing,incoming){
  const next=copy(existing);let added=0;
  for(const [key,value] of Object.entries(incoming||{})){
   // Feste Raster wie das Hochbeet und Vorräte mit Startwerten bleiben unverändert.
   if(!Array.isArray(value)||key==='beetSlots'||key==='gardenLayout')continue;
   const target=Array.isArray(next[key])?next[key]:(next[key]=[]);
   const ids=new Set(target.map(item=>item?.id).filter(id=>id!=null).map(String)),same=new Set(target.map(item=>JSON.stringify(item)));
   for(const item of value){
    if((item?.id!=null&&ids.has(String(item.id)))||same.has(JSON.stringify(item)))continue;
    target.push(copy(item));added++;
   }
  }
  return {data:next,added};
 }
 async function adopt({controller,tool,user,ask=text=>root.confirm(text)}){
  const incoming=waiting(tool,user?.email);
  if(!incoming){memory.delete(tool);return false;}
  if(controller.revision===null){await controller.replace(incoming);}
  else{
   const {data,added}=merge(controller.snapshot(),incoming);
   if(added&&!await ask(t('Du hast ohne Anmeldung neue Einträge gemacht. Zu deinem Konto hinzufügen? Mit „Abbrechen“ werden sie verworfen.','You added new entries without signing in. Add them to your account? “Cancel” discards them.'))){discard(tool);return false;}
   if(added)await controller.replace(data);
  }
  discard(tool);
  root.setTimeout?.(()=>root.toolyaNotice?.('success',t('Deine Einträge sind jetzt in deinem Konto gespeichert.','Your entries are now saved in your account.')),0);
  return true;
 }

 function paint(){
  if(!bar)return;
  const dirty=hasEntries();
  bar.dataset.dirty=String(dirty);
  bar.querySelector('p').textContent=dirty
   ?t('Noch nicht gespeichert: Deine Einträge gehen verloren, wenn du diesen Tab schließt.','Not saved yet: your entries are lost when you close this tab.')
   :t('Du kannst ohne Konto loslegen. Zum dauerhaften Speichern registrierst du dich kostenlos.','You can start without an account. Register for free to save permanently.');
  bar.querySelector('button').textContent=dirty?t('Kostenlos speichern','Save for free'):t('Anmelden oder registrieren','Sign in or register');
  bar.setAttribute('aria-label',t('Nutzung ohne Konto','Using without an account'));
 }
 let openAccount=null;
 const account=()=>openAccount?openAccount():root.toolyaGuestAccess?.open('save');
 function askBeforeLeaving(go){
  dialog?.remove();
  dialog=doc.createElement('dialog');dialog.className='toolya-soft-auth-dialog toolya-trial-leave';dialog.setAttribute('aria-labelledby','toolya-trial-leave-title');
  dialog.innerHTML='<div class="toolya-soft-auth-form"><h2 id="toolya-trial-leave-title"></h2><p></p><button type="button" data-login></button><button type="button" data-stay></button><button type="button" data-browse></button></div>';
  const q=s=>dialog.querySelector(s);
  q('h2').textContent=t('Deine Einträge behalten?','Keep your entries?');
  q('p').textContent=t('Du nutzt Toolya gerade ohne Konto. Schließt du diesen Tab, gehen deine Einträge verloren. Mit einem kostenlosen Konto bleiben sie gespeichert.','You are using Toolya without an account. If you close this tab, your entries are lost. With a free account they stay saved.');
  q('[data-login]').textContent=t('Kostenlos registrieren','Register for free');
  q('[data-stay]').textContent=t('Hier bleiben','Stay here');
  q('[data-browse]').textContent=t('Ohne Speichern weiter','Continue without saving');
  q('[data-login]').onclick=()=>{dialog.close();account();};
  q('[data-stay]').onclick=()=>dialog.close();
  q('[data-browse]').onclick=()=>{asked=changes;dialog.close();go();};
  doc.body.append(dialog);dialog.showModal();
 }
 function onLink(event){
  if(!active||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=event.target?.closest?.('a[href]');
  if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
  const url=new URL(link.href,root.location.href);
  if(!/^https?:$/.test(url.protocol)||(url.origin===root.location.origin&&url.pathname===root.location.pathname))return;
  if(!hasEntries()||asked===changes)return;
  event.preventDefault();
  askBeforeLeaving(()=>{leaving=true;root.location.assign(url.href);});
 }
 function show(){
  const main=doc.getElementById('main-content')||doc.querySelector('main');
  if(!main||bar||!active)return;
  bar=doc.createElement('aside');bar.className='toolya-trial-bar';bar.innerHTML='<p></p><button type="button" data-toolya-guest-allow></button>';
  bar.querySelector('button').onclick=account;
  main.before(bar);paint();
 }
 function stop(){active=false;openAccount=null;unsaved.clear();bar?.remove();bar=null;}
 function start(options={}){
  if(active)return;
  active=true;openAccount=options.account||null;
  if(started){show();return;}
  started=true;
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',show,{once:true});else show();
  doc.addEventListener('toolya:locale-change',paint);doc.addEventListener('toolya:estate-locale-change',paint);
  doc.addEventListener('click',onLink);
  // Den Text dieser Warnung bestimmt der Browser. Auf Handys erscheint sie oft nicht.
  root.addEventListener('beforeunload',event=>{if(!active||leaving||!hasEntries())return;event.preventDefault();event.returnValue='';});
 }
 // Ohne Konto wird nichts in der Cloud gespeichert. Die Rückmeldung muss das sagen.
 function honest(message){
  if(!active||typeof message!=='string'||!/Toolya Cloud|\bCloud gespeichert|WG-Änderungen online|Household changes saved/i.test(message))return message;
  return t('Übernommen, aber noch nicht dauerhaft gespeichert.','Added, but not permanently saved yet.');
 }
 if(doc){
  // Einmal beim Setzen umhüllen. Wer die Funktion selbst erweitert, bekommt so immer die vorige Fassung.
  const wrap=value=>typeof value==='function'?(type,message,...rest)=>value(type,honest(message),...rest):value;
  let notice=wrap(root.toolyaNotice);
  Object.defineProperty(root,'toolyaNotice',{configurable:true,enumerable:true,get:()=>notice,set:value=>{notice=wrap(value);}});
 }
 root.toolyaTrial=Object.freeze({
  user:Object.freeze({id:'toolya-ohne-konto',email:'',is_anonymous:false}),
  get active(){return active;},start,repository,stash,adopt,merge,waiting,discard,hasEntries,
  // Für Werkzeuge, deren Inhalt aus Sicherheitsgründen nirgends abgelegt wird.
  hold(tool,filled){if(filled)unsaved.add(tool);else unsaved.delete(tool);changes++;paint();},
  stop,leave(){leaving=true;}
 });
})(typeof window==='undefined'?globalThis:window);
