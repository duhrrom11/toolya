const day=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function sitterTasks(rows,ids,from,to,names=new Map(),checks=new Map()){
 if(!day(from)||!day(to)||from>to)return [];
 return rows.filter(x=>ids.has(x.id)&&day(x.due)&&x.due<=to)
  .sort((a,b)=>a.due.localeCompare(b.due)).map(({id,name,due})=>({name:names.get(id)?.trim().slice(0,100)||name,due,early:due<from,
    ...(['moist','watered'].includes(checks.get(id))?{checked:checks.get(id)}:{})}));
}
export function sitterHtml(tasks,en){
 const t=(de,english)=>en?english:de;
 const fmt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeZone:'UTC'});
 const title=t('Gießliste für die Vertretung','Watering checklist for a sitter');
 const intro=t('Diese Liste zeigt pro Pflanze nur den nächsten geplanten Termin. Prüfe vor dem Gießen die Erde. Bei früher fälligen Aufgaben zuerst abklären, ob schon gegossen wurde.',
  'This list shows only the next planned date for each plant. Check the soil before watering. For already-due tasks, first check whether the plant has been watered.');
 const done=tasks.filter(x=>x.checked==='moist'||x.checked==='watered');
 const pending=tasks.filter(x=>!done.includes(x));
 const reviewed=done.map(row=>'<li>'+escape(row.name)+' · '+escape(fmt.format(new Date(row.due)))+' · <strong>'+
   (row.checked==='moist'?t('Geprüft, noch feucht. Vor dem nächsten Gießen erneut prüfen.','Checked, still moist. Check again before watering.'):
   t('Bereits gegossen','Already watered'))+'</strong></li>').join('');
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+title+'</title>'+
  '<style>body{font:1rem/1.5 system-ui;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#17233c}li{margin:1rem 0;overflow-wrap:anywhere;break-inside:avoid}label{cursor:pointer;display:flex;align-items:center;min-height:44px;gap:.5rem}input{width:1.2rem;height:1.2rem;vertical-align:middle}</style>'+
  '<strong>Toolya</strong><h1>'+title+'</h1><p>'+intro+'</p><h2>'+t('Noch zu prüfen','Still to check')+' · '+pending.length+'</h2><ul>'+
  pending.map(row=>'<li><label><input type="checkbox"> '+escape(row.name)+' · '+escape(fmt.format(new Date(row.due)))+
    (row.early?' · '+t('vor Vertretungsbeginn fällig','due before cover starts'):'')+'</label></li>').join('')+'</ul>'+
   (done.length?'<h2>'+t('Bei Übergabe schon geprüft','Checked before handover')+'</h2><p>'+
    t('Datum = geplanter Termin. Diese Kopie erhält keine neuen Meldungen.','Dates are scheduled dates. This copy does not receive updates.')+'</p><ul>'+reviewed+'</ul>':'')+'</html>';
}
export function mountSitterSheet(root,rows,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const selection=new Set(),checks=new Map(),names=new Map(), source=JSON.stringify(rows);
 root.append(el('p',t('Wähle die Pflanzen und den Zeitraum. Nur Namen oder eigene Bezeichnungen, nächste Termine und ausgewählte Prüfstände kommen in die Datei. Die Liste funktioniert ohne Toolya-Konto, wird aber nicht automatisch aktualisiert.',
  'Choose plants and dates. Only names or chosen labels, next watering dates and selected check results go in the file. The list works without a Toolya account but does not update automatically.')));
 if(!rows.some(row=>day(row.due))){root.append(el('p',t('Noch keine Pflanzen mit geplantem Gießtermin.','No plants have a scheduled watering date yet.')));return;}
 const form=el('form'), options=el('fieldset'), result=el('p');
 result.setAttribute('role','status');
 const fields=[t('Beginn der Vertretung','Cover starts'),t('Ende der Vertretung','Cover ends')].map(title=>{
  const label=el('label',title),input=el('input');input.type='date';input.required=true;
  label.append(input);form.append(label);return input;
 });
 const localDay=new Date();
 fields[0].value=[localDay.getFullYear(),localDay.getMonth()+1,localDay.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
 options.append(el('legend',t('Pflanzen für die Liste','Plants for the list')));
 for(const row of rows.filter(x=>day(x.due))){
  const item=el('div'), label=el('label'),check=el('input'), aliasLabel=el('label',t('Name auf der Liste (optional)','Name on checklist (optional)')),alias=el('input');
  alias.maxLength=100;aliasLabel.append(alias);aliasLabel.hidden=true;
  alias.oninput=()=>names.set(row.id,alias.value);
  const stateLabel=el('label',t('Stand bei Übergabe','Status at handover')+' · '+row.name),state=el('select');
  state.append(new Option(t('Noch prüfen','Still to check'),''),
   new Option(t('Geprüft, noch feucht','Checked, still moist'),'moist'),
   new Option(t('Bereits gegossen','Already watered'),'watered'));
  stateLabel.append(state);stateLabel.hidden=true;
  state.onchange=()=>checks.set(row.id,state.value);
  check.type='checkbox';check.onchange=()=>{
   stateLabel.hidden=aliasLabel.hidden=!check.checked;
   if(check.checked)selection.add(row.id);else{selection.delete(row.id);names.delete(row.id);checks.delete(row.id);state.value=alias.value='';}
  };
  label.append(check,document.createTextNode(' '+row.name));item.append(label,aliasLabel,stateLabel);options.append(item);
 }
 form.append(options,el('button',t('Gießliste herunterladen','Download watering checklist')),result);
 form.oninput=()=>{result.textContent='';};root.append(form);
 form.onsubmit=event=>{
  event.preventDefault();
  if(JSON.stringify(current())!==source){
   form.replaceChildren(result);
   result.textContent=t('Der Gießplan hat sich geändert. Öffne die Vertretungsliste erneut.','The watering plan changed. Reopen the checklist.');return;
  }
  const tasks=sitterTasks(rows,selection,fields[0].value,fields[1].value,names,checks);
  if(!tasks.length){result.textContent=t('Keine ausgewählten Gießtermine bis zum Ende des Zeitraums. Prüfe Pflanzen und Datum.','No selected watering dates by the end of this period. Check your plants and dates.');return;}
  const url=URL.createObjectURL(new Blob([sitterHtml(tasks,en)],{type:'text/html;charset=utf-8'}));
  const link=el('a');link.href=url;link.download=en?'Toolya-Watering-Checklist.html':'Toolya-Giessliste.html';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60_000);
 };
}
