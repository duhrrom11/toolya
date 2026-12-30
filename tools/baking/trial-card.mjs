import { fromCanonical, readSystem, toCanonical } from '../../shared/toolya/measurement-units.mjs';

// A controlled replay of an observed bake, not a prediction or a safety check.
const names=['pan','minutes','temperature'];
const criteria={texture:['Krume oder Konsistenz','Crumb or texture'],
 color:['Bräunung','Browning'],shape:['Form oder Höhe','Shape or height']};
const t=(en,de,english)=>en?english:de;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function convertTrialTemperature(value,from,to){
 if(!['°C','°F'].includes(from)||!['°C','°F'].includes(to)||String(value).trim()==='')return null;
 const n=Number(value);
 if(!Number.isFinite(n))return null;
 if(from===to)return n;
 const converted=from==='°F'?toCanonical(n,'°C','°F'):fromCanonical(n,'°C','°F');
 return converted===null?null:Math.round(converted*10)/10;
}
function read(record,unit){
 const pan=String(record.pan??'').trim();
 const minutes=Number(record.minutes),temperature=Number(record.temperature);
 const metric=convertTrialTemperature(record.temperature,unit,'°C');
 if(!pan||pan.length>60||!Number.isInteger(minutes)||minutes<1||minutes>300||
  metric===null||metric<50||metric>300)throw Error('invalid-trial');
 return {pan,minutes,temperature};
}
export function trialPlan(first,second,preferred,chosen,unit='°C',criterion=''){
 const baseline=read(first,unit),other=read(second,unit);
 // Case differences in a pan label alone aren't a changed setup.
 const changed=names.filter(key=>key==='pan'?baseline.pan.toLowerCase()!==other.pan.toLowerCase():baseline[key]!==other[key]);
 if(!['first','second','none'].includes(preferred))throw Error('invalid-preference');
 const variable=changed.length===1?changed[0]:changed.includes(chosen)?chosen:null;
 // Compare exactly one observed setting against the first run; other values are never combined implicitly.
 const next={...baseline};
 if(variable&&(preferred==='second'||changed.length>1))next[variable]=other[variable];
 return {changed,variable,next,baseline,unit,criterion:Object.hasOwn(criteria,criterion)?criterion:'',mode:changed.length>1?(variable?'isolate':'choose'):
  changed.length===1&&preferred!=='none'?'repeat-preferred':'repeat-baseline'};
}
const geometryKeys=['shape','width','length','height','layers'];
const measure=value=>{
 const raw=String(value??'').trim();
 if(!/^\d{1,4}(?:[.,]\d{1,4})?$/.test(raw))throw Error('invalid-dimension');
 const n=Number(raw.replace(',','.'));
 if(!Number.isFinite(n)||n<=0)throw Error('invalid-dimension');
 return n;
};
function geometryRow(row){
 if(!['round','rectangle'].includes(row.shape)||! /^(?:[1-9]|1[0-2])$/.test(String(row.layers)))throw Error('invalid-pan');
 const width=measure(row.width),length=row.shape==='rectangle'?measure(row.length):null,height=measure(row.height),layers=Number(row.layers);
 const area=row.shape==='round'?Math.PI*(width/2)**2:width*length;
 return {shape:row.shape,width,length,height,layers,volume:area*height*layers};
}
// This compares only geometric fill volumes for equal-size layers, not weights, baking times or doneness.
export function panGeometry(first,second,unit='cm'){
 if(!['cm','in'].includes(unit))throw Error('invalid-unit');
 const baseline=geometryRow(first),target=geometryRow(second);
 return {baseline,target,unit,ratio:target.volume/baseline.volume};
}
const ratioText=(ratio,en)=>new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumSignificantDigits:5}).format(ratio);
const geometryCopy=(geometry,en)=>t(en,'Geometrischer Mengenfaktor: × ','Geometric quantity factor: × ')+ratioText(geometry.ratio,en);
function geometryHtml(geometry,en){
 if(!geometry)return '';
 const dimension=v=>new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:4}).format(v);
 const size=r=>[r.shape==='round'?t(en,'Rund','Round'):t(en,'Rechteckig','Rectangular'),
  (r.shape==='round'?'Ø ':'')+dimension(r.width)+(r.length?' × '+dimension(r.length):'')+' '+geometry.unit,
  t(en,'Teighöhe: ','Fill height: ')+dimension(r.height)+' '+geometry.unit,
  t(en,'Gleich große Böden: ','Equal-size layers: ')+r.layers].join(' · ');
 return '<h3>'+t(en,'Form und Teighöhe vergleichen','Compare pan and fill height')+'</h3><p>'+
  esc(t(en,'Form 1: ','Pan 1: ')+size(geometry.baseline))+'</p><p>'+esc(t(en,'Form 2: ','Pan 2: ')+size(geometry.target))+
  '</p><p><strong>'+esc(geometryCopy(geometry,en))+'</strong></p><p>'+
  t(en,'Nur ein geometrisches Verhältnis. Keine automatische Umrechnung in Gramm oder Backzeit.',
    'Geometric ratio only. No automatic conversion to grams or baking time.')+'</p>';
}
function label(key,en,unit='°C'){
 return ({pan:t(en,'Backform','Pan'),minutes:t(en,'Backzeit (Min.)','Bake time (min)'),temperature:t(en,'Ofeneinstellung','Oven setting')+' ('+unit+')'})[key];
}
const display=(value,en)=>typeof value==='number'?new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:2}).format(value):value;
export function planCopy(result,en){
 if(result.mode==='choose')return t(en,'Mehrere Werte waren anders. Wähle genau einen für den Vergleich.','Several settings changed. Choose just one to compare.');
 if(result.mode==='isolate')return t(en,'Übernimm nur diese Einstellung aus Versuch 2. Die übrigen Werte bleiben wie in Versuch 1.','Use just this setting from trial 2. Keep the others as in trial 1.');
 if(result.mode==='repeat-preferred')return t(en,'Wiederhole den Versuch, dessen Ergebnis dir besser gefallen hat. Bestätige erst, ob es sich wiederholen lässt.','Repeat the trial you preferred. Check whether you can reproduce the result.');
 return t(en,'Die Angaben zeigen keinen klaren Vorteil. Wiederhole Versuch 1 als Vergleich.','Your notes do not show a clear advantage. Repeat trial 1 as a baseline.');
}
export function trialCard(name,result,en,geometry=null){
 if(result.mode==='choose')throw Error('choose-one-change');
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
  '<title>Toolya · '+t(en,'Nächster Backversuch','Next baking trial')+'</title>'+
  '<style>body{margin:1rem auto;padding:0 1rem;max-width:40rem;font:1rem/1.5 system-ui;color:#17233a;overflow-wrap:anywhere}dl{padding:1rem;border:1px solid #7d94ad;border-radius:12px}dt{font-weight:bold}dd{margin:0 0 .7rem}li{margin-bottom:.5rem}@page{margin:12mm}@media print{body{padding:0}}</style>'+
  '<body><strong>Toolya</strong><h1>'+t(en,'Nächster Backversuch','Next baking trial')+'</h1><h2>'+esc(name)+'</h2><p>'+esc(planCopy(result,en))+'</p>'+
  '<dl>'+names.map(key=>'<dt>'+esc(label(key,en,result.unit))+'</dt><dd>'+esc(display(result.next[key],en))+'</dd>').join('')+'</dl><ul>'+
  (result.mode==='isolate'?'<li>'+t(en,'Vergleichswert aus Versuch 1: ','Baseline from trial 1: ')+esc(label(result.variable,en,result.unit))+': '+esc(display(result.baseline[result.variable],en))+'</li>':'')+
  '<li>'+t(en,'Zutaten, Ofenmodus und übrige Bedingungen gleich lassen.','Keep ingredients, oven mode and other conditions the same.')+'</li>'+
  '<li>'+t(en,'Garzustand wie beim Rezept prüfen, nicht allein nach der Uhr gehen.','Check doneness as directed by the recipe; don’t rely on the timer alone.')+'</li>'+
  '</ul>'+(result.criterion?'<p><strong>'+t(en,'Darauf achte ich: ','What to observe: ')+esc(criteria[result.criterion][Number(en)])+'</strong></p>':'')+
  geometryHtml(geometry,en)+'<p>'+t(en,'Ergebnis im Vergleich: besser / gleich / schlechter','Result compared with the reference: better / same / worse')+'</p>'+
  '<p>'+t(en,'Beobachtung danach: ____________________________________','What you observed afterwards: ____________________________________')+'</p></body></html>';
}
export function mountTrialCard(root,recipes,en,current){
 const l=(de,english)=>t(en,de,english);
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 if(!recipes.length){root.append(el('p',l('Speichere zuerst ein Rezept im Backstudio.','Save a recipe in Baking Studio first.')));return;}
 const picker=el('select'),preferred=el('select'),variable=el('select'),units=el('select'),criterion=el('select');
 const field=(parent,label,x)=>{const a=el('label',label);a.append(x);parent.append(a);return a;};
 let unit='°C';try{if(readSystem(localStorage)==='us')unit='°F';}catch{}
 for(const u of ['°C','°F'])units.append(new Option(u,u));
 units.value=unit;
 criterion.append(new Option(l('Noch kein Merkmal gewählt','No criterion selected'),''));
 for(const [key,names] of Object.entries(criteria))criterion.append(new Option(names[Number(en)],key));
 for(const [i,recipe] of recipes.entries())picker.append(new Option(recipe.name||l('Rezept','Recipe'),String(i)));
 for(const [key,name] of [['none',l('Kein klarer Unterschied','No clear difference')],['first',l('Versuch 1','Trial 1')],['second',l('Versuch 2','Trial 2')]])preferred.append(new Option(name,key));
 variable.append(new Option(l('Genau einen Wert wählen','Choose just one setting'),''));
 for(const key of names)variable.append(new Option(label(key,en,unit),key));
 field(root,l('Gespeichertes Rezept','Saved recipe'),picker);
 field(root,l('Temperatureinheit für beide Versuche','Temperature unit for both trials'),units);
 field(root,l('Worauf willst du achten? (optional)','What will you compare? (optional)'),criterion);
 const temperatureLabels=[];
 const trials=[1,2].map(n=>{
  const group=el('fieldset');group.append(el('legend',l('Versuch ','Trial ')+n));root.append(group);
  return Object.fromEntries(names.map(key=>{
   const input=el('input');input.type=key==='pan'?'text':'number';if(key==='pan')input.maxLength=60;
   const wrapper=field(group,label(key,en,unit),input);
   if(key==='temperature'){input.step='any';temperatureLabels.push(wrapper);}
   return [key,input];
  }));
 });
 const geometryDetails=el('details'),geometryToggle=el('input'),geometryFields=el('div'),geometryUnit=el('select'),geometryOutput=el('p');
 geometryDetails.append(el('summary',l('Form und Teighöhe vergleichen','Compare pan and fill height')),
  el('p',l('Vergleiche das Teigvolumen bei gleicher Rezeptur. Alle Maße in derselben Einheit; mehrere Böden müssen pro Form gleich groß sein.',
    'Compare fill volumes for the same recipe. Use the same unit throughout; layers within each pan must be the same size.')));
 geometryToggle.type='checkbox';geometryOutput.setAttribute('role','status');
 field(geometryDetails,l('Vergleich in Versuchskarte aufnehmen','Include comparison in trial card'),geometryToggle);
 for(const u of ['cm','in'])geometryUnit.append(new Option(u,u));
 geometryUnit.value=unit==='°F'?'in':'cm';
 field(geometryFields,l('Maßeinheit beider Formen','Unit for both pans'),geometryUnit);
 const geometryInputs=[1,2].map(n=>{
  const group=el('fieldset');group.dataset.panGeometry=String(n);
  group.append(el('legend',l('Form ','Pan ')+n));geometryFields.append(group);
  const shape=el('select');
  shape.append(new Option(l('Rund','Round'),'round'),new Option(l('Rechteckig','Rectangular'),'rectangle'));
  field(group,l('Formtyp','Shape'),shape);
  const row={shape};
  for(const [key,word] of [['width',l('Durchmesser oder Breite','Diameter or width')],['length',l('Länge (rechteckig)','Length (rectangular)')],
   ['height',l('Teighöhe','Fill height')],['layers',l('Anzahl gleich großer Böden','Number of equal-size layers')]]){
   const input=el('input');input.inputMode=key==='layers'?'numeric':'decimal';input.maxLength=key==='layers'?2:9;
   if(key==='layers')input.value='1';
   field(group,word,input);row[key]=input;
  }
  return row;
 });
 geometryFields.append(geometryOutput);
 geometryDetails.append(geometryFields);root.append(geometryDetails);
 field(root,l('Welcher Versuch gefiel dir besser?','Which trial did you prefer?'),preferred);
 field(root,l('Wenn mehrere Werte abweichen: Was einzeln prüfen?','If several settings changed: Which one should you test?'),variable);
 const converted=el('p');converted.setAttribute('role','status');
 const output=el('p');output.setAttribute('role','status');
 const button=el('button',l('Versuchskarte herunterladen','Download trial card'));button.type='button';
 root.append(converted,output,button);
 let result,geometryResult;
 let previousGeometryUnit=geometryUnit.value;
 const refreshGeometry=()=>{
  geometryFields.hidden=!geometryToggle.checked;
  for(const row of geometryInputs)row.length.parentNode.hidden=row.shape.value!=='rectangle';
  geometryResult=null;
  if(!geometryToggle.checked){geometryOutput.textContent='';return;}
  try{
   geometryResult=panGeometry(...geometryInputs.map(row=>Object.fromEntries(geometryKeys.map(key=>[key,row[key].value]))),geometryUnit.value);
   geometryOutput.textContent=geometryCopy(geometryResult,en)+' · '+l('Keine automatische Umrechnung in Gramm oder Backzeit.','No automatic conversion to grams or baking time.');
  }catch{geometryOutput.textContent=l('Trage gültige Maße und 1 bis 12 gleich große Böden pro Form ein.','Enter valid dimensions and 1 to 12 equal-size layers per pan.');}
 };
 const update=()=>{
  refreshGeometry();
  try{result=trialPlan(...trials.map(inputs=>Object.fromEntries(names.map(k=>[k,inputs[k].value]))),preferred.value,variable.value,unit,criterion.value);
   output.textContent=planCopy(result,en)+(result.mode==='choose'?'':' '+names.map(key=>label(key,en,unit)+': '+display(result.next[key],en)).join(' · '));
  }catch{result=null;output.textContent=l('Trage bei beiden Versuchen Form, Zeit und Ofeneinstellung ein.','Enter the pan, time and oven setting for both trials.');}
  button.disabled=!result||result.mode==='choose'||(geometryToggle.checked&&!geometryResult);
 };
 // Keep temporary entries separate by recipe, including their temperature unit.
 const drafts=new Map();
 let selected=picker.value;
 picker.onchange=()=>{
  drafts.set(selected,{values:trials.map(row=>names.map(key=>row[key].value)),
   unit,criterion:criterion.value,preferred:preferred.value,variable:variable.value,
   geometry:{checked:geometryToggle.checked,unit:geometryUnit.value,values:geometryInputs.map(row=>geometryKeys.map(key=>row[key].value))}});
  selected=picker.value;
  const draft=drafts.get(selected);
  unit=draft?.unit??unit;
  units.value=unit;
  criterion.value=draft?.criterion??'';
  preferred.value=draft?.preferred??'none';
  variable.value=draft?.variable??'';
  converted.textContent='';
  geometryToggle.checked=draft?.geometry?.checked??false;
  geometryDetails.open=geometryToggle.checked;
  geometryUnit.value=draft?.geometry?.unit??(unit==='°F'?'in':'cm');
  previousGeometryUnit=geometryUnit.value;
  geometryInputs.forEach((row,i)=>geometryKeys.forEach((key,j)=>row[key].value=draft?.geometry?.values[i][j]??(key==='shape'?'round':key==='layers'?'1':'')));
  variable.querySelector('option[value=temperature]').textContent=label('temperature',en,unit);
  trials.forEach((row,i)=>{
   names.forEach((key,j)=>{row[key].value=draft?.values[i][j]??'';});
   temperatureLabels[i].firstChild.nodeValue=label('temperature',en,unit);
  });
  update();
 };
 units.onchange=()=>{
  const values=trials.map(row=>convertTrialTemperature(row.temperature.value,unit,units.value));
  unit=units.value;
  variable.querySelector('option[value=temperature]').textContent=label('temperature',en,unit);
  trials.forEach((row,i)=>{row.temperature.value=values[i]??'';temperatureLabels[i].firstChild.nodeValue=label('temperature',en,unit);});
  converted.textContent=values.some(x=>x!==null)?l('Vorhandene Temperaturen umgerechnet und auf eine Nachkommastelle gerundet.','Existing temperatures converted and rounded to one decimal place.'):'';
  update();
 };
 geometryUnit.onchange=()=>{
  const next=geometryUnit.value;
  for(const row of geometryInputs)for(const key of ['width','length','height']){
   if(!row[key].value.trim())continue;
   try{
    const n=measure(row[key].value);
    const cm=previousGeometryUnit==='cm'?n:toCanonical(n,'cm',previousGeometryUnit);
    const converted=next==='cm'?cm:fromCanonical(cm,'cm',next);
    if(converted!==null)row[key].value=String(Math.round(converted*10000)/10000);
   }catch{}
  }
  previousGeometryUnit=next;update();
 };
 for(const control of [criterion,preferred,variable,geometryToggle,...geometryInputs.flatMap(row=>Object.values(row)),...trials.flatMap(row=>Object.values(row))]){
  control.addEventListener('input',update);
  control.addEventListener('change',update);
 }
 button.onclick=()=>{
  const i=Number(picker.value),fresh=current()?.[i],recipe=recipes[i];
  if(!fresh||JSON.stringify(fresh)!==JSON.stringify(recipe)){root.replaceChildren(el('p',l('Das Rezept hat sich geändert. Öffne den Backversuch erneut.','The recipe has changed. Reopen the baking trial.')));return;}
  if(!result||result.mode==='choose'||(geometryToggle.checked&&!geometryResult))return;
  const url=URL.createObjectURL(new Blob([trialCard(recipe.name,result,en,geometryResult)],{type:'text/html;charset=utf-8'})),a=el('a');
  a.href=url;a.download=en?'Toolya-Baking-Trial.html':'Toolya-Backversuch.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 update();
}
