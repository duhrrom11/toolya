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
// Counts are entered explicitly for the next month; never infer or modify task recurrence.
export function monthlyTimeChanges(first,second,firstCount,secondCount){
 if(firstCount===''&&secondCount==='')return [];
 if(![firstCount,secondCount].every(s=>/^(?:0|[1-9]\d?)$/.test(s)))return null;
 if(![first,second].every(s=>/^[1-9]\d{0,3}$/.test(s)))return null;
 const delta=Number(second)*Number(secondCount)-Number(first)*Number(firstCount);
 return [delta,delta===0?0:-delta];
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
  const nextMonth=new Date();
  nextMonth.setDate(1);nextMonth.setMonth(nextMonth.getMonth()+1);
  const monthLabel=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{month:'long',year:'numeric'}).format(nextMonth);
  times.append(el('p',t('Optional: Wie oft fallen die Aufgaben im nächsten Monat an?','Optional: How many times will the tasks occur next month?')+' · '+monthLabel));
  const counts=selects.map((_,i)=>{
    const label=el('label',t('Anzahl im nächsten Monat · Aufgabe ','Occurrences next month · task ')+(i+1));
    const input=el('input');input.inputMode='numeric';input.maxLength=2;
    label.append(input);times.append(label);return input;
  });
  times.append(el('p',t('0 bedeutet: fällt nicht an. Beide Felder leer lassen, wenn ihr nur einen Tausch vergleichen wollt.',
    '0 means the task will not occur. Leave both blank to compare only one swap.')));
  root.append(times);
  const button=el('button',t('Tausch ansehen','Preview swap'));button.type='button';
  root.append(button,status,result);
  const clear=()=>{status.textContent='';result.replaceChildren();};
  selects.forEach((select,i)=>select.onchange=()=>{minutes[i].value='';counts[i].value='';clear();});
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
    const monthly=monthlyTimeChanges(...minutes.map(input=>input.value.trim()),...counts.map(input=>input.value.trim()));
    if(!monthly){status.textContent=t('Für den Monatsvergleich: beide Zeiten und beide Anzahlen von 0 bis 99 eingeben.','For the monthly comparison, enter both durations and both counts from 0 to 99.');return;}
    status.textContent=t('So sähe der Tausch aus. Nichts wurde geändert.','Here is the proposed swap. Nothing has changed.');
    const list=el('ul');
    for(const row of proposed)list.append(el('li',row.task+': '+row.before+' → '+row.after));
    result.append(list);
    if(changes.length){
      const format=new Intl.NumberFormat(en?'en-GB':'de-DE',{signDisplay:'exceptZero'});
      result.append(el('p',t('Änderung pro Tausch','Change per swap')));
      changes.forEach((delta,i)=>result.append(el('p',proposed[i].before+' · '+format.format(delta)+' min')));
      if(monthly.length){
        const section=el('section');section.dataset.monthPreview='';
        section.append(el('h3',t('Geschätzte Änderung im nächsten Monat','Estimated change next month')+' · '+monthLabel));
        monthly.forEach((delta,i)=>section.append(el('p',proposed[i].before+' · '+format.format(delta)+' min')));
        result.append(section);
      }
    }
  };
}
