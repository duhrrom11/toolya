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
      if(!target)return {state:'unknown'};
      if(target!==group){
        misroutes.push({id, observed:group, expected:target});
        return {state:'misrouted',target};
      }
      if(seen.has(id))return {state:'duplicate'};
      seen.add(id);
      history.push(id);
      return {state:'checked',id};
    },
    confirmReceipt(group){
      if(!group.boxIds.every(id=>seen.has(id)))return false;
      received.add(group);return true;
    },
    receiptConfirmed:group=>received.has(group),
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
  const area=make('fieldset'),problems=new Map(),warnings=make('ul'),audit=make('details'),auditList=make('ul');
  audit.append(make('summary',t('Fehlleitungen dieser Sitzung','Misroutes in this session')),auditList);
  const label=make('label',t('Kistennummer','Box number'));
  const input=make('input');
  input.inputMode='numeric';
  input.autocomplete='off';
  label.append(input);
  const check=make('button',t('Ankunft prüfen','Check arrival'));
  const undo=make('button');
  check.type=undo.type='button';
  const notice=make('p'),remaining=make('p'),receipt=make('button');
  receipt.type='button';
  receipt.onclick=()=>{
    if(!valid())return;
    if(tally.receiptConfirmed(group()))tally.revokeReceipt(group());
    else tally.confirmReceipt(group());
    update();
  };
  notice.setAttribute('role','status');
  const update=()=>{
    const ids=tally.missing(group());
    receipt.disabled=ids.length>0;
    receipt.textContent=tally.receiptConfirmed(group())?t('Empfang bestätigt · zurücknehmen','Receipt confirmed · undo'):t('Empfang ausdrücklich bestätigen','Explicitly confirm receipt');
    remaining.textContent=ids.length?t('Noch offen · ','Still missing · ')+ids.join(', '):
      t('Alle Kisten dieser Liste geprüft.','All boxes on this list checked.');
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
      problems.set(Number(input.value),option.text);
      notice.textContent=t('Falsche Fahrt oder falsches Ziel. Vorgesehen für ','Wrong trip or destination. Expected on ')+option.text;
    }else if(state==='unknown')notice.textContent=t('Nummer nicht im Transportplan.','Number not on the transport plan.');
    else if(state==='duplicate')notice.textContent=t('Schon geprüft. Nur einmal gezählt.','Already checked. Counted once.');
    else notice.textContent=t('Geprüft · Kiste ','Checked · Box ')+id;
    if(state==='checked'||state==='duplicate')problems.delete(Number(input.value));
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
    remaining,warnings,label,check,notice,undo,receipt,audit);
  root.append(area);
  update();
}

export function readMissingParts(text){
 if(typeof text!=='string'||text.length>22000)return null;
 try{
  const {format,names}=JSON.parse(text);
  if(format!=='toolya-missing-parts-v1'||!Array.isArray(names)||!names.length||names.length>30||
     names.some(x=>typeof x!=='string'||!x.trim()||x.length>100))return null;
  return names.map(x=>x.trim());
 }catch{return null;}
}

function mountMissingParts(root,valid,en){
 const t=(de,english)=>en?english:de;
 const make=(tag,label='')=>{const el=document.createElement(tag);el.textContent=label;return el;};
 const block=make('details'),input=make('input'),status=make('p'),list=make('ul');
 const label=make('label',t('Fehlteile-Datei auswählen','Choose a missing parts file'));
 const remove=make('button',t('Liste entfernen','Remove list'));
 status.setAttribute('role','status');
 input.type='file';input.accept='.json,application/json';
 remove.type='button';remove.hidden=true;
 label.append(input);
 let request=0;
 remove.onclick=()=>{
  request++;list.replaceChildren();status.textContent='';remove.hidden=true;input.focus();
 };
 input.onchange=async()=>{
  const file=input.files[0];input.value='';
  if(!file)return;
  const token=++request;
  let names;
  try{if(file.size<=22000)names=readMissingParts(await file.text());}catch{}
  if(token!==request||!block.isConnected||!valid())return;
  if(!names){
   status.textContent=t('Wähle die Fehlteile-Datei aus der Teilrückgabe.','Choose the missing parts file from a partial return.');
   return;
  }
  // Replace the previous snapshot, even when the same file is selected again.
  list.replaceChildren(...names.map(name=>make('li',name)));
  status.textContent=t('Bei der Rückgabe fehlend · ','Missing at return · ')+names.length;
  remove.hidden=false;
 };
 block.append(make('summary',t('Fehlendes Leihzubehör','Missing loan accessories')),
  make('p',t('Öffne eine Liste aus der Teilrückgabe. Sie ersetzt die letzte Ansicht und bleibt nur hier sichtbar. Sie kommt nicht auf die Helferliste.',
   'Open a list from a partial return. It replaces the previous view and stays on this screen only. The helper download excludes it.')),label,status,list,remove);
 root.append(block);
}
