import {budgetLocaleBindings} from './budget-locale-drafts.mjs';
import {validateCapture,unitPrice,speechFields,occasionTotal,queueReceipts,removeInbox,scanReceiptBatch,receiptArchive} from './budget-capture.mjs';
import {parseCents,decimalCents} from './budget-domain.mjs';
// Match the receipt form's accepted positive decimal formats.
export function receiptCents(raw){
 const value=String(raw).trim();
 let locale;
 if(/^\d+(?:[.,]\d{1,2})?$/.test(value))locale=value.includes(',')?'de':'en';
 else if(/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(value))locale='de';
 else if(/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(value))locale='en';
 else throw new RangeError('amount');
 const cents=parseCents(value,locale);
 const amount=cents/100;
 if(cents<=0||Math.round(amount*100)!==cents||Number(amount.toFixed(2))!==amount)throw new RangeError('amount');
 return cents;
}
export function mountCapture(root,api){
 const en=()=>window.__toolyaUILocale==='en',t=(a,b)=>en()?b:a,locale=()=>en()?'en':'de';
 const bindings=budgetLocaleBindings(root,locale),{el}=bindings;
 const details=el('details'),summary=el('summary',()=>t('Belegerfassung erweitern','Advanced receipt capture')),body=el('div'),status=el('p');details.className='border rounded-xl p-3 space-y-3';body.className='space-y-3';status.setAttribute('role','status');details.append(summary,body,status);root.append(details);
 let busy=false,generation=0,speechGeneration=0,recognition=null,context=null;
 const setStatus=(de,en)=>bindings.text(status,()=>t(de,en));
 function stopSpeech(){speechGeneration++;const old=recognition;recognition=null;if(old)try{old.abort?.();}catch{}}
 function clear(){generation++;context=null;stopSpeech();body.replaceChildren();setStatus('','');bindings.refresh();}
 const field=(id)=>document.getElementById(id);
 const money=c=>new Intl.NumberFormat(en()?'en-GB':'de-DE',{style:'currency',currency:'EUR'}).format(c/100);
 function render(){
 clear();if(!details.open)return;
 const view=generation;
 try{
 const ctx=api.context(),state=validateCapture(api.capture());context=ctx;
 const current=()=>root.isConnected&&details.open&&view===generation&&api.sameContext(ctx);
 const section=(a,b)=>{const s=el('section');s.className='border rounded-lg p-2 space-y-2';s.append(el('h4',()=>t(a,b)));body.append(s);return s;};
 const input=(label,type='text')=>{const n=el('input');n.type=type;bindings.attr(n,'aria-label',label);bindings.attr(n,'placeholder',label);n.className='border rounded p-2 w-full';return n;};
 const button=(a,b,fn)=>{const n=el('button',()=>t(a,b));n.type='button';n.className='border rounded p-2';n.addEventListener('click',()=>{if(n.isConnected&&current())fn();});return n;};
 const run=async fn=>{if(busy||!current())return;busy=true;try{await fn();if(!root.isConnected||!api.sameContext(ctx))return;render();setStatus('Gespeichert.','Saved.');}catch{if(current())setStatus('Nicht gespeichert. Eingaben oder Cloud prüfen.','Not saved. Check input or cloud.');}finally{busy=false;}};
 const save=fn=>run(()=>api.saveCapture(ctx,s=>{if(!current()||JSON.stringify(validateCapture(s))!==JSON.stringify(state))throw Error('stale capture');return fn(s);}));
 const templates=section('Buchungsvorlagen','Transaction templates');
 templates.append(button('Aktuelle Eingaben als Vorlage speichern','Save current fields as template',()=>save(s=>({...s,templates:[...s.templates,{id:crypto.randomUUID(),title:field('receiptTitle').value,store:field('receiptStore').value,category:field('receiptCategory').value,cents:receiptCents(field('receiptPrice').value)}]}))));
 for(const r of state.templates){const row=el('div',()=>r.title+' · '+money(r.cents)+' ');row.append(button('Übernehmen','Apply',()=>{if(!api.sameContext(ctx))return;field('receiptTitle').value=r.title;field('receiptStore').value=r.store;field('receiptCategory').value=r.category;field('receiptPrice').value=decimalCents(r.cents);}),button('Löschen','Delete',()=>save(s=>({...s,templates:s.templates.filter(x=>x.id!==r.id)}))));templates.append(row);}
 const voice=section('Spracheingabe','Voice input'),transcript=input(()=>t('Titel und Betrag, z. B. Einkauf 12,50','Title and amount, e.g. Groceries 12.50'));
 const transcriptDraft=bindings.draft(transcript,{example:format=>format==='en'?'Groceries 12.50':'Einkauf 12,50'});
 voice.append(transcript,transcriptDraft.hint,button('Text übernehmen','Apply text',()=>{try{if(!api.sameContext(ctx))return;const r=speechFields(transcript.value,transcriptDraft.format());field('receiptTitle').value=r.title;if(r.cents!=null)field('receiptPrice').value=decimalCents(r.cents);}catch{setStatus('Text prüfen.','Check text.');}}));
 voice.append(button('Mikrofon starten','Start microphone',()=>{const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){setStatus('Browser unterstützt keine Spracheingabe. Text eingeben.','Browser does not support speech recognition. Enter text.');return;}try{stopSpeech();const token=speechGeneration,rec=new Speech();recognition=rec;const valid=()=>current()&&token===speechGeneration&&transcript.isConnected;const speechLocale=locale();rec.lang=speechLocale==='en'?'en-GB':'de-DE';rec.onresult=e=>{if(valid()){transcript.value=e.results[0][0].transcript;transcriptDraft.setFormat(speechLocale);bindings.refresh();}};rec.onerror=()=>{if(!valid())return;setStatus('Spracheingabe fehlgeschlagen.','Speech recognition failed.');};rec.start();}catch{setStatus('Mikrofon nicht verfügbar.','Microphone unavailable.');}}));
 const inbox=section('Beleg-Eingang und Stapel','Receipt inbox and batch'),files=input(()=>t('Belegbilder','Receipt images'),'file');files.multiple=true;files.accept='image/jpeg,image/png,image/gif,image/webp';inbox.append(files,button('Bilder in Eingang speichern','Save images to inbox',()=>run(async()=>{const selected=Array.from(files.files||[]);if(!selected.length||selected.reduce((a,f)=>a+f.size,0)>4*1024*1024)throw Error('files');const rows=await Promise.all(selected.map(f=>new Promise((resolve,reject)=>{if(!['image/jpeg','image/png','image/gif','image/webp'].includes(f.type)||!f.size)return reject(Error('file'));const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve({id:crypto.randomUUID(),name:f.name,photo:reader.result});reader.readAsDataURL(f);})));if(!current())throw Error('session');await api.saveCapture(ctx,s=>{if(!current())throw Error('session');return queueReceipts(s,rows);});})));
 const download=button('Alle Belegbilder als ZIP herunterladen','Download all receipt images as ZIP',()=>{
  if(busy||!api.sameContext(ctx))return;
  try{
   if(!confirm(t('Alle eigenen Belegbilder einschließlich Eingang lokal herunterladen?','Download all your receipt images including the inbox locally?')))return;
   if(!current())return;
   const archive=receiptArchive(api.entries(),api.capture());
   if(!current())return;
   const url=URL.createObjectURL(new Blob([archive],{type:'application/zip'})),link=el('a');
   try{link.href=url;link.download='toolya-receipts.zip';document.body.append(link);link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
   setStatus('ZIP zum Download angeboten.','ZIP offered for download.');
  }catch{setStatus('Kein Download. Belegbilder oder Archivgröße prüfen (max. 32 MB, 1000 Bilder).','No download. Check receipt images or archive size (max. 32 MB, 1000 images).');}
 });
 download.dataset.premiumExport='';
 inbox.append(download);
 const batchOutput=el('div');
 inbox.append(button('Stapel mit OCR prüfen','Review batch with OCR',async()=>{
 if(busy||!api.sameContext(ctx)||!state.inbox.length)return;busy=true;let worker;
 try{
 const language=field('receiptOcrLanguage').value;
 const {loadOcrLibrary}=await import('../../shared/toolya/receipt-ocr.mjs');
 const library=await loadOcrLibrary();if(!current())return;
 worker=await library.createWorker(language);if(!current())return;
 const results=await scanReceiptBatch(state.inbox,language,async photo=>(await worker.recognize(photo)).data.text,()=>current()&&batchOutput.isConnected);
 if(!current()||!batchOutput.isConnected)return;
 batchOutput.replaceChildren();bindings.refresh();
 for(const r of results){const row=el('div'),label=state.inbox.find(x=>x.id===r.id)?.name||'';row.append(el('strong',label),el('pre',r.error?()=>t('OCR fehlgeschlagen','OCR failed'):r.text));row.className='border rounded p-2 whitespace-pre-wrap break-words';batchOutput.append(row);}
 setStatus('Ergebnisse prüfen und Belege einzeln öffnen.','Review results and open receipts individually.');
 }catch{if(current())setStatus('Stapelprüfung abgebrochen.','Batch review interrupted.');}finally{if(worker)try{await worker.terminate();}catch{}busy=false;}
 }),batchOutput);
 for(const r of state.inbox){const row=el('div',r.name+' ');row.append(button('Im Belegformular öffnen','Open in receipt form',async()=>{if(!api.sameContext(ctx))return;try{await api.openInbox(ctx,r.id);}catch{if(current())setStatus('Bild konnte nicht geöffnet werden.','Could not open image.');}}),button('Aus Eingang entfernen','Remove from inbox',()=>save(s=>removeInbox(s,r.id))));inbox.append(row);}
 const unit=section('Grundpreis','Unit price'),price=input(()=>t('Preis','Price')),qty=input(()=>t('Menge','Quantity')),units=el('select'),result=el('p');
 const priceDraft=bindings.draft(price),qtyDraft=bindings.draft(qty,{example:format=>format==='en'?'1.25':'1,25'});
 price.inputMode=qty.inputMode='decimal';
 for(const u of ['g','kg','ml','l','pc']){const o=el('option',()=>u==='pc'?t('Stück','piece'):u);o.value=u;units.append(o);}bindings.attr(units,'aria-label',()=>t('Einheit','Unit'));
 unit.append(price,priceDraft.hint,qty,qtyDraft.hint,units,button('Berechnen','Calculate',()=>{try{const r=unitPrice(parseCents(price.value,priceDraft.format()),qty.value,units.value,qtyDraft.format());bindings.text(result,()=>money(r.cents)+' / '+(r.unit==='pc'?t('Stück','piece'):r.unit));}catch{bindings.text(result,()=>t('Preis und Menge prüfen.','Check price and quantity.'));}}),result);
 const occasions=section('Anlassbezogene Ausgaben','Occasion expenses'),name=input(()=>t('Anlass','Occasion'));occasions.append(name,button('Anlass erstellen','Create occasion',()=>save(s=>({...s,occasions:[...s.occasions,{id:crypto.randomUUID(),title:name.value,bookingIds:[]}]}))));
 for(const o of state.occasions){const row=el('div',()=>o.title+' · '+money(occasionTotal(api.entries(),o))),picker=el('select');bindings.attr(picker,'aria-label',()=>t('Buchung','Transaction'));for(const r of api.entries().filter(r=>r.entryType!=='einnahme'&&r.category!=='Einnahme'&&r.transferId==null)){const opt=el('option',r.date+' · '+r.title);opt.value=String(r.id);picker.append(opt);}row.append(picker,button('Zuordnen','Assign',()=>save(s=>({...s,occasions:s.occasions.map(x=>x.id===o.id?{...x,bookingIds:[...x.bookingIds,Number(picker.value)]}:x)}))),button('Zuordnung lösen','Unassign',()=>save(s=>({...s,occasions:s.occasions.map(x=>x.id===o.id?{...x,bookingIds:x.bookingIds.filter(k=>k!==Number(picker.value))}:x)}))),button('Anlass löschen','Delete occasion',()=>save(s=>({...s,occasions:s.occasions.filter(x=>x.id!==o.id)}))));occasions.append(row);}
 }catch{setStatus('Cloud nicht bereit.','Cloud not ready.');}
 }
 details.addEventListener('toggle',render);document.addEventListener('toolya:locale-change',()=>{if(!root.isConnected)return;if(context&&!api.sameContext(context)){clear();return;}bindings.refresh();});return {render,clear};
}
