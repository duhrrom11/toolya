import { readMoving } from './moving-state.mjs';

// A read-only view over the active move; no content, contact, box label or credential is exported.
export function helperSheetGroups(snapshot) {
  const {projects,rooms,assignments} = readMoving(snapshot);
  const project = projects.find(p => p.status === 'active');
  if (!project) return [];
  const privateBoxes = new Set(snapshot.boxes.filter(box => box.keepWithMe === true).map(box => box.id));
  const names = new Map(rooms.filter(room => room.projectId === project.id && !room.archived)
    .map(room=>[room.id,room.name]));
  const groups = new Map();
  for (const assignment of assignments) {
    if (assignment.projectId !== project.id || privateBoxes.has(assignment.boxId) ||
        !names.has(assignment.targetRoomId) || typeof assignment.trip !== 'string' || !assignment.trip.trim()) continue;
    const trip = assignment.trip.trim();
    const key = JSON.stringify([trip, assignment.targetRoomId]);
    if (!groups.has(key)) groups.set(key,{trip, room:names.get(assignment.targetRoomId),boxIds:[]});
    groups.get(key).boxIds.push(assignment.boxId);
  }
  return [...groups.values()].map(group=>({...group,boxIds:group.boxIds.sort((a,b)=>a-b)}))
    .sort((a,b)=>a.trip.localeCompare(b.trip)||a.room.localeCompare(b.room));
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
  groups.forEach((g,i)=>select.append(new Option(g.trip+' · '+g.room,String(i))));
  label.append(select);
  const button=document.createElement('button');
  button.type='button';
  button.textContent=t('Helferliste herunterladen','Download helper list');
  const show=()=>{message.textContent=groups[Number(select.value)].boxIds.length+
    t(' Kisten auf der Liste. Nur Kistennummern werden weitergegeben.',' boxes on the list. Only box numbers are shared.');};
  select.onchange=show;
  button.onclick=()=>{
    const live=stillCurrent();
    if(!live||JSON.stringify(helperSheetGroups(live))!==JSON.stringify(groups)){
      root.replaceChildren();
      message.textContent=t('Der Umzugsplan hat sich geändert. Öffne die Helferliste erneut.','The move plan has changed. Reopen the helper list.');
      root.append(message);
      return;
    }
    const url=URL.createObjectURL(new Blob([helperSheetHtml(groups[Number(select.value)].boxIds,en)],{type:'text/html;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;
    a.download=en?'Toolya-Helper-List.html':'Toolya-Helferliste.html';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  root.append(label,button);
  show();
}
