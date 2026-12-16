const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const states=['returned','missing','unchecked'];
const label=(state,en)=>({returned:en?'Returned':'Zurückgegeben',missing:en?'Still missing':'Fehlt noch',unchecked:en?'Not checked':'Nicht geprüft'})[state];
export function partialReturn(rows){
 const parts=rows.map(({name,state})=>({name:name.trim(),state})).filter(row=>row.name);
 if(!parts.length||parts.length>30||parts.some(row=>row.name.length>100||!states.includes(row.state)))return null;
 const totals=Object.fromEntries(states.map(state=>[state,parts.filter(row=>row.state===state).length]));
 return {parts,totals};
}
const draftVersion='toolya-return-draft-v1';
export function readReturnDraft(text,item){
 if(typeof text!=='string'||text.length>22_000||!Number.isSafeInteger(item?.id))return null;
 try{
  const data=JSON.parse(text);
  if(data?.format!==draftVersion||data.loan!==item.id||data.title!==item.title||
     !Array.isArray(data.parts)||data.parts.length>30||
     data.parts.some(x=>typeof x?.name!=='string'||!states.includes(x.state)))return null;
  return partialReturn(data.parts);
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
 const move=el('details'),send=el('button',t('Fehlteile für den Umzug speichern','Save missing parts for the move'));
 send.type='button';
 move.append(el('summary',t('Fehlteile beim Umzug prüfen','Check missing parts during a move')),
  el('p',t('Nur als fehlend markierte Namen werden in einer unverschlüsselten Datei gespeichert. Öffne sie selbst in der Umzugshilfe. Die Datei wird nicht aktualisiert.',
  'Only names marked as missing go into an unencrypted file. Open it yourself in the moving helper list. The file does not update.')),send);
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
 let rows=[];
 function sync(){
  const receipt=partialReturn(rows.map(row=>({name:row.name.value,state:row.state.value})));
  status.textContent=receipt?states.map(state=>label(state,en)+': '+receipt.totals[state]).join(' · '):'';
  save.disabled=draft.disabled=!receipt;
  send.disabled=!receipt?.totals.missing;
  add.disabled=rows.length>=30;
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
 select.onchange=()=>{clear();appendPart(false);};
 draft.onclick=()=>{
  if(!unchanged())return;
  const receipt=sync();if(!receipt)return;
  download(JSON.stringify({format:draftVersion,loan:chosen().id,title:chosen().title,parts:receipt.parts}),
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
  clear();receipt.parts.forEach(part=>appendPart(false,part));
 };
 send.onclick=()=>{
  if(!unchanged())return;
  const content=movingParts(sync());
  if(content)download(content,'application/json;charset=utf-8',en?'Toolya-Missing-Parts.json':'Toolya-Fehlteile.json');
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
