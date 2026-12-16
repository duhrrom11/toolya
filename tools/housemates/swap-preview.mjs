export function openHouseholdTasks(source){
  // Only open tasks assigned to someone; never carry contact details or booking data.
  return source.filter(row=>row&&!row.done&&Number.isSafeInteger(row.id)&&
    typeof row.task==='string'&&row.task.trim()&&typeof row.assignee==='string'&&row.assignee.trim())
    .map(({id,task,assignee})=>({id,task,assignee}));
}
export function swapPreview(tasks,first,second){
  if(first===second)return null;
  const a=tasks.find(row=>row.id===first),b=tasks.find(row=>row.id===second);
  if(!a||!b||a.assignee===b.assignee)return null;
  return [{task:a.task,before:a.assignee,after:b.assignee},{task:b.task,before:b.assignee,after:a.assignee}];
}
export function timeChanges(first,second){
  if(first===''&&second==='')return [];
  if(![first,second].every(s=>/^[1-9]\d{0,3}$/.test(s)))return null;
  const change=Number(second)-Number(first);
  return [change,change===0?0:-change];
}
export function mountSwapPreview(root,snapshot,en,current){
  const t=(de,english)=>en?english:de;
  const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
  const groupId=snapshot.groupId,tasks=openHouseholdTasks(snapshot.tasks),result=el('div'),status=el('p');
  status.setAttribute('role','status');
  root.append(el('p',t('Spiele einen Tausch durch. Die Vorschau speichert nichts und benachrichtigt niemanden.',
    'Try a swap. The preview does not save anything or notify anyone.')));
  if(new Set(tasks.map(x=>x.assignee)).size<2){
    status.textContent=t('Es fehlen offene Aufgaben von zwei verschiedenen Personen.','You need open tasks assigned to two different people.');
    root.append(status);return;
  }
  const selects=[1,2].map(n=>{
    const label=el('label',t('Aufgabe ','Task ')+n);
    const select=el('select');
    select.append(new Option(t('Bitte auswählen','Please choose'),''));
    tasks.forEach(task=>select.append(new Option(task.task+' · '+task.assignee,String(task.id))));
    label.append(select);root.append(label);return select;
  });
  const times=el('details');
  times.append(el('summary',t('Zeitaufwand vergleichen','Compare time commitments')));
  const minutes=selects.map((_,i)=>{
    const label=el('label',t('Minuten für Aufgabe ','Minutes for task ')+(i+1));
    const input=el('input');input.inputMode='numeric';input.maxLength=4;
    label.append(input);times.append(label);return input;
  });
  root.append(times);
  const button=el('button',t('Tausch ansehen','Preview swap'));button.type='button';
  root.append(button,status,result);
  const clear=()=>{status.textContent='';result.replaceChildren();};
  selects.forEach((select,i)=>select.onchange=()=>{minutes[i].value='';clear();});
  times.oninput=clear;
  button.onclick=()=>{
    clear();
    const live=current();
    if(!live||live.groupId!==groupId||
      JSON.stringify(openHouseholdTasks(live.tasks))!==JSON.stringify(tasks)){
      status.textContent=t('Die WG oder ihre Aufgaben haben sich geändert. Öffne den Tausch erneut.','The household or its tasks changed. Reopen the swap preview.');return;
    }
    const proposed=selects.every(select=>select.value!=='')&&swapPreview(tasks,...selects.map(select=>Number(select.value)));
    if(!proposed){status.textContent=t('Wähle zwei verschiedene Aufgaben von unterschiedlichen Personen.','Choose two different tasks assigned to different people.');return;}
    const changes=timeChanges(...minutes.map(input=>input.value.trim()));
    if(!changes){status.textContent=t('Trage für beide Aufgaben ganze Minuten ab 1 ein oder lass beide Felder leer.','Enter whole minutes starting at 1 for both tasks or leave both blank.');return;}
    status.textContent=t('So sähe der Tausch aus. Nichts wurde geändert.','Here is the proposed swap. Nothing has changed.');
    const list=el('ul');
    for(const row of proposed)list.append(el('li',row.task+': '+row.before+' → '+row.after));
    result.append(list);
    if(changes.length){
      const format=new Intl.NumberFormat(en?'en-GB':'de-DE',{signDisplay:'exceptZero'});
      result.append(el('p',t('Änderung pro Tausch','Change per swap')));
      changes.forEach((delta,i)=>result.append(el('p',proposed[i].before+' · '+format.format(delta)+' min')));
    }
  };
}
