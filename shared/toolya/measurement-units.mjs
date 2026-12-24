// Explicit alternative-unit entry; original fields and stored data retain canonical units.
export const preferenceKey='toolya-measurement-system-v1';
export const systems=['metric','us','uk'];
const definitions={
 cm:{in:[2.54,0]},mm:{in:[25.4,0]},kg:{lb:[0.45359237,0],oz:[0.028349523125,0]},
 g:{oz:[28.349523125,0],lb:[453.59237,0]},km:{mi:[1.609344,0]},
 ml:{'fl oz (US)':[29.5735295625,0],'fl oz (UK)':[28.4130625,0],'cup (US)':[236.5882365,0]},
 l:{'gal (US)':[3.785411784,0],'gal (UK)':[4.54609,0],'fl oz (US)':[0.0295735295625,0],'fl oz (UK)':[0.0284130625,0]},
 'm³':{'ft³':[0.028316846592,0]},'°C':{'°F':[5/9,-32*5/9]}
};
export function toCanonical(value,base,unit){
 const rule=definitions[base]?.[unit];
 if(!rule||typeof value!=='number'||!Number.isFinite(value))return null;
 const n=value*rule[0]+rule[1];return Number.isFinite(n)?Number(n.toPrecision(14)):null;
}
export function fromCanonical(value,base,unit){
 const rule=definitions[base]?.[unit];
 if(!rule||typeof value!=='number'||!Number.isFinite(value))return null;
 const n=(value-rule[1])/rule[0];return Number.isFinite(n)?n:null;
}
export function alternativeDisplay(value,base,system,locale='de-DE'){
 if(!systems.includes(system)||system==='metric'||value===null||value===undefined||String(value).trim()==='')return '';
 const n=Number(value);if(!Number.isFinite(n))return '';
 const units={cm:'in',mm:'in',kg:'lb',g:'oz',km:'mi',ml:system==='uk'?'fl oz (UK)':'fl oz (US)',l:system==='uk'?'gal (UK)':'gal (US)','m³':'ft³','°C':'°F'};
 const unit=base==='l/100km'?(system==='uk'?'MPG (UK)':'MPG (US)'):units[base];
 const result=base==='l/100km'?(n>0?100*(system==='uk'?4.54609:3.785411784)/1.609344/n:null):fromCanonical(n,base,unit);
 if(result===null||!Number.isFinite(result))return '';
 return new Intl.NumberFormat(locale,{maximumFractionDigits:base==='mm'?3:2}).format(result)+' '+unit;
}
export function readSystem(storage){try{const v=storage.getItem(preferenceKey);return systems.includes(v)?v:'metric'}catch{return 'metric'}}
const configs={
 baking:{'orig-d':'cm','orig-l':'cm','orig-w':'cm','target-d':'cm','target-l':'cm','target-w':'cm','combo-d1':'cm','combo-d2':'cm','base-temp':'°C','room-temp':'°C','bs-form-height':'cm','bs-original-height':'cm','bs-height':'cm','bs-volume':'l','bs-special':'ml','bs-filling':'g','sugar-input':'g','bsp-frost-thickness':'mm','bsp-layer-height':'cm','bs-pan-b':'cm','bs-pan-a':'cm'},
 car:{carKm:'km',eventKm:'km',eventLitres:'l',eventTread:'mm',editTread:'mm'},
 'pet-health':{eventWeight:'kg'},
 plants:{plantPotSize:'cm',editPotSize:'cm',plantWaterMl:'ml',editWaterMl:'ml',cisternMaxLiters:'l',harvestWeightGrams:'g'},
 meters:{meterValue:'m³'}
};
export function mountMeasurementEntry({document:doc,window:win,tool}){
 const config=configs[tool];if(!config)return;
 const copy=(de,en)=>win.__toolyaUILocale==='en'?en:de;
 let storage;try{storage=win.localStorage}catch{}
 let system=readSystem(storage);
 const mounted=new Map();
 // Text fields go through the shared reader; an applied conversion keeps its exact value.
 const enteredNumber=input=>{
  const raw=input.value,reader=win.toolyaNumberInput;
  if(raw.trim()==='')return NaN;
  if(reader&&input.type==='text'&&input.dataset.toolyaExactValue!==raw)return reader.parse(raw,{decimals:3,grouped:input.id==='eventKm'||input.id==='carKm'}).value;
  return Number(raw.replace(',','.'));
 };
 const integerFields=new Set(['plantWaterMl','editWaterMl','harvestWeightGrams']);
 const make=(tag,parent)=>{const e=doc.createElement(tag);parent.append(e);return e};
 function refreshOutputs(){
  for(const node of doc.querySelectorAll('[data-toolya-measure-base][data-toolya-measure-value]')){
   const text=alternativeDisplay(node.dataset.toolyaMeasureValue,node.dataset.toolyaMeasureBase,system,copy('de-DE','en-GB'));
   let out=node.nextElementSibling;
   if(!out?.classList.contains('toolya-alt-output')){
    if(!text)continue;
    out=doc.createElement('span');out.className='toolya-alt-output';node.after(out);
   }
   const next=text?' ('+text+')':'';if(out.textContent!==next)out.textContent=next;
   if(out.hidden===Boolean(text))out.hidden=!text;
  }
 }
 function refresh(){
  refreshOutputs();
  for(const [id,defaultBase] of Object.entries(config)){
   const panShape=doc.getElementById('bs-pan-shape')?.value;
   const base=id==='bs-pan-a'&&panShape==='volume'?'ml':defaultBase;
   const original=doc.getElementById(id);if(!original)continue;
   let row=mounted.get(id);
   if(row&&(row.original!==original||row.base!==base)){row.original.removeEventListener('input',row.sync);row.original.removeEventListener('change',row.sync);row.root.remove();mounted.delete(id);row=null}
   if(!row){
    // Place outside wrapping labels so inputs and buttons are independently labelled.
    const anchor=original.closest('label')||original;
    const root=doc.createElement('div');root.className='toolya-alt-measurement';root.style.cssText='display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.35rem 0;font-size:.8rem;min-width:0;max-width:100%';
    anchor.after(root);
    const label=make('label',root);const value=make('input',root);value.id='toolya-alt-'+id;label.htmlFor=value.id;value.type='number';value.step='any';value.style.cssText='min-width:0;width:7rem;max-width:100%';
    const unit=make('select',root);unit.setAttribute('aria-label','Unit');unit.style.maxWidth='100%';
    const button=make('button',root);button.type='button';
    const status=make('span',root);status.setAttribute('role','status');
    row={root,original,label,value,unit,button,status,base};mounted.set(id,row);
    const sync=event=>{
     if(event?.currentTarget===original)row.invalid=false;
     // Redraws (including shared MutationObserver and locale updates) must not
     // erase an invalid-input explanation while the rejected draft is unchanged.
     const n=enteredNumber(original);
     const v=fromCanonical(n,base,unit.value);
     const text=row.invalid?copy('Ungültiger Wert','Invalid value'):v===null?'':new Intl.NumberFormat(copy('de-DE','en-GB'),{maximumFractionDigits:4}).format(v)+' '+unit.value;
     if(status.textContent!==text)status.textContent=text;
    };
    row.sync=sync;
    original.addEventListener('input',sync);original.addEventListener('change',sync);
    value.addEventListener('focus',sync);value.addEventListener('input',()=>{row.invalid=false;sync()});
    unit.addEventListener('change',()=>{row.invalid=false;value.value='';sync()});
    button.addEventListener('click',()=>{
     const n=value.value.trim()===''?NaN:Number(value.value);
     let canonical=toCanonical(n,base,unit.value);
     if(canonical!==null&&base!=='°C'&&canonical<0)canonical=null;
     // Plant care plans and harvest records intentionally accept whole ml/g only.
     if(canonical!==null&&integerFields.has(id))canonical=Math.round(canonical);
     if(canonical===0&&(id==='harvestWeightGrams'||id==='cisternMaxLiters'))canonical=null;
     const min=original.min!==''&&original.min!=null?Number(original.min):-Infinity,max=original.max!==''&&original.max!=null?Number(original.max):Infinity;
     if(canonical===null||canonical<min||canonical>max){row.invalid=true;sync();return}
     row.invalid=false;
     original.value=String(canonical);original.dataset.toolyaExactValue=original.value;
     original.dispatchEvent(new win.Event('input',{bubbles:true}));original.dispatchEvent(new win.Event('change',{bubbles:true}));
     value.value='';sync();
    });
   }
   const visible=system!=='metric'&&!original.hidden&&!original.classList.contains('hidden')&&(tool!=='meters'||['Gas','Kaltwasser','Warmwasser'].includes(doc.getElementById('meterType')?.value))&&(id!=='bs-pan-b'||panShape==='rect')&&(id!=='bs-pan-a'||['round','rect','volume'].includes(panShape));
   if(row.root.hidden===visible){row.root.hidden=!visible;row.root.style.display=visible?'flex':'none'}
   const units=Object.keys(definitions[base]).filter(u=>system==='uk'?!u.includes('(US)'):!u.includes('(UK)'));
   if(row.unit.dataset.system!==system){
    row.unit.replaceChildren();for(const u of units){const o=make('option',row.unit);o.value=u;o.textContent=u}
    row.unit.dataset.system=system;row.invalid=false;row.value.value='';
   }
   const labelText=copy('Alternativ eingeben','Enter alternative');if(row.label.textContent!==labelText)row.label.textContent=labelText;
   const buttonText=id==='cisternMaxLiters'?copy('Umrechnen & speichern','Convert & save'):copy('Übernehmen','Apply');if(row.button.textContent!==buttonText)row.button.textContent=buttonText;
   if(row.unit.getAttribute('aria-label')!==copy('Einheit','Unit'))row.unit.setAttribute('aria-label',copy('Einheit','Unit'));
   if(visible)row.sync();
  }
 }
 function update(){system=readSystem(storage);refresh();syncRecipeSystem()}
 function syncRecipeSystem(){if(tool!=='baking')return;const selector=doc.getElementById('unit-system');if(!selector)return;const next=system==='us'?'imperial':system;if(selector.value!==next){selector.value=next;selector.dispatchEvent(new win.Event('change',{bubbles:true}))}}
 doc.addEventListener('toolya:measurement-change',update);
 doc.addEventListener('toolya:locale-change',refresh);
 win.addEventListener('storage',e=>{if(e.key===preferenceKey)update()});
 doc.addEventListener('change',event=>{if(['meterType','bs-pan-shape'].includes(event.target?.id))refresh()});
 const observer=new win.MutationObserver(records=>{if(records.some(r=>r.type==='attributes'?!r.target.closest('.toolya-alt-measurement,.toolya-alt-output'):Array.from(r.addedNodes).some(n=>n.nodeType===1&&!n.closest('.toolya-alt-measurement,.toolya-alt-output'))))refresh()});
 observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','data-toolya-measure-value']});
 refresh();if(system!=='metric')syncRecipeSystem();
}
export function mountMeasurementSettings({document:doc,window:win,surface,locale}){
 if(!surface)return;
 let root=surface.querySelector('.toolya-measurement-settings');
 if(!root){
  root=doc.createElement('details');root.className='ty-settings-group toolya-measurement-settings';
  const summary=doc.createElement('summary');root.append(summary);
  const content=doc.createElement('div');content.className='ty-settings-content';root.append(content);
  const label=doc.createElement('label');label.htmlFor='toolya-measurement-system';content.append(label);
  const select=doc.createElement('select');select.id=label.htmlFor;content.append(select);
  for(const value of systems){const o=doc.createElement('option');o.value=value;select.append(o)}
  const p=doc.createElement('p');content.append(p);
  select.addEventListener('change',()=>{try{win.localStorage.setItem(preferenceKey,select.value)}catch{select.value='metric'}doc.dispatchEvent(new win.Event('toolya:measurement-change'))});
  const support=surface.querySelector('.ty-settings-kofi-button');surface.insertBefore(root,support?.parentElement===surface?support:null);
 }
 const en=locale==='en',select=root.querySelector('select');
 const setText=(node,text)=>{if(node.textContent!==text)node.textContent=text};
 setText(root.querySelector('summary'),en?'Measurement units':'Maßeinheiten');
 setText(root.querySelector('label'),en?'Alternative input units':'Alternative Eingabeeinheiten');
 const labels=en?['Metric only','US customary','UK imperial']:['Nur metrisch','US-amerikanisch','Britisch (Imperial)'];
 Array.from(select.options).forEach((o,i)=>setText(o,labels[i]));
 setText(root.querySelector('p'),en?'Alternative inputs and results use your preference. Original fields and saved data stay metric.':'Alternative Eingaben und Ergebnisse verwenden deine Auswahl. Originalfelder und gespeicherte Daten bleiben metrisch.');
 let storage;try{storage=win.localStorage}catch{}select.value=readSystem(storage);
}
