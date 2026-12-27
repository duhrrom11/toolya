const dayMs=86_400_000;
const vocabulary={
 water:['Wasser prüfen','Check water'],food:['Gewohntes Futter geben','Serve the usual food'],
 outside:['Spaziergang oder Bewegung','Walk or exercise'],clean:['Toilette oder Gehege säubern','Clean the litter tray or enclosure'],
};
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function stamp(day){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return NaN;
 const value=Date.parse(day+'T00:00:00Z');
 return Number.isFinite(value)&&new Date(value).toISOString().slice(0,10)===day?value:NaN;
}
export function careDiary(snapshot,id,today){
 const pet=snapshot.pets.find(row=>row.id===id);
 if(!pet)return null;
 const latest=stamp(today);
 const notes=snapshot.events.filter(row=>{
  const date=stamp(row.date);
  return row.petId===id&&row.type==='Tagebuch'&&date<=latest&&date>latest-30*dayMs&&
   Number.isSafeInteger(row.id)&&typeof row.title==='string'&&row.title.trim();
 }).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).slice(0,12)
   .map(({id,date,title})=>({id,date,title}));
 return {name:String(pet.name),notes};
}
export function carePlan(profile,from,to,choices,selected,shareNote){
 const first=stamp(from),last=stamp(to);
 const days=1+(last-first)/dayMs;
 if(!profile||!Number.isInteger(days)||days<1||days>14)return null;
 const tasks=Object.keys(vocabulary).filter(key=>choices.has(key));
 if(!tasks.length)return null;
 const note=profile.notes.some(row=>row.id===selected)?shareNote.trim():''; // No copied diary text.
 if(note.length>240)return null;
 return {name:profile.name,dates:Array.from({length:days},(_,n)=>new Date(first+n*dayMs).toISOString().slice(0,10)),tasks,note};
}
// A first-day completion is tied to one date and one pet, never to the daily series.
export function careShifts(plan,assignments){
 return plan.dates.map((date,i)=>({
  date,items:plan.tasks.map(key=>{
   const row=assignments.get(key);
   return {key,done:i===0&&row?.done===true,owner:['A','B','open'].includes(row?.owner)?row.owner:''};
  })
 }));
}
function carePlanBody(plan,en,assignments,combined=false){
 const t=(de,english)=>en?english:de;
 const label=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeZone:'UTC'});
 return '<h2>'+escape(plan.name)+'</h2>'+
  (plan.note?'<p><strong>'+t('Hinweis zur Routine: ','Routine note: ')+'</strong>'+escape(plan.note)+'</p>':'')+
  careShifts(plan,assignments).map(({date,items})=>'<section><h3>'+escape(label.format(new Date(date)))+'</h3>'+items.map(({key,owner,done})=>{
   const words=vocabulary[key][Number(en)];
   if(done)return '<p>✓ '+words+' · '+t('bereits erledigt','already done')+'</p>';
   if(owner==='open'||combined&&!owner)return '<p><strong>'+words+' · '+t('Zuständigkeit klären','Confirm who will do this')+'</strong></p>';
   const suffix=owner?' · '+t('Person ','Sitter ')+owner:'';
   return '<label><input type="checkbox"><span>'+words+suffix+'</span></label>';
  }).join('')+'</section>').join('');
}
export function careBundleTotals(rows){
 let done=0,open=0,total=0;
 for(const {plan,assignments} of rows)for(const shift of careShifts(plan,assignments))for(const item of shift.items){
  total++;
  if(item.done)done++;
  else if(!item.owner||item.owner==='open')open++;
 }
 return {pets:rows.length,total,done,open};
}
function careDocument(body,en,title){
 const t=(de,english)=>en?english:de;
 const how=t('Hier steht nur die vereinbarte Alltagsroutine. Medikamente, Mengen und besondere Bedürfnisse bitte getrennt besprechen. Häkchen werden beim Schließen nicht gespeichert.',
  'This is only the agreed daily routine. Confirm medications, quantities and special needs separately. Checkmarks are not saved when you close the file.');
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;"><title>'+title+'</title>'+
  '<style>body{font:1rem/1.5 system-ui;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#17233c;overflow-wrap:anywhere}section{break-inside:avoid;border-top:1px solid #72849d}h3{margin:.65rem 0}label{min-height:44px;display:flex;align-items:center;gap:.55rem}input{width:1.15rem;height:1.15rem}@page{margin:12mm}@media print{body{margin:0;padding:0}label{min-height:1.45rem}}</style>'+
  '<strong>Toolya</strong><h1>'+title+'</h1><p>'+how+'</p>'+body+'</html>';
}
export function careHtml(plan,en,assignments=new Map()){
 return careDocument(carePlanBody(plan,en,assignments),en,en?'Pet care checklist':'Betreuungsliste');
}
// Only explicitly added pet plans enter this local, offline document; no account or pet IDs.
function careBundleSummary(counts,en){
 return (en?'Pets: ':'Tiere: ')+counts.pets+' · '+counts.done+'/'+counts.total+
  (en?' done · Open assignments: ':' erledigt · Offene Zuständigkeiten: ')+counts.open;
}
export function careBundleHtml(rows,en){
 if(!Array.isArray(rows)||!rows.length)throw Error('empty-care-bundle');
 const t=(de,english)=>en?english:de;
 const counts=careBundleTotals(rows);
 const intro='<p>'+t('Stand beim Erstellen · ','At creation · ')+careBundleSummary(counts,en)+'</p>';
 const hint='<p>'+t('Verwendet dieselbe Liste vor Ort. Öffnet nicht gleichzeitig getrennte Kopien; sie gleichen sich nicht ab.',
  'Use the same checklist in person. Separate open copies do not sync.')+'</p>';
 return careDocument(intro+hint+rows.map(({plan,assignments})=>carePlanBody(plan,en,assignments,true)).join(''),en,
  t('Gemeinsame Betreuungsliste','Shared pet care checklist'));
}
export function mountCareHandover(root,snapshot,en,current){
 const t=(de,english)=>en?english:de;
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 const pets=snapshot.pets.filter(row=>Number.isSafeInteger(row.id)&&typeof row.name==='string');
 root.append(el('p',t('Erstelle eine Offline-Checkliste für die Urlaubsvertretung. Sie übernimmt nur den Tiernamen. Tagebuch, Fotos, Kontakte, Kosten und Medikamente bleiben in Toolya.',
   'Make an offline checklist for a sitter. Only the pet name is copied. Diary entries, photos, contacts, costs and medications stay in Toolya.')));
 if(!pets.length){root.append(el('p',t('Lege zuerst ein Haustier an.','Add a pet first.')));return;}
 const form=el('form'),pet=el('select'),start=el('input'),end=el('input'),tasks=el('fieldset'),notes=el('div'),selectNote=el('select'),copy=el('input'),status=el('p');
 const field=(title,value,host=form)=>{const label=el('label',title);label.append(value);host.append(label);return label;};
 const today=new Intl.DateTimeFormat('sv-SE').format(new Date());
 for(const p of pets)pet.append(new Option(p.name,String(p.id)));
 field(t('Haustier','Pet'),pet);
 start.type='date';start.required=true;start.value=today;start.min=today;
 end.type='date';end.required=true;end.value=today;end.min=today;
 field(t('Erster Tag','First day'),start);field(t('Letzter Tag','Last day'),end);
 tasks.append(el('legend',t('Tägliche Aufgaben','Daily tasks')));
 const choices=new Set();
 for(const [key,words] of Object.entries(vocabulary)){
  const row=el('div'),check=el('input');check.type='checkbox';
  field(words[Number(en)],check,row);tasks.append(row);
  check.onchange=()=>{if(check.checked)choices.add(key);else choices.delete(key);};
 }
 form.append(tasks,notes);
 const sourceLabel=field(t('Notiz als Gedächtnisstütze (bleibt privat)','Diary note as a reminder (stays private)'),selectNote,notes);
 const manual=field(t('Eigener kurzer Hinweis für die Vertretung','Your short note for the sitter'),copy,notes);
 manual.hidden=true;copy.maxLength=240;
 const caution=el('p',t('Nur diesen neu geschriebenen Hinweis ergänzt die Datei. Lass Medikamente, Mengen, Kontaktdaten und private Details weg.',
  'Only this newly written note is added. Leave out medicines, quantities, contact details and private information.'));
 caution.hidden=true;
 notes.append(caution);
 const shifts=el('details'),controls=new Map();
 shifts.append(el('summary',t('Aufgaben zuordnen und ersten Tag prüfen','Assign tasks and check the first day')),
  el('p',t('Wähle oben die Aufgaben aus. A und B stehen für eure beiden Helfer. Alle nutzen dieselbe Liste. Getrennte Kopien gleichen sich nicht ab.',
   'Select tasks above. A and B stand for the two sitters. Use one shared checklist. Separate copies do not sync.')));
 for(const [key,words] of Object.entries(vocabulary)){
  const group=el('fieldset'),owner=el('select'),done=el('input');
  group.hidden=true;
  group.append(el('legend',words[Number(en)]));
  owner.append(new Option(t('Keine Einteilung','No assignment'),''),new Option(t('Person A','Sitter A'),'A'),
   new Option(t('Person B','Sitter B'),'B'),new Option(t('Noch zu klären','Unassigned'),'open'));
  done.type='checkbox';
  field(t('Zuständig','Responsible'),owner,group);
  field(t('Am ersten Tag bereits erledigt','Already done on the first day'),done,group);
  controls.set(key,{group,owner,done});
  shifts.append(group);
 }
 const refresh=()=>{
  for(const [key,{group,owner,done}] of controls){
   group.hidden=!choices.has(key);
   if(group.hidden){owner.value='';done.checked=false;}
  }
 };
 tasks.addEventListener('change',refresh);
 form.append(shifts);
 const bundle=el('details'),bundleRows=el('div'),bundleStatus=el('p'),savedPlans=new Map();
 bundle.append(el('summary',t('Gemeinsame Liste für mehrere Tiere','Shared checklist for several pets')),
  el('p',t('Übernimm jedes Tier mit seinen eigenen Aufgaben. Die Liste ist nur hier im geöffneten Fenster verfügbar. Getrennte Kopien gleichen sich nicht ab.',
   'Add each pet with its own tasks. The checklist is available only in this open panel. Separate copies do not sync.')));
 const remember=el('button',t('Tier in gemeinsame Liste übernehmen','Add pet to shared checklist'));
 const downloadBundle=el('button',t('Gemeinsame Liste herunterladen','Download shared checklist'));
 remember.type=downloadBundle.type='button';
 bundle.append(remember,bundleStatus,bundleRows,downloadBundle);
 form.append(bundle);
 const download=el('button',t('Betreuungsliste herunterladen','Download care checklist'));
 status.setAttribute('role','status');
 form.append(download,status);root.append(form);
 let picked;
 function read(){
  picked=careDiary(snapshot,Number(pet.value),today);
  copy.value='';manual.hidden=true;caution.hidden=true;
  selectNote.replaceChildren(new Option(t('Keine Notiz','No note'),''));
  for(const row of picked?.notes??[])selectNote.append(new Option(row.date+' · '+row.title,String(row.id)));
  sourceLabel.hidden=selectNote.options.length===1;
 }
 read();
 pet.onchange=()=>{
  choices.clear();
  tasks.querySelectorAll('input').forEach(check=>{check.checked=false;});
  refresh();read();
 };
 selectNote.onchange=()=>{copy.value='';manual.hidden=caution.hidden=selectNote.value==='';};
 function limitDates(){
  const first=stamp(start.value);
  end.min=start.value||today;
  end.max=Number.isFinite(first)?new Date(first+13*dayMs).toISOString().slice(0,10):'';
  if(end.value&&(end.value<end.min||end.max&&end.value>end.max))end.value=end.min;
 }
 limitDates();start.onchange=()=>{
  for(const {done} of controls.values())done.checked=false;
  limitDates();
 };
 form.oninput=()=>{status.textContent='';};
 const saveFile=(html,name)=>{
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  const link=el('a');link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60_000);
 };
 function invalidate(){
  savedPlans.clear();
  form.replaceChildren(status);
  status.textContent=t('Die Tierdaten haben sich geändert. Öffne die Betreuungsliste erneut.','The pet records changed. Reopen the care checklist.');
 }
 function currentPlan(){
  const live=current(),fresh=live&&careDiary(live,Number(pet.value),today);
  if(!fresh||JSON.stringify(fresh)!==JSON.stringify(picked)){invalidate();return null;}
  const plan=carePlan(fresh,start.value,end.value,choices,selectNote.value===''?null:Number(selectNote.value),copy.value);
  if(!plan){status.textContent=t('Wähle mindestens eine Aufgabe und einen Zeitraum von höchstens 14 Tagen.','Choose at least one task and a period of up to 14 days.');return null;}
  const assignments=new Map([...controls].map(([key,{owner,done}])=>[key,{owner:owner.value,done:done.checked}]));
  return {plan,assignments,signature:JSON.stringify(fresh)};
 }
 function renderBundle(){
  const counts=careBundleTotals([...savedPlans.values()]);
  bundleStatus.textContent=careBundleSummary(counts,en);
  bundleRows.replaceChildren(...Array.from(savedPlans,([id,row])=>{
   const line=el('div'),remove=el('button',t('Entfernen · ','Remove · ')+row.plan.name);
   remove.type='button';
   remove.onclick=()=>{savedPlans.delete(id);renderBundle();};
   line.append(el('p',row.plan.name+' · '+row.plan.dates.length+t(' Tage',' days')),remove);
   return line;
  }));
  downloadBundle.disabled=!counts.pets;
 }
 remember.onclick=()=>{
  const row=currentPlan();
  if(!row)return;
  // Re-adding the same pet replaces that pet's plan, not other pets' plans.
  savedPlans.set(Number(pet.value),row);renderBundle();
  status.textContent=t('Tier in die gemeinsame Liste übernommen.','Pet added to the shared checklist.');
 };
 downloadBundle.onclick=()=>{
  const live=current();
  if(!live||[...savedPlans].some(([id,row])=>JSON.stringify(careDiary(live,id,today))!==row.signature)){invalidate();return;}
  if(savedPlans.size)saveFile(careBundleHtml([...savedPlans.values()],en),en?'Toolya-Pet-Care-Shared.html':'Toolya-Tierbetreuung-Gemeinsam.html');
 };
 renderBundle();
 form.onsubmit=event=>{
  event.preventDefault();
  const row=currentPlan();
  if(row)saveFile(careHtml(row.plan,en,row.assignments),en?'Toolya-Pet-Care.html':'Toolya-Tierbetreuung.html');
 };
}
