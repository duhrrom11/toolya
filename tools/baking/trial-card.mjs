// A controlled replay of an observed bake, not a prediction or a safety check.
const names=['pan','minutes','temperature'];
const t=(en,de,english)=>en?english:de;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(record){
 const pan=String(record.pan??'').trim();
 const minutes=Number(record.minutes),temperature=Number(record.temperature);
 if(!pan||pan.length>60||!Number.isInteger(minutes)||minutes<1||minutes>300||
  !Number.isInteger(temperature)||temperature<50||temperature>300)throw Error('invalid-trial');
 return {pan,minutes,temperature};
}
export function trialPlan(first,second,preferred,chosen){
 const baseline=read(first),other=read(second);
 // Case differences in a pan label alone aren't a changed setup.
 const changed=names.filter(key=>key==='pan'?baseline.pan.toLowerCase()!==other.pan.toLowerCase():baseline[key]!==other[key]);
 if(!['first','second','none'].includes(preferred))throw Error('invalid-preference');
 const variable=changed.length===1?changed[0]:changed.includes(chosen)?chosen:null;
 // Compare exactly one observed setting against the first run; other values are never combined implicitly.
 const next={...baseline};
 if(variable&&(preferred==='second'||changed.length>1))next[variable]=other[variable];
 return {changed,variable,next,mode:changed.length>1?(variable?'isolate':'choose'):
  changed.length===1&&preferred!=='none'?'repeat-preferred':'repeat-baseline'};
}
function label(key,en){
 return ({pan:t(en,'Backform','Pan'),minutes:t(en,'Backzeit (Min.)','Bake time (min)'),temperature:t(en,'Ofeneinstellung (°C)','Oven setting (°C)')})[key];
}
export function planCopy(result,en){
 if(result.mode==='choose')return t(en,'Mehrere Werte waren anders. Wähle genau einen für den Vergleich.','Several settings changed. Choose just one to compare.');
 if(result.mode==='isolate')return t(en,'Übernimm nur diese Einstellung aus Versuch 2. Die übrigen Werte bleiben wie in Versuch 1.','Use just this setting from trial 2. Keep the others as in trial 1.');
 if(result.mode==='repeat-preferred')return t(en,'Wiederhole den Versuch, dessen Ergebnis dir besser gefallen hat. Bestätige erst, ob es sich wiederholen lässt.','Repeat the trial you preferred. Check whether you can reproduce the result.');
 return t(en,'Die Angaben zeigen keinen klaren Vorteil. Wiederhole Versuch 1 als Vergleich.','Your notes do not show a clear advantage. Repeat trial 1 as a baseline.');
}
export function trialCard(name,result,en){
 if(result.mode==='choose')throw Error('choose-one-change');
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
  '<title>Toolya · '+t(en,'Nächster Backversuch','Next baking trial')+'</title>'+
  '<style>body{margin:1rem auto;padding:0 1rem;max-width:40rem;font:1rem/1.5 system-ui;color:#17233a;overflow-wrap:anywhere}dl{padding:1rem;border:1px solid #7d94ad;border-radius:12px}dt{font-weight:bold}dd{margin:0 0 .7rem}li{margin-bottom:.5rem}@media print{body{padding:0}}</style>'+
  '<body><strong>Toolya</strong><h1>'+t(en,'Nächster Backversuch','Next baking trial')+'</h1><h2>'+esc(name)+'</h2><p>'+esc(planCopy(result,en))+'</p>'+
  '<dl>'+names.map(key=>'<dt>'+esc(label(key,en))+'</dt><dd>'+esc(result.next[key])+'</dd>').join('')+'</dl><ul>'+
  '<li>'+t(en,'Zutaten, Ofenmodus und übrige Bedingungen gleich lassen.','Keep ingredients, oven mode and other conditions the same.')+'</li>'+
  '<li>'+t(en,'Garzustand wie beim Rezept prüfen, nicht allein nach der Uhr gehen.','Check doneness as directed by the recipe; don’t rely on the timer alone.')+'</li>'+
  '</ul><p>'+t(en,'Beobachtung danach: ____________________________________','What you observed afterwards: ____________________________________')+'</p></body></html>';
}
export function mountTrialCard(root,recipes,en,current){
 const l=(de,english)=>t(en,de,english);
 const el=(tag,copy='')=>{const x=document.createElement(tag);x.textContent=copy;return x;};
 if(!recipes.length){root.append(el('p',l('Speichere zuerst ein Rezept im Backstudio.','Save a recipe in Backstudio first.')));return;}
 const picker=el('select'),preferred=el('select'),variable=el('select');
 const field=(parent,label,x)=>{const a=el('label',label);a.append(x);parent.append(a);};
 for(const [i,recipe] of recipes.entries())picker.append(new Option(recipe.name||l('Rezept','Recipe'),String(i)));
 for(const [key,name] of [['none',l('Kein klarer Unterschied','No clear difference')],['first',l('Versuch 1','Trial 1')],['second',l('Versuch 2','Trial 2')]])preferred.append(new Option(name,key));
 variable.append(new Option(l('Genau einen Wert wählen','Choose just one setting'),''));
 for(const key of names)variable.append(new Option(label(key,en),key));
 field(root,l('Gespeichertes Rezept','Saved recipe'),picker);
 const trials=[1,2].map(n=>{
  const group=el('fieldset');group.append(el('legend',l('Versuch ','Trial ')+n));root.append(group);
  return Object.fromEntries(names.map(key=>{
   const input=el('input');input.type=key==='pan'?'text':'number';if(key==='pan')input.maxLength=60;
   field(group,label(key,en),input);return [key,input];
  }));
 });
 field(root,l('Welcher Versuch gefiel dir besser?','Which trial did you prefer?'),preferred);
 field(root,l('Wenn mehrere Werte abweichen: Was einzeln prüfen?','If several settings changed: Which one should you test?'),variable);
 const output=el('p');output.setAttribute('role','status');
 const button=el('button',l('Versuchskarte herunterladen','Download trial card'));button.type='button';
 root.append(output,button);
 let result;
 const update=()=>{
  try{result=trialPlan(...trials.map(inputs=>Object.fromEntries(names.map(k=>[k,inputs[k].value]))),preferred.value,variable.value);
   output.textContent=planCopy(result,en)+(result.mode==='choose'?'':' '+names.map(key=>label(key,en)+': '+result.next[key]).join(' · '));
  }catch{result=null;output.textContent=l('Trage bei beiden Versuchen Form, Zeit und Ofeneinstellung ein.','Enter the pan, time and oven setting for both trials.');}
  button.disabled=!result||result.mode==='choose';
 };
 root.addEventListener('input',update);root.addEventListener('change',update);
 button.onclick=()=>{
  const i=Number(picker.value),fresh=current()?.[i],recipe=recipes[i];
  if(!fresh||JSON.stringify(fresh)!==JSON.stringify(recipe)){root.replaceChildren(el('p',l('Das Rezept hat sich geändert. Öffne den Backversuch erneut.','The recipe has changed. Reopen the baking trial.')));return;}
  if(!result||result.mode==='choose')return;
  const url=URL.createObjectURL(new Blob([trialCard(recipe.name,result,en)],{type:'text/html;charset=utf-8'})),a=el('a');
  a.href=url;a.download=en?'Toolya-Baking-Trial.html':'Toolya-Backversuch.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 update();
}
