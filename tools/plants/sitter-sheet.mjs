const day=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function sitterTasks(rows,ids,from,to,names=new Map(),checks=new Map(),assignments=new Map()){
 if(!day(from)||!day(to)||from>to)return [];
 const seen=new Set();
 return rows.filter(x=>ids.has(x.id)&&day(x.due)&&x.due<=to)
  .sort((a,b)=>a.due.localeCompare(b.due)).filter(row=>{if(seen.has(row.id))return false;seen.add(row.id);return true;})
  .map(({id,name,due})=>({name:names.get(id)?.trim().slice(0,100)||name,due,early:due<from,
    ...(['moist','watered'].includes(checks.get(id))?{checked:checks.get(id)}:{}),
    ...(['A','B'].includes(assignments.get(id))?{helper:assignments.get(id)}:{})}));
}
export function tasksForHelper(tasks,helper){
 return helper==='all'?tasks.slice():['A','B'].includes(helper)?tasks.filter(row=>row.helper===helper):[];
}
export function sitterHtml(tasks,en,helper='all'){
 if(!['all','A','B'].includes(helper))throw Error('invalid-helper');
 const t=(de,english)=>en?english:de;
 const fmt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeZone:'UTC'});
 const title=t('Gießliste für die Vertretung','Watering checklist for a sitter');
 const intro=t('Diese Liste zeigt pro Pflanze nur den nächsten geplanten Termin. Prüfe vor dem Gießen die Erde. Bei früher fälligen Aufgaben zuerst abklären, ob schon gegossen wurde.',
  'This list shows only the next planned date for each plant. Check the soil before watering. For already-due tasks, first check whether the plant has been watered.');
 const selected=tasksForHelper(tasks,helper);
 const done=selected.filter(x=>x.checked==='moist'||x.checked==='watered');
 const pending=selected.filter(x=>!done.includes(x));
 const assignment=row=>helper==='all'?(['A','B'].includes(row.helper)?' · '+t('Hilfe ','Helper ')+row.helper:' · '+t('Nicht zugeteilt','Unassigned')):'';
 const caption=row=>escape(row.name)+' · '+escape(fmt.format(new Date(row.due)))+assignment(row)+
    (row.early?' · '+t('vor Vertretungsbeginn fällig','due before cover starts'):'');
 const reviewed=done.map(row=>'<li>'+caption(row)+' · <strong>'+
   (row.checked==='moist'?t('Geprüft, noch feucht. Vor dem nächsten Gießen erneut prüfen.','Checked, still moist. Check again before watering.'):
   t('Bereits gegossen','Already watered'))+'</strong></li>').join('');
 const pendingRows=pending.map((row,i)=>{
  const group='check-'+(i+1);
  return '<li><fieldset><legend>'+caption(row)+'</legend>'+
   '<label><input type="radio" name="'+group+'" value="pending" checked> '+t('Noch nicht geprüft','Not checked yet')+'</label>'+
   '<label><input type="radio" name="'+group+'" value="moist"> '+t('Geprüft, noch feucht – nicht gegossen','Checked, still moist – not watered')+'</label>'+
   '<label><input type="radio" name="'+group+'" value="watered"> '+t('Gegossen','Watered')+'</label></fieldset></li>';
 }).join('');
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+title+'</title>'+
  '<style>body{font:1rem/1.5 system-ui;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#17233c}li{margin:1rem 0;overflow-wrap:anywhere;break-inside:avoid}fieldset{min-width:0;border:1px solid #8794a3;border-radius:.5rem}legend{max-width:100%;overflow-wrap:anywhere}label{cursor:pointer;display:flex;align-items:center;min-height:44px;gap:.5rem}input{width:1.2rem;height:1.2rem;flex:none}</style>'+
  '<strong>Toolya</strong><h1>'+title+'</h1>'+
  (helper==='all'?'':'<p><strong>'+t('Nur für Hilfe ','For helper ')+helper+'</strong></p>')+
  '<p>'+intro+'</p><p>'+t('Stand in dieser Kopie. Auswahl hier wird nicht gespeichert, an Toolya oder andere Helfer übertragen. Nicht gleichzeitig mit einer Gesamtliste arbeiten; teilt Änderungen direkt miteinander.',
   'This is a snapshot. Choices here are not saved or sent to Toolya or other helpers. Do not work from a combined list at the same time; share changes directly with each other.')+'</p>'+
  '<h2>'+t('Noch zu prüfen','Still to check')+' · '+pending.length+'</h2><ul>'+pendingRows+'</ul>'+
   (done.length?'<h2>'+t('Bei Übergabe schon geprüft','Checked before handover')+'</h2><p>'+
    t('Datum = geplanter Termin. Diese Kopie erhält keine neuen Meldungen.','Dates are scheduled dates. This copy does not receive updates.')+'</p><ul>'+reviewed+'</ul>':'')+'</html>';
}
export function mountSitterSheet(root,rows,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const selection=new Set(),checks=new Map(),names=new Map(),assignments=new Map(),source=JSON.stringify(rows);
 root.append(el('p',t('Wähle die Pflanzen und den Zeitraum. Nur Namen oder eigene Bezeichnungen, nächste Termine, ausgewählte Prüfstände und Hilfe A/B kommen in die Datei. Die Liste funktioniert ohne Toolya-Konto, wird aber nicht automatisch aktualisiert.',
  'Choose plants and dates. Only names or chosen labels, next watering dates, selected check results and helper A/B labels go in the file. The list works without a Toolya account but does not update automatically.')));
 if(!rows.some(row=>day(row.due))){root.append(el('p',t('Noch keine Pflanzen mit geplantem Gießtermin.','No plants have a scheduled watering date yet.')));return;}
 const form=el('form'), options=el('fieldset'), result=el('p'), recipient=el('select'), overview=el('p');
 overview.setAttribute('role','status');
 result.setAttribute('role','status');
 const fields=[t('Beginn der Vertretung','Cover starts'),t('Ende der Vertretung','Cover ends')].map(title=>{
  const label=el('label',title),input=el('input');input.type='date';input.required=true;
  label.append(input);form.append(label);return input;
 });
 const localDay=new Date();
 fields[0].value=[localDay.getFullYear(),localDay.getMonth()+1,localDay.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
 options.append(el('legend',t('Pflanzen für die Liste','Plants for the list')));
 const unique=new Set();
 for(const row of rows.filter(x=>day(x.due)).sort((a,b)=>a.due.localeCompare(b.due))){
  if(unique.has(row.id))continue;unique.add(row.id);
  const item=el('div'), label=el('label'),check=el('input'), aliasLabel=el('label',t('Name auf der Liste (optional)','Name on checklist (optional)')),alias=el('input');
  alias.maxLength=100;aliasLabel.append(alias);aliasLabel.hidden=true;
  alias.oninput=()=>names.set(row.id,alias.value);
  const stateLabel=el('label',t('Stand bei Übergabe','Status at handover')+' · '+row.name),state=el('select');
  state.append(new Option(t('Noch prüfen','Still to check'),''),
   new Option(t('Geprüft, noch feucht','Checked, still moist'),'moist'),
   new Option(t('Bereits gegossen','Already watered'),'watered'));
  stateLabel.append(state);stateLabel.hidden=true;
  state.onchange=()=>checks.set(row.id,state.value);
  const helperLabel=el('label',t('Zuständig für','Assigned to')+' · '+row.name),helper=el('select');
  helper.append(new Option(t('Nicht zugeteilt','Unassigned'),''),new Option(t('Hilfe A','Helper A'),'A'),new Option(t('Hilfe B','Helper B'),'B'));
  helperLabel.append(helper);helperLabel.hidden=true;
  helper.onchange=()=>{assignments.set(row.id,helper.value);refresh();};
  check.type='checkbox';check.onchange=()=>{
   stateLabel.hidden=aliasLabel.hidden=helperLabel.hidden=!check.checked;
   if(check.checked)selection.add(row.id);else{selection.delete(row.id);names.delete(row.id);checks.delete(row.id);assignments.delete(row.id);state.value=alias.value=helper.value='';}
   refresh();
  };
  label.append(check,document.createTextNode(' '+row.name));item.append(label,aliasLabel,stateLabel,helperLabel);options.append(item);
 }
 const recipientLabel=el('label',t('Liste herunterladen für','Download checklist for'));
 recipient.append(new Option(t('Gesamtliste','Combined list'),'all'),new Option(t('Nur Hilfe A','Helper A only'),'A'),new Option(t('Nur Hilfe B','Helper B only'),'B'));
 recipientLabel.append(recipient);
 const getTasks=()=>sitterTasks(rows,selection,fields[0].value,fields[1].value,names,checks,assignments);
 const refresh=()=>{
  const tasks=getTasks();
  overview.textContent=t('Aufgaben im Zeitraum: ','Tasks in period: ')+tasks.length+
   ' · '+t('Hilfe A: ','Helper A: ')+tasksForHelper(tasks,'A').length+
   ' · '+t('Hilfe B: ','Helper B: ')+tasksForHelper(tasks,'B').length+
   ' · '+t('Nicht zugeteilt: ','Unassigned: ')+tasks.filter(row=>!row.helper).length+
   ' · '+t('Noch zu prüfen: ','Still to check: ')+tasks.filter(row=>!row.checked).length;
 };
 form.append(options,recipientLabel,
  el('p',t('Für getrennte Listen jede Pflanze genau einer Hilfe zuordnen. Nicht zugeteilte Aufgaben stehen nur in der Gesamtliste. Kopien gleichen sich nicht ab.',
   'For separate lists, assign each plant to exactly one helper. Unassigned tasks appear only in the combined list. Copies do not sync.')),
  overview,el('button',t('Gießliste herunterladen','Download watering checklist')),result);
 form.oninput=()=>{result.textContent='';refresh();};form.onchange=refresh;root.append(form);refresh();
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==source){
   form.replaceChildren(result);
   result.textContent=t('Der Gießplan hat sich geändert. Öffne die Vertretungsliste erneut.','The watering plan changed. Reopen the checklist.');return;
  }
  const tasks=getTasks(),visible=tasksForHelper(tasks,recipient.value);
  if(!visible.length){result.textContent=t('Keine ausgewählten Gießtermine bis zum Ende des Zeitraums. Prüfe Pflanzen und Datum.','No selected watering dates by the end of this period. Check your plants and dates.');return;}
  if(new Set(visible.map(row=>String(row.name).trim().toLowerCase())).size!==visible.length){
   result.textContent=t('Gib gleichnamigen Pflanzen unterschiedliche Namen auf der Liste, damit keine verwechselt wird.','Give plants with the same name distinct checklist labels so they cannot be confused.');return;
  }
  const url=URL.createObjectURL(new Blob([sitterHtml(tasks,en,recipient.value)],{type:'text/html;charset=utf-8'}));
  const link=el('a');link.href=url;link.download=(en?'Toolya-Watering-Checklist':'Toolya-Giessliste')+(recipient.value==='all'?'':'-'+recipient.value)+'.html';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60_000);
 };
}
