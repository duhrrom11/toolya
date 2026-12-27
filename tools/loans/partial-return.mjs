const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const states=['returned','missing','unchecked'];
const label=(state,en)=>({returned:en?'Returned':'Zurückgegeben',missing:en?'Still missing':'Fehlt noch',unchecked:en?'Not checked':'Nicht geprüft'})[state];
export function partialReturn(rows){
 const parts=rows.map(({name,state})=>({name:name.trim(),state})).filter(row=>row.name);
 if(!parts.length||parts.length>30||parts.some(row=>row.name.length>100||!states.includes(row.state)))return null;
 const totals=Object.fromEntries(states.map(state=>[state,parts.filter(row=>row.state===state).length]));
 return {parts,totals};
}
const draftVersion='toolya-return-draft-v1',linkedDraftVersion='toolya-return-draft-v2';
const referenceValid=ref=>typeof ref==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(ref);
const signature=receipt=>receipt?JSON.stringify(receipt.parts):'';
export function createMoveTransfer(receipt,reference){
 if(!referenceValid(reference)||!receipt?.totals.missing)return null;
 return {reference,parts:receipt.parts.map(({name,state})=>({name,state}))};
}
export function linkedMovingParts(transfer){
 if(!transfer||!referenceValid(transfer.reference))return null;
 const names=transfer.parts.filter(row=>row.state==='missing').map(row=>row.name);
 return names.length?JSON.stringify({format:'toolya-missing-parts-v2',reference:transfer.reference,names}):null;
}
// The reference only links a temporary export. It is not authentication or proof of return.
export function readMoveReport(text,receipt,transfer){
 if(typeof text!=='string'||text.length>22000||!transfer||!referenceValid(transfer.reference)||
    signature(receipt)!==signature(transfer))return null;
 try{
  const data=JSON.parse(text);
  if(data?.format!=='toolya-found-parts-v1'||data.reference!==transfer.reference||!Array.isArray(data.found))return null;
  const missing=receipt.parts.map((row,index)=>row.state==='missing'?index:-1).filter(index=>index>=0);
  if(data.found.length>missing.length||new Set(data.found).size!==data.found.length||
     data.found.some(index=>!Number.isInteger(index)||index<0||index>=missing.length))return null;
  return data.found.map(index=>missing[index]);
 }catch{return null;}
}

export function readReturnDraft(text,item){
 if(typeof text!=='string'||text.length>22_000||!Number.isSafeInteger(item?.id))return null;
 try{
  const data=JSON.parse(text);
  if(![draftVersion,linkedDraftVersion].includes(data?.format)||data.loan!==item.id||data.title!==item.title||
     !Array.isArray(data.parts)||data.parts.length>30||
     data.parts.some(x=>typeof x?.name!=='string'||!states.includes(x.state)))return null;
  const receipt=partialReturn(data.parts);
  if(!receipt)return null;
  if(data.format===linkedDraftVersion){const transfer=createMoveTransfer(receipt,data.moveReference);if(!transfer)return null;return {...receipt,transfer};}
  return receipt;
 }catch{return null;}
}
export function partialReturnHtml(title,receipt,en){
 const head=en?'Return checklist':'Rückgabe-Checkliste';
 const note=en?'This is a checklist, not proof of receipt. The loan status in Toolya has not changed.':'Die Liste ist kein Empfangsnachweis. Der Leihstatus in Toolya wurde nicht geändert.';
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+head+'</title>'+
  '<style>body{font:1rem/1.5 system-ui;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#17233c}li{margin:0.6rem 0}</style>'+
  '<strong>Toolya</strong><h1>'+head+'</h1><h2>'+escape(title)+'</h2><p>'+note+'</p><ul>'+
  receipt.parts.map(x=>'<li>'+escape(x.name)+' · '+label(x.state,en)+'</li>').join('')+'</ul></html>';
}
export function mountPartialReturn(root,items,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const source=JSON.stringify(items);
 root.append(el('p',t('Prüfe Teile und Zubehör einer offenen Leihe. Der Leihstatus bleibt unverändert. Die Datei enthält nur den Titel und die hier eingetragenen Teile.',
  'Check parts and accessories for an open loan. This does not change the loan’s status. The file contains only the title and parts entered here.')));
 if(!items.length){root.append(el('p',t('Keine offene Leihe vorhanden.','There are no open loans.')));return;}
 const form=el('form'),select=el('select'), group=el('fieldset'),status=el('p'), actions=el('div');
 const itemLabel=el('label',t('Offene Leihe','Open loan'));
 for(const [i,item] of items.entries())select.append(new Option(item.title,String(i)));
 itemLabel.append(select);group.append(el('legend',t('Teile und Zubehör','Parts and accessories')));
 const add=el('button',t('Teil hinzufügen','Add a part'));
 add.type='button';
 const save=el('button',t('Rückgabeliste herunterladen','Download return checklist'));
 const draft=el('button',t('Privaten Entwurf speichern','Save private draft'));draft.type='button';
 const fileLabel=el('label',t('Entwurf für diese Leihe öffnen','Open draft for this loan')), file=el('input');
 file.type='file';file.accept='.json,application/json';fileLabel.append(file);
 const privacy=el('p',t('Der Entwurf ist eine unverschlüsselte Datei auf deinem Gerät. Behalte ihn für dich. Zum Teilen nutze die Rückgabeliste.',
  'The draft is an unencrypted file on your device. Keep it private. To share, use the return checklist.'));
 const move=el('details'),send=el('button',t('Fehlteile für den Umzug speichern','Save missing parts for the move')),
  reportInput=el('input'),reportLabel=el('label',t('Fundmeldung aus der Umzugshilfe öffnen','Open found-parts report from moving')),
  reportStatus=el('p'),reportChoices=el('div'),confirm=el('button',t('Ausgewählte Teile als tatsächlich zurückgegeben bestätigen','Confirm selected parts actually returned')),
  undo=el('button',t('Letzte Rückgabebestätigung zurücknehmen','Undo last return confirmation'));
 reportInput.type='file';reportInput.accept='.json,application/json';reportLabel.append(reportInput);
 confirm.type=undo.type='button';confirm.disabled=undo.disabled=true;
 reportStatus.setAttribute('role','status');
 send.type='button';
 move.append(el('summary',t('Fehlteile beim Umzug prüfen','Check missing parts during a move')),
  el('p',t('Nur als fehlend markierte Namen und ein zufälliger Verweis werden in einer unverschlüsselten Datei gespeichert. Öffne sie selbst in der Umzugshilfe. Die Datei wird nicht aktualisiert.',
  'Only names marked as missing and a random reference go into an unencrypted file. Open it yourself in the moving helper list. The file does not update.')),send,
  el('p',t('Die Datei erhält einen zufälligen Verweis. Speichere danach deinen privaten Entwurf, damit du die Fundmeldung später zuordnen kannst. Gefunden bedeutet nicht zurückgegeben. Bestätige nur tatsächlich erhaltene Teile.',
   'The file has a random reference. Save your private draft afterwards so you can match the found-parts report later. Found does not mean returned. Confirm only parts actually received.')),reportLabel,reportStatus,reportChoices,confirm,undo);
 const chosen=()=>items[Number(select.value)];
 const download=(content,mime,filename)=>{
  const url=URL.createObjectURL(new Blob([content],{type:mime}));
  const link=el('a');link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60_000);
 };
 const unchanged=()=>{
  if(JSON.stringify(current())===source)return true;
  form.replaceChildren(status);status.textContent=t('Die Leihliste hat sich geändert. Öffne die Prüfung erneut.','The loan list changed. Reopen the check.');
  return false;
 };
 status.setAttribute('role','status');
 let rows=[],transfer=null,pending=[],lastUndo=null,reportRequest=0;
 const namedRows=()=>rows.filter(row=>row.name.value.trim());
 const clearReport=()=>{pending=[];reportChoices.replaceChildren();confirm.disabled=true;reportStatus.textContent='';};
 const resetLink=()=>{reportRequest++;transfer=null;lastUndo=null;undo.disabled=true;clearReport();};

 function sync(){
  const receipt=partialReturn(rows.map(row=>({name:row.name.value,state:row.state.value})));
  status.textContent=receipt?states.map(state=>label(state,en)+': '+receipt.totals[state]).join(' · '):'';
  save.disabled=draft.disabled=!receipt;
  send.disabled=!receipt?.totals.missing;
  add.disabled=rows.length>=30;
  if(transfer&&signature(receipt)!==signature(transfer)){transfer=null;reportRequest++;clearReport();}
  if(lastUndo&&signature(receipt)!==lastUndo.after){lastUndo=null;undo.disabled=true;}
  return receipt;
 }
 function appendPart(focus,part){
  const row=el('div'),name=el('input'),state=el('select'),nameLabel=el('label',t('Teil','Part')),stateLabel=el('label',t('Rückgabestand','Return status'));
  name.maxLength=100;nameLabel.append(name);stateLabel.append(state);
  for(const key of ['unchecked','returned','missing'])state.append(new Option(label(key,en),key));
  if(part){name.value=part.name;state.value=part.state;}
  const remove=el('button',t('Teil entfernen','Remove part'));
  remove.type='button';remove.onclick=()=>{rows=rows.filter(x=>x.row!==row);row.remove();sync();add.focus();};
  row.append(nameLabel,stateLabel,remove);group.append(row);rows.push({row,name,state});sync();
  if(focus)name.focus();
 }
 add.onclick=()=>appendPart(true);
 form.oninput=sync;
 const clear=()=>{rows.forEach(x=>x.row.remove());rows=[];};
 select.onchange=()=>{resetLink();clear();appendPart(false);};
 draft.onclick=()=>{
  if(!unchanged())return;
  const receipt=sync();if(!receipt)return;
  download(JSON.stringify({format:transfer?linkedDraftVersion:draftVersion,loan:chosen().id,title:chosen().title,parts:receipt.parts,...(transfer?{moveReference:transfer.reference}:{})}),
   'application/json;charset=utf-8','Toolya-Return-Draft.json');
 };
 file.onchange=async()=>{
  const selectedFile=file.files[0];file.value='';
  if(!selectedFile||!unchanged())return;
  const item=chosen();
  const invalid=()=>{status.textContent=t('Das ist kein gültiger Entwurf für diese Leihe.','This is not a valid draft for this loan.');};
  if(selectedFile.size>22_000){invalid();return;}
  let receipt;
  try{receipt=readReturnDraft(await selectedFile.text(),item);}catch{invalid();return;}
  if(!form.isConnected||chosen()!==item||!unchanged())return;
  if(!receipt){invalid();return;}
  if(rows.some(row=>row.name.value.trim())){
   status.textContent=t('Entferne zuerst deine aktuellen Einträge oder öffne die Prüfung erneut.','Clear your current entries first or reopen the check.');return;
  }
  resetLink();clear();receipt.parts.forEach(part=>appendPart(false,part));transfer=receipt.transfer??null;
 };
 send.onclick=()=>{
  if(!unchanged())return;
  const receipt=sync();if(!receipt?.totals.missing)return;
  resetLink();
  transfer=createMoveTransfer(receipt,crypto.randomUUID());
  const content=linkedMovingParts(transfer);
  if(content){
   download(content,'application/json;charset=utf-8',en?'Toolya-Missing-Parts.json':'Toolya-Fehlteile.json');
   reportStatus.textContent=t('Verweis erstellt. Speichere jetzt den privaten Entwurf.','Reference created. Save your private draft now.');
  }
 };
 reportInput.onchange=async()=>{
  const selectedFile=reportInput.files[0];reportInput.value='';
  if(!selectedFile||!unchanged())return;
  clearReport();const request=++reportRequest,ref=transfer?.reference;
  let found=null;
  try{if(selectedFile.size<=22000)found=readMoveReport(await selectedFile.text(),sync(),transfer);}catch{}
  if(request!==reportRequest||!form.isConnected||transfer?.reference!==ref||!unchanged())return;
  if(!found){reportStatus.textContent=t('Fundmeldung passt nicht zum aktuellen Verweis. Öffne den richtigen privaten Entwurf.','Found-parts report does not match the current reference. Open the correct private draft.');return;}
  if(!found.length){reportStatus.textContent=t('In dieser Meldung wurde noch kein Teil gefunden.','No parts were found in this report yet.');return;}
  const receipt=sync();
  reportStatus.textContent=t('Gefunden gemeldet: ','Reported found: ')+found.length+t('. Wähle nur tatsächlich zurückgegebene Teile.','. Select only parts actually returned.');
  pending=found.map(index=>{
   const label=el('label'),check=el('input');check.type='checkbox';
   label.append(check,document.createTextNode(' '+receipt.parts[index].name+' ('+(index+1)+')'));
   check.onchange=()=>{confirm.disabled=!pending.some(row=>row.check.checked);};
   reportChoices.append(label);return {index,check};
  });
 };
 confirm.onclick=()=>{
  if(!unchanged()||!transfer)return;
  const receipt=sync();if(!transfer||!receipt)return;
  const indices=pending.filter(row=>row.check.checked).map(row=>row.index);
  if(!indices.length||indices.some(index=>receipt.parts[index]?.state!=='missing'))return;
  const named=namedRows();
  indices.forEach(index=>{named[index].state.value='returned';});
  transfer=null;reportRequest++;clearReport();
  const after=sync();lastUndo={after:signature(after),indices};undo.disabled=false;
  reportStatus.textContent=t('Nur im Entwurf bestätigt: ','Confirmed in this draft only: ')+indices.length;
 };
 undo.onclick=()=>{
  if(!unchanged()||!lastUndo)return;
  const receipt=sync();if(!lastUndo||signature(receipt)!==lastUndo.after)return;
  const named=namedRows();
  lastUndo.indices.forEach(index=>{named[index].state.value='missing';});
  lastUndo=null;undo.disabled=true;sync();
  reportStatus.textContent=t('Bestätigung zurückgenommen. Für eine neue Fundmeldung eine neue Fehlteile-Datei erstellen.','Confirmation undone. Create a new missing parts file for another report.');
 };
 actions.append(add,draft,fileLabel,privacy,move,save);form.append(itemLabel,group,actions,status);root.append(form);appendPart(false);
 form.onsubmit=event=>{
  event.preventDefault();
  if(!unchanged())return;
  const receipt=sync();if(!receipt)return;
  download(partialReturnHtml(chosen().title,receipt,en),'text/html;charset=utf-8',
   en?'Toolya-Partial-Return.html':'Toolya-Teilrueckgabe.html');
 };
}

// Only the selected missing part names cross tools. Never include a loan ID or a contact.
export function movingParts(receipt){
 const names=receipt?.parts.filter(row=>row.state==='missing').map(row=>row.name)??[];
 if(!names.length)return null;
 return JSON.stringify({format:'toolya-missing-parts-v1',names});
}
