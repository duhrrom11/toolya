import { readMoving } from './moving-state.mjs';

// A read-only view over the active move; no content, contact, box label or credential is exported.
export function helperSheetGroups(snapshot) {
  const {projects,rooms,assignments} = readMoving(snapshot);
  const project = projects.find(p => p.status === 'active');
  if (!project) return [];
  const privateBoxes = new Set(snapshot.boxes.filter(box => box.keepWithMe === true).map(box => box.id));
  const destinations = new Map(rooms.filter(room => room.projectId === project.id && !room.archived)
    .map(room=>[room.id,{room:room.name,floor:typeof room.floor==='string'?room.floor.trim():''}]));
  const groups = new Map();
  for (const assignment of assignments) {
    if (assignment.projectId !== project.id || privateBoxes.has(assignment.boxId) ||
        !destinations.has(assignment.targetRoomId) || typeof assignment.trip !== 'string' || !assignment.trip.trim()) continue;
    const trip = assignment.trip.trim();
    const key = JSON.stringify([trip, assignment.targetRoomId]);
    if (!groups.has(key)) groups.set(key,{trip,...destinations.get(assignment.targetRoomId),boxIds:[]});
    groups.get(key).boxIds.push(assignment.boxId);
  }
  return [...groups.values()].map(group=>({...group,boxIds:group.boxIds.sort((a,b)=>a-b)}))
    .sort((a,b)=>a.trip.localeCompare(b.trip)||a.room.localeCompare(b.room)||a.floor.localeCompare(b.floor)||a.boxIds[0]-b.boxIds[0]);
}

export function helperSheetHtml(boxIds, en = false) {
  if (!Array.isArray(boxIds)||!boxIds.length||boxIds.some(id=>!Number.isSafeInteger(id))) throw new Error('invalid-box-list');
  const t=(de,english)=>en?english:de;
  return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
    '<title>'+t('Toolya · Helferliste','Toolya · Helper list')+'</title>'+
    '<style>body{margin:1rem auto;padding:0 1rem;max-width:40rem;font:1rem/1.5 system-ui;color:#17233a}ul{padding:0;list-style:none}li{min-height:44px;border-bottom:1px solid #8a9db7;padding:.5rem;break-inside:avoid}input{width:1.35rem;height:1.35rem;margin-right:1rem;vertical-align:middle}@media print{body{padding:0}li{min-height:1.5rem}}</style>'+
    '<body><strong>Toolya</strong><h1>'+t('Helferliste','Helper list')+'</h1><p>'+
    t('Ankunft abhaken. Ziel und Fahrt bitte vor der Übergabe persönlich absprechen.','Tick each box on arrival. Confirm the destination and trip separately before handover.')+
    '</p><ul>'+boxIds.map(id=>'<li><label><input type="checkbox">'+t('Kiste ','Box ')+String(id)+'</label></li>').join('')+
    '</ul></body></html>';
}

// Local, printable snapshot only. The recipient cannot infer the plan, address,
// other groups, item contents or any identity from the exported document.
// A checked arrival and an explicit receipt are intentionally separate.
export function arrivalReportHtml(report,en=false){
  const validIds=ids=>Array.isArray(ids)&&ids.every(Number.isSafeInteger)&&new Set(ids).size===ids.length;
  if(!report||!validIds(report.boxIds)||!report.boxIds.length||!validIds(report.checked)||!validIds(report.missing)||
     typeof report.receiptConfirmed!=='boolean'||(report.receiptConfirmed&&report.missing.length)||
     report.checked.length+report.missing.length!==report.boxIds.length||
     new Set([...report.checked,...report.missing]).size!==report.boxIds.length||
     [...report.checked,...report.missing].some(id=>!report.boxIds.includes(id)))throw new Error('invalid-arrival-report');
  const t=(de,english)=>en?english:de;
  const checked=new Set(report.checked);
  const title=t('Persönliches Ankunftsprotokoll','Personal arrival report');
  return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
    '<title>'+title+'</title><style>body{margin:1rem auto;padding:0 1rem;max-width:40rem;font:1rem/1.5 system-ui;color:#17233a}ul{padding:0;list-style:none}li{padding:.5rem;border-bottom:1px solid #8a9db7;break-inside:avoid}@media print{body{padding:0}}</style>'+
    '<body><strong>Toolya</strong><h1>'+title+'</h1><p>'+
    t('Momentaufnahme einer persönlichen Prüfung. Kein unterschriebener oder automatisch bestätigter Übergabenachweis.','Snapshot of a personal check. Not a signed or automatically verified handover record.')+
    '</p><p>'+t('Geprüft: ','Checked: ')+report.checked.length+' / '+report.boxIds.length+
    ' · '+t('Offen: ','Missing: ')+report.missing.length+'</p><p>'+
    (report.receiptConfirmed?t('Empfang in dieser Sitzung ausdrücklich bestätigt.','Receipt explicitly confirmed in this session.'):
    t('Empfang noch nicht ausdrücklich bestätigt.','Receipt not yet explicitly confirmed.'))+
    '</p><ul>'+report.boxIds.map(id=>'<li>'+t('Kiste ','Box ')+String(id)+' · '+
      (checked.has(id)?t('Geprüft','Checked'):t('Noch offen','Still missing'))+'</li>').join('')+'</ul></body></html>';
}

export function mountMovingHelperSheet(root, snapshot, en, stillCurrent) {
  const t=(de,english)=>en?english:de;
  const groups=helperSheetGroups(snapshot);
  const message=document.createElement('p');
  message.setAttribute('role','status');
  root.append(message);
  if (!groups.length) {
    message.textContent=t('Weise einer Transportkiste im Umzugsplaner eine Fahrt und einen Zielraum zu.','Assign a trip and a destination room to a transport box in the moving planner.');
    return;
  }
  const label=document.createElement('label');
  label.textContent=t('Fahrt und Zielraum','Trip and destination room');
  const select=document.createElement('select');
  const labelFor=g=>[g.trip,g.room,g.floor].filter(Boolean).join(' · ');
  const duplicates=new Map();
  groups.forEach(g=>duplicates.set(labelFor(g),(duplicates.get(labelFor(g))||0)+1));
  groups.forEach((g,i)=>{
    const text=labelFor(g);
    // Keep details on the authenticated planner screen; the shared file has only box IDs.
    select.append(new Option(duplicates.get(text)>1?text+t(' · ab Kiste ',' · from box ')+g.boxIds[0]:text,String(i)));
  });
  label.append(select);
  const button=document.createElement('button');
  button.type='button';
  button.textContent=t('Helferliste herunterladen','Download helper list');
  const preview=document.createElement('p');
  const show=()=>{
    const ids=groups[Number(select.value)].boxIds;
    message.textContent=(ids.length===1?t('Eine Kiste','One box'):ids.length+t(' Kisten',' boxes'))+
      t(' auf der Liste. Nur Kistennummern werden weitergegeben.',' on the list. Only box numbers are shared.');
    preview.textContent=t('Vorschau der Nummern: ','Preview of box numbers: ')+ids.slice(0,10).join(', ')+
      (ids.length>10?t(' und '+(ids.length-10)+' weitere',' and '+(ids.length-10)+' more'):'');
  };
  select.onchange=show;
  const valid=()=>{
    const live=stillCurrent();
    if(!live||JSON.stringify(helperSheetGroups(live))!==JSON.stringify(groups)){
      root.replaceChildren();
      message.textContent=t('Der Umzugsplan hat sich geändert. Öffne die Helferliste erneut.','The move plan has changed. Reopen the helper list.');
      root.append(message);
      return false;
    }
    return true;
  };
  button.onclick=()=>{
    if(!valid())return;
    const url=URL.createObjectURL(new Blob([helperSheetHtml(groups[Number(select.value)].boxIds,en)],{type:'text/html;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;
    a.download=en?'Toolya-Helper-List.html':'Toolya-Helferliste.html';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  root.append(label,preview,button);
  mountArrivalCheck(root,groups,select,valid,en);
  mountMissingParts(root,valid,en);
  show();
}

// Session-only tally. A helper's observation is not an authenticated delivery receipt.
export function arrivalTally(groups){
  const expected=new Map(),seen=new Set(),history=[],misroutes=[],received=new Set();
  for(const group of groups) for(const id of group.boxIds)expected.set(id,group);
  return {
    check(group,value){
      const id=/^\d+$/.test(value.trim())?Number(value):NaN;
      const target=expected.get(id);
      if(!target||!groups.includes(group))return {state:'unknown'};
      if(target!==group){
        // A later contradictory observation invalidates the earlier check and receipt.
        if(seen.delete(id)){
          received.delete(target);
          history.splice(history.indexOf(id),1);
        }
        misroutes.push({id, observed:group, expected:target});
        return {state:'misrouted',target};
      }
      if(seen.has(id))return {state:'duplicate'};
      seen.add(id);
      history.push(id);
      return {state:'checked',id};
    },
    confirmReceipt(group){
      if(!groups.includes(group)||!group.boxIds.length||!group.boxIds.every(id=>seen.has(id)))return false;
      received.add(group);return true;
    },
    // Aggregate across the current transport groups only (no private or unassigned boxes).
    overview:()=>({boxes:expected.size,checked:seen.size,groups:groups.length,
      complete:groups.filter(g=>g.boxIds.length&&g.boxIds.every(id=>seen.has(id))).length,
      received:received.size}),
    // Cycle through other lists without changing any checks or receipts.
    nextPending(group){
      const start=groups.indexOf(group);
      if(start<0)return null;
      for(let offset=1;offset<groups.length;offset++){
        const candidate=groups[(start+offset)%groups.length];
        if(candidate.boxIds.length&&!received.has(candidate))return candidate;
      }
      return null;
    },
    receiptConfirmed:group=>received.has(group),
    report(group){
      if(!groups.includes(group))return null;
      const boxIds=[...group.boxIds];
      return {boxIds,checked:boxIds.filter(id=>seen.has(id)),missing:boxIds.filter(id=>!seen.has(id)),receiptConfirmed:received.has(group)};
    },
    revokeReceipt:group=>received.delete(group),
    missing:group=>group.boxIds.filter(id=>!seen.has(id)),
    misroutes:()=>misroutes.map(({id,observed,expected})=>({id,observed:groups.indexOf(observed),expected:groups.indexOf(expected),resolved:seen.has(id)})),
    undo(){
      const id=history.pop();
      seen.delete(id);
      received.delete(expected.get(id));
      return id;
    },
    get last(){return history.at(-1)}
  };
}

function mountArrivalCheck(root,groups,select,valid,en){
  const t=(de,english)=>en?english:de;
  const make=(tag,text='')=>{
    const node=document.createElement(tag);
    node.textContent=text;
    return node;
  };
  const tally=arrivalTally(groups);
  const group=()=>groups[Number(select.value)];
  const area=make('fieldset'),warnings=make('ul'),audit=make('details'),auditList=make('ul');
  warnings.dataset.arrivalWarnings='';
  audit.dataset.arrivalHistory='';
  audit.append(make('summary',t('Fehlleitungen dieser Sitzung','Misroutes in this session')),auditList);
  const label=make('label',t('Kistennummer','Box number'));
  const input=make('input');
  input.inputMode='numeric';
  input.autocomplete='off';
  label.append(input);
  const check=make('button',t('Ankunft prüfen','Check arrival'));
  const undo=make('button');
  check.type=undo.type='button';
  const notice=make('p'),remaining=make('p'),receipt=make('button'),overview=make('p');
  overview.dataset.arrivalOverview='';
  const next=make('button',t('Zur nächsten offenen Liste','Go to next pending list'));
  next.type='button';
  next.onclick=()=>{
    if(!valid())return;
    const target=tally.nextPending(group());
    if(!target)return;
    select.value=String(groups.indexOf(target));
    select.dispatchEvent(new Event('change'));
    notice.textContent=select.selectedOptions[0].text+' · '+remaining.textContent;
    (receipt.disabled?input:receipt).focus();
  };
  receipt.type='button';
  receipt.onclick=()=>{
    if(!valid())return;
    if(tally.receiptConfirmed(group()))tally.revokeReceipt(group());
    else tally.confirmReceipt(group());
    update();
  };
  const exportReport=make('button',t('Persönliches Ankunftsprotokoll herunterladen','Download personal arrival report'));
  exportReport.type='button';
  exportReport.onclick=()=>{
    if(!valid())return;
    const html=arrivalReportHtml(tally.report(group()),en);
    const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=en?'Toolya-Arrival-Report.html':'Toolya-Ankunftsprotokoll.html';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  notice.setAttribute('role','status');
  const update=()=>{
    const ids=tally.missing(group()),all=tally.overview();
    overview.textContent=t('Alle Transportlisten · ','All transport lists · ')+t('Geprüft: ','Checked: ')+all.checked+' / '+all.boxes+' · '+
      t('Listen vollständig: ','Lists complete: ')+all.complete+' / '+all.groups+' · '+t('Empfang bestätigt: ','Receipt confirmed: ')+all.received+' / '+all.groups;
    next.hidden=!tally.nextPending(group());
    receipt.disabled=ids.length>0;
    receipt.textContent=tally.receiptConfirmed(group())?t('Empfang bestätigt · zurücknehmen','Receipt confirmed · undo'):t('Empfang ausdrücklich bestätigen','Explicitly confirm receipt');
    remaining.textContent=ids.length?t('Noch offen · ','Still missing · ')+ids.join(', '):
      t('Alle Kisten dieser Liste geprüft.','All boxes on this list checked.');
    const problems=new Map(tally.misroutes().filter(row=>!row.resolved)
      .map(row=>[row.id,select.options[row.expected].text]));
    warnings.replaceChildren(...Array.from(problems,([box,where])=>
      make('li',t('Prüfen · Kiste ','Check · Box ')+box+' → '+where)));
    warnings.hidden=!problems.size;
    auditList.replaceChildren(...tally.misroutes().map(row=>make('li',t('Kiste ','Box ')+row.id+' · '+select.options[row.observed].text+' → '+select.options[row.expected].text+' · '+(row.resolved?t('korrigiert','corrected'):t('offen','open')))));
    audit.hidden=!tally.misroutes().length;
    undo.hidden=tally.last===undefined;
    undo.textContent=t('Letzte Prüfung zurücknehmen · Kiste ','Undo last check · Box ')+(tally.last??'');
  };
  check.onclick=()=>{
    if(!valid())return;
    const {state,target,id}=tally.check(group(),input.value);
    if(target){
      const option=select.options[groups.indexOf(target)];
      notice.textContent=t('Falsche Fahrt oder falsches Ziel. Vorgesehen für ','Wrong trip or destination. Expected on ')+option.text;
    }else if(state==='unknown')notice.textContent=t('Nummer nicht im Transportplan.','Number not on the transport plan.');
    else if(state==='duplicate')notice.textContent=t('Schon geprüft. Nur einmal gezählt.','Already checked. Counted once.');
    else notice.textContent=t('Geprüft · Kiste ','Checked · Box ')+id;
    update();
    input.focus();
    input.select();
  };
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();check.click()}
  };
  undo.onclick=()=>{
    if(!valid())return;
    const id=tally.undo();
    if(id===undefined)return;
    const index=groups.findIndex(row=>row.boxIds.includes(id));
    select.value=String(index);
    select.dispatchEvent(new Event('change'));
    notice.textContent=t('Wieder offen · Kiste ','Reopened · Box ')+id;
    input.focus();
  };
  select.addEventListener('change',()=>{input.value='';notice.textContent='';update()});
  area.append(make('legend',t('Am Ziel prüfen','Check at destination')),
    make('p',t('Nur zum Abgleichen. Beim Schließen wird die Prüfliste geleert. Dein Umzugsplan bleibt unverändert.',
      'Temporary checklist. Closing it clears your checks and leaves the move plan unchanged.')),
    overview,next,remaining,warnings,label,check,notice,undo,receipt,
    make('small',t('Das Protokoll enthält nur die Nummern dieser Liste und deinen aktuellen Prüfstand.','The report contains only the numbers on this list and your current check status.')),exportReport,audit);
  root.append(area);
  update();
}

const linkedRef=reference=>typeof reference==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(reference);
export function readMissingTransfer(text){
 if(typeof text!=='string'||text.length>22000)return null;
 try{
  const {format,names,reference}=JSON.parse(text);
  if(!['toolya-missing-parts-v1','toolya-missing-parts-v2'].includes(format)||!Array.isArray(names)||!names.length||names.length>30||
     names.some(x=>typeof x!=='string'||!x.trim()||x.length>100)||
     (format==='toolya-missing-parts-v2'&&!linkedRef(reference)))return null;
  return {names:names.map(x=>x.trim()),reference:format==='toolya-missing-parts-v2'?reference:null};
 }catch{return null;}
}
export function readMissingParts(text){return readMissingTransfer(text)?.names??null;}
export function foundPartsReport(transfer,indices){
 if(!linkedRef(transfer?.reference)||!Array.isArray(transfer?.names)||!Array.isArray(indices)||
    indices.length>transfer.names.length||new Set(indices).size!==indices.length||
    indices.some(i=>!Number.isInteger(i)||i<0||i>=transfer.names.length))return null;
 return JSON.stringify({format:'toolya-found-parts-v1',reference:transfer.reference,found:[...indices].sort((a,b)=>a-b)});
}
export function missingPartTally(names){
 const found=new Set();
 return {
  setFound(index,checked){
   if(!Number.isInteger(index)||index<0||index>=names.length)return false;
   if(checked===true)found.add(index);
   else found.delete(index);
   return true;
  },
  get count(){return found.size},
  indices:()=>[...found].sort((a,b)=>a-b)
 };
}

function mountMissingParts(root,valid,en){
 const t=(de,english)=>en?english:de;
 const make=(tag,label='')=>{const el=document.createElement(tag);el.textContent=label;return el;};
 const block=make('details'),input=make('input'),status=make('p'),list=make('ul');
 list.className='ty-pass-part-checks';
 const label=make('label',t('Fehlteile-Datei auswählen','Choose a missing parts file'));
 const remove=make('button',t('Liste entfernen','Remove list')),report=make('button',t('Fundmeldung für die Leihe herunterladen','Download found-parts report for the loan'));
 status.setAttribute('role','status');
 input.type='file';input.accept='.json,application/json';
 remove.type=report.type='button';remove.hidden=report.hidden=true;
 label.append(input);
 let request=0;
 remove.onclick=()=>{
  request++;list.replaceChildren();status.textContent='';remove.hidden=report.hidden=true;report.onclick=null;input.focus();
 };
 input.onchange=async()=>{
  const file=input.files[0];input.value='';
  if(!file)return;
  const token=++request;
  list.replaceChildren();remove.hidden=report.hidden=true;report.onclick=null;
  status.textContent=t('Liste wird geöffnet …','Opening list …');
  let transfer;
  try{if(file.size<=22000)transfer=readMissingTransfer(await file.text());}catch{}
  if(token!==request||!block.isConnected||!valid())return;
  if(!transfer){
   status.textContent=t('Wähle die Fehlteile-Datei aus der Teilrückgabe.','Choose the missing parts file from a partial return.');
   return;
  }
  // Each line is a separate item, even if labels are identical. Never change the loan.
  const names=transfer.names,tally=missingPartTally(names);
  const update=()=>{
   status.textContent=t('Gefunden: ','Found: ')+tally.count+t(' · Noch offen: ',' · Still missing: ')+(names.length-tally.count);
  };
  list.replaceChildren(...names.map((name,index)=>{
   const li=make('li'),label=make('label'),box=make('input'),caption=make('span',name);
   box.type='checkbox';
   box.setAttribute('aria-label',t('Gefunden: ','Found: ')+name+' ('+(index+1)+'/'+names.length+')');
   box.onchange=()=>{
    if(!valid())return;
    tally.setFound(index,box.checked);update();
   };
   label.append(box,caption);li.append(label);
   return li;
  }));
  update();remove.hidden=false;
  report.hidden=!transfer.reference;
  report.onclick=()=>{
   if(token!==request||!valid())return;
   const content=foundPartsReport(transfer,tally.indices());
   if(!content)return;
   const url=URL.createObjectURL(new Blob([content],{type:'application/json;charset=utf-8'}));
   const a=make('a');a.href=url;a.download='Toolya-Found-Parts.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  };
 };
 block.append(make('summary',t('Fehlendes Leihzubehör','Missing loan accessories')),
  make('p',t('Öffne eine Liste aus der Teilrückgabe. Hake jedes gefundene Teil einzeln ab. Eine neue Datei oder das Schließen löscht die Prüfung. Die Leihe und die Helferliste bleiben unverändert.',
   'Open a list from a partial return. Tick each item you find. Opening a new file or closing clears the checks. The loan and helper download remain unchanged.')),
  make('p',t('Bei einer Datei mit Verweis kannst du die Fundmeldung zurückgeben. Sie enthält nur den Verweis und die Nummern der gefundenen Zeilen, keine Leihdaten. Gefunden ist nicht zurückgegeben.',
   'With a linked file you can return a found-parts report. It contains only the reference and the numbers of found rows, no loan data. Found does not mean returned.')),label,status,list,report,remove);
 root.append(block);
}
