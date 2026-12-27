const types={Impfung:['Impfung','Vaccination'],Behandlung:['Behandlung','Treatment'],
 Medikament:['Medikament','Medication'],Kontrolle:['Kontrolle','Check-up'],Operation:['Operation','Surgery'],
 Entwurmung:['Entwurmung','Deworming'],Gewicht:['Gewicht','Weight'],Tagebuch:['Tagebuch','Journal'],Tierarzt:['Tierarztbesuch','Vet visit']};
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dayNumber(text) {
  if(typeof text!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(text))return NaN;
  const n=Date.parse(text+'T00:00:00Z');
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===text?n/86400000:NaN;
}
export function visitSummary(snapshot,petId,today,days,en=false){
  const to=dayNumber(today);
  if(![30,90].includes(days)||!Number.isFinite(to))throw Error('invalid-period');
  const pet=snapshot.pets.find(row=>row.id===petId);
  if(!pet)return null;
  const rows=snapshot.events.filter(row=>{
    const d=dayNumber(row.date);
    return row.petId===pet.id&&d<=to&&d>to-days&&Number.isSafeInteger(row.id)&&typeof row.title==='string'&&row.title.trim();
  }).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
  return {name:String(pet.name),omitted:Math.max(0,rows.length-50),rows:rows.slice(0,50).map(row=>({
    id:row.id,date:row.date,title:row.title,type:Object.hasOwn(types,row.type)?types[row.type][Number(en)]:(en?'Observation':'Beobachtung'),
  }))};
}
const format=(date,en)=>new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
export function visitSummaryHtml(summary,selected,en=false){
  const t=(de,english)=>en?english:de;
  const rows=summary.rows.filter(row=>selected.has(row.id));
  if(!rows.length)throw Error('no-selected-observations');
  return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
    '<title>'+t('Toolya · Besuchsübersicht','Toolya · Visit summary')+'</title>'+
    '<style>body{margin:1rem auto;padding:0 1rem;max-width:42rem;font:1rem/1.5 system-ui;color:#17233a;overflow-wrap:anywhere}li{margin:0 0 .65rem;break-inside:avoid}h2{font-size:1.2rem}@media print{body{padding:0}}</style>'+
    '<body><strong>Toolya</strong><h1>'+t('Besuchsübersicht','Visit summary')+'</h1><h2>'+escape(summary.name)+'</h2><p>'+
    t('Ausgewählte Einträge aus meinem Tagebuch. Keine Diagnose oder Therapieempfehlung.','Selected entries from my diary. No diagnosis or treatment advice.')+
    '</p><ul>'+rows.map(row=>'<li>'+escape(format(row.date,en))+' · '+escape(row.type)+' · '+escape(row.title)+'</li>').join('')+
    '</ul></body></html>';
}
export function mountVisitSummary(root,snapshot,en,current){
  const t=(de,english)=>en?english:de;
  const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
  const pets=snapshot.pets.filter(p=>Number.isSafeInteger(p.id));
  if(!pets.length){root.append(mk('p',t('Lege zuerst ein Haustier an.','Add a pet first.')));return;}
  const today=new Intl.DateTimeFormat('sv-SE').format(new Date());
  const pet=mk('select'),days=mk('select'),list=mk('div'),save=mk('button',t('Besuchsübersicht herunterladen','Download visit summary'));
  const petLabel=mk('label',t('Haustier','Pet')),period=mk('label',t('Zeitraum','Period'));
  for(const p of pets)pet.append(new Option(p.name,String(p.id)));
  for(const n of [30,90])days.append(new Option(t('Letzte ','Last ')+n+t(' Tage',' days'),String(n)));
  petLabel.append(pet);period.append(days);save.type='button';
  root.append(petLabel,period,mk('p',t('Wähle die Einträge selbst. Der Download ist unverschlüsselt. Prüfe deine ausgewählten Titel vor dem Teilen. Chipnummer und Kostenfelder werden nicht automatisch übernommen.','Choose the entries yourself. The file is unencrypted. Review your chosen titles before sharing. The microchip and cost fields are not included automatically.')),list,save);
  let rows,marked;
  const update=()=>{
    rows=visitSummary(snapshot,Number(pet.value),today,Number(days.value),en);
    marked=new Set();list.replaceChildren();save.disabled=true;
    if(!rows?.rows.length)list.append(mk('p',t('Keine passenden Einträge.','No matching entries.')));
    if(rows?.omitted)list.append(mk('p',t('Es werden die 50 neuesten Einträge angezeigt.','Showing the 50 newest entries.')));
    for(const row of rows?.rows??[]){
      const label=mk('label'),check=mk('input');
      label.style.cssText='display:flex;align-items:flex-start;gap:8px;min-height:44px;overflow-wrap:anywhere';
      check.type='checkbox';
      check.onchange=()=>{if(check.checked)marked.add(row.id);else marked.delete(row.id);save.disabled=!marked.size;};
      label.append(check,mk('span',format(row.date,en)+' · '+row.type+' · '+row.title));list.append(label);
    }
  };
  pet.onchange=days.onchange=update;
  save.onclick=()=>{
    const live=current(),next=live&&visitSummary(live,Number(pet.value),today,Number(days.value),en);
    if(!next||JSON.stringify(next)!==JSON.stringify(rows)){
      root.replaceChildren(mk('p',t('Die Einträge haben sich geändert. Öffne die Übersicht erneut.','The entries have changed. Reopen the summary.')));
      return;
    }
    const url=URL.createObjectURL(new Blob([visitSummaryHtml(rows,marked,en)],{type:'text/html;charset=utf-8'}));
    const a=mk('a');a.href=url;a.download=en?'Toolya-Pet-Visit.html':'Toolya-Tierarztbesuch.html';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  update();
}
