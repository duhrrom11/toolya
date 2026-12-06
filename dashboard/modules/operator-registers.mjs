// Manual private registers: no external writes, provider credentials or paid APIs.
const field=(key,de,en,type='text',required=false,choices=[])=>({key,de,en,type,required,choices});
const status=[['planned','Geplant','Planned'],['draft','Entwurf','Draft'],['review','Zur Prüfung','In review'],['approved','Freigegeben (intern)','Approved (internal)'],['done','Erledigt','Done'],['archived','Archiviert','Archived']];
const priority=[['low','Niedrig','Low'],['normal','Normal','Normal'],['high','Hoch','High']];
const lang=[['de','Deutsch','German'],['en','Englisch','English'],['fr','Französisch','French'],['other','Andere','Other']];
const title=field('title','Titel','Title','text',true),date=field('date','Datum / Termin','Date / due date','date'),state=field('status','Status','Status','select',true,status),prio=field('priority','Priorität','Priority','select',true,priority),url=field('url','HTTPS-Referenz','HTTPS reference','url'),notes=field('notes','Notizen (keine Zugangsdaten)','Notes (no credentials)','textarea');
const currencies=['EUR','USD','GBP','CHF','CAD','AUD','JPY'].filter(x=>x!=='JPY').map(x=>[x,x,x]);
const options=values=>values.map(x=>[x,x,x]);
export const REGISTER_DEFS=Object.freeze({
 social:{de:'Social-Media-Redaktionsplan',en:'Social media editorial plan',fields:[title,field('channel','Kanal','Channel','select',true,options(['Facebook','Instagram','TikTok','YouTube','Pinterest','Threads','Bluesky'])),field('format','Format','Format','select',true,options(['Video','Image','Carousel','Story','Text','Other'])),field('campaign','Kampagne','Campaign'),date,state,url,notes]},
 finance:{de:'Einnahmen & Ausgaben',en:'Income & expenses',fields:[title,field('date','Buchungsdatum','Booking date','date',true),field('direction','Art','Type','select',true,[['income','Einnahme','Income'],['expense','Ausgabe','Expense']]),field('amount','Betrag','Amount','money',true),field('currency','Währung','Currency','select',true,currencies),field('category','Kategorie','Category','text',true),notes]},
 goals:{de:'Messbare Ziele',en:'Measurable goals',fields:[title,field('unit','Einheit / Kennzahl','Unit / metric','text',true),field('target','Zielwert','Target','positive',true),field('current','Aktueller Wert (manuell)','Current value (manual)','number',true),date,state,notes]},
 creative:{de:'Medien- und Produktionsregister',en:'Media & production register',fields:[title,field('format','Format','Format','select',true,options(['Bild / Image','Video','Audio','Prompt','Design','Other'])),field('campaign','Kampagne','Campaign'),date,state,url,notes]},
 magazine:{de:'Artikelpipeline',en:'Article pipeline',fields:[title,field('language','Sprache','Language','select',true,lang),date,state,url,notes]},
 newsletter:{de:'Newsletter-Kampagnen',en:'Newsletter campaigns',fields:[title,field('language','Sprache','Language','select',true,lang),date,state,field('delivered','Zugestellt (manuell)','Delivered (manual)','integer'),field('opened','Eindeutig geöffnet','Unique opens','integer'),field('clicked','Eindeutig geklickt','Unique clicks','integer'),notes]},
 ideas:{de:'Ideen-Backlog',en:'Idea backlog',fields:[title,prio,date,state,notes]},
 experiments:{de:'Experimentregister',en:'Experiment register',fields:[title,field('hypothesis','Hypothese','Hypothesis','textarea',true),field('metric','Erfolgskriterium','Success metric','text',true),date,state,field('result','Beobachtung / Ergebnis','Observation / result','textarea'),notes]},
 support:{de:'Feedback- und Aufgabenregister',en:'Feedback and issue register',fields:[title,prio,date,state,notes]},
 knowledge:{de:'Wissens- und Quellenregister',en:'Knowledge & source register',fields:[title,field('category','Thema','Topic'),date,url,notes]},
 security:{de:'Sicherheits- und Prüfcheckliste',en:'Security and review checklist',fields:[title,prio,date,state,url,notes]},
 connections:{de:'Verbindungsregister (manuelle Notizen)',en:'Connection register (manual notes)',fields:[title,field('category','Dienst / Zweck','Service / purpose'),date,state,url,notes]},
 automation:{de:'Automationsregister',en:'Automation register',fields:[title,field('cadence','Rhythmus','Cadence'),date,state,url,notes]},
 development:{de:'Entwicklungsregister',en:'Development register',fields:[title,prio,date,state,url,notes]},
 competition:{de:'Wettbewerbs- und Recherchejournal',en:'Competitor and research journal',fields:[title,field('category','Thema','Topic'),date,url,notes]},
 languages:{de:'Übersetzungsregister',en:'Translation register',fields:[title,field('language','Sprache','Language','select',true,lang),date,state,url,notes]},
 amazon:{de:'Affiliate-Produkte und Favoriten',en:'Affiliate products and favourites',fields:[title,field('kind','Art','Type','select',true,[['product','Affiliate-Produkt','Affiliate product'],['list','Listen-Favorit','List favourite']]),field('asin','ASIN (nur Produkt)','ASIN (product only)','asin'),field('tool','Tool-Zuordnung','Tool assignment'),date,state,url,notes]}
});
export function safeHttps(value){
 if(!value)return '';
 try{const u=new URL(String(value));return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u.href:'';}catch{return '';}
}
export function moneyCents(value){
 const s=String(value??'').trim();
 if(!/^\d{1,8}(?:[.,]\d{1,2})?$/.test(s))return null;
 const [whole,fraction='']=s.replace(',','.').split('.');
 const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));return Number.isSafeInteger(n)&&n<=1000000000?n:null;
}
function numeric(value,positive=false,integer=false){
 const s=String(value??'').trim();if(!/^\d{1,12}(?:[.,]\d{1,4})?$/.test(s))return null;
 const n=Number(s.replace(',','.'));return Number.isFinite(n)&&n<=1000000000&&(!positive||n>0)&&(!integer||Number.isInteger(n))?n:null;
}
function validDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function affiliateProductLink(asin){
 const clean=String(asin??'').trim().toUpperCase();
 return /^[A-Z0-9]{10}$/.test(clean)?'https://www.amazon.de/dp/'+clean+'?tag=duhrrom-21':'';
}
export function validateRegisterRow(section,row){
 const def=REGISTER_DEFS[section];if(!Object.hasOwn(REGISTER_DEFS,section)||!def||!row||typeof row!=='object'||Array.isArray(row)||typeof row.id!=='string'||!/^[a-z0-9-]{1,80}$/i.test(row.id))throw Error('Invalid entry');
 const out={id:row.id};
 for(const f of def.fields){
  if(row[f.key]!=null&&typeof row[f.key]!=='string')throw Error('Invalid field');
  let value=String(row[f.key]??'').trim();
  if(!value){if(f.required)throw Error('Required: '+f.key);out[f.key]='';continue;}
  if(value.length>(f.type==='textarea'?1500:f.type==='url'?2048:200))throw Error('Too long: '+f.key);
  if(f.type==='select'&&!f.choices.some(c=>c[0]===value))throw Error('Invalid choice');
  if(f.type==='date'&&!validDate(value))throw Error('Invalid date');
  if(f.type==='url'){value=safeHttps(value);if(!value)throw Error('Invalid HTTPS URL');}
  if(f.type==='money'){const n=moneyCents(value);if(n===null||n<=0)throw Error('Invalid amount');value=(n/100).toFixed(2);}
  if(['positive','number','integer'].includes(f.type)){const n=numeric(value,f.type==='positive',f.type==='integer');if(n===null)throw Error('Invalid number');value=String(n);}
  if(f.type==='asin'){value=value.toUpperCase();if(!affiliateProductLink(value))throw Error('Invalid ASIN');}
  out[f.key]=value;
 }
 if(section==='amazon'&&out.kind==='product'&&!out.asin&&!out.url)throw Error('Product requires ASIN or URL');
 if(section==='amazon'&&out.kind==='list'&&!out.url)throw Error('List requires URL');
 if(section==='newsletter'){
  if(out.delivered===''&&(out.opened!==''||out.clicked!==''))throw Error('Delivered required');
  if(out.delivered!==''&&[out.opened,out.clicked].some(v=>v!==''&&Number(v)>Number(out.delivered)))throw Error('Counts exceed delivered');
 }
 return out;
}
export function validateRegisters(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid registers');
 const out={};let count=0;
 for(const [section,rows] of Object.entries(value)){
  if(!Object.hasOwn(REGISTER_DEFS,section)||!Array.isArray(rows)||rows.length>500)throw Error('Invalid register');
  count+=rows.length;if(count>2000)throw Error('Register limit');
  out[section]=rows.map(r=>validateRegisterRow(section,r));
  if(new Set(out[section].map(r=>r.id)).size!==rows.length)throw Error('Duplicate ID');
 }
 return out;
}
export function financeSummary(rows){
 const totals=new Map();
 for(const r of rows||[]){const n=moneyCents(r.amount);if(n===null||!currencies.some(c=>c[0]===r.currency)||!['income','expense'].includes(r.direction))continue;
  const x=totals.get(r.currency)||{currency:r.currency,income:0,expense:0,net:0};x[r.direction]+=n;x.net=x.income-x.expense;totals.set(r.currency,x);
 }
 return [...totals.values()];
}
export function goalProgress(row){
 const target=numeric(row.target,true),current=numeric(row.current);
 return target!==null&&current!==null?{target,current,percent:current/target*100}:null;
}
export function datedEntries(registers){
 return Object.entries(registers||{}).flatMap(([section,rows])=>rows.filter(r=>r.date).map(row=>({section,row}))).sort((a,b)=>a.row.date.localeCompare(b.row.date)||a.row.title.localeCompare(b.row.title));
}
export function approvalEntries(registers){
 return Object.entries(registers||{}).flatMap(([section,rows])=>rows.filter(r=>r.status==='review').map(row=>({section,row})));
}
export function searchRegisters(registers,query){
 const q=String(query??'').toLowerCase().trim();if(!q)return [];
 return Object.entries(registers||{}).flatMap(([section,rows])=>rows.filter(r=>Object.values(r).some(v=>String(v).toLowerCase().includes(q))).map(row=>({section,row})));
}
export function renderRegisterView(ctx){
 const {doc,active,registers,view,en,card,el,note,button,link,busy,onUpdate,onRender,onOpen,save,pick,confirm}=ctx;
 const t=(de,english)=>en?english:de;
 const label=(def)=>en?def.en:def.de;
 const choose=(f,v)=>{const c=f.choices.find(c=>c[0]===v);return c?c[en?2:1]:v;};
 if(active==='calendar'||active==='approvals'){
  const c=card(active==='calendar'?t('Gemeinsamer Terminplan','Shared schedule'):t('Interne Freigabewarteschlange','Internal approval queue'));
  const all=active==='calendar'?datedEntries(registers):approvalEntries(registers);
  note(c,t('Manuell erfasste Projekteinträge; keine Veröffentlichung oder externe Kalenderänderung.','Manually recorded project items; no publication or external calendar changes.'));
  for(const {section,row} of all.slice(0,50)){const line=el('div','operator-entry');line.append(el('span','',[row.date,row.title,label(REGISTER_DEFS[section])].filter(Boolean).join(' · ')),button(t('Öffnen','Open'),()=>onOpen(section,row.id)));c.append(line);}
  if(!all.length)note(c,t('Keine passenden Einträge.','No matching entries.'));
  if(all.length>50)note(c,t('Erste 50 Einträge. Die Register enthalten alle Daten.','First 50 items. Registers contain all data.'));
 }
 const def=REGISTER_DEFS[active];if(!Object.hasOwn(REGISTER_DEFS,active)||!def)return;
 const c=card(label(def));const rows=registers[active]||[];
 note(c,t('Private manuelle Verwaltung · erst nach bestätigter Cloud-Speicherung dauerhaft gespeichert.','Private manual management · persistent only after confirmed cloud save.'));
 if(active==='finance'){
  const grid=el('div','operator-grid');for(const s of financeSummary(rows)){
   for(const [name,n] of [[t('Einnahmen','Income'),s.income],[t('Ausgaben','Expenses'),s.expense],[t('Saldo','Balance'),s.net]]){
    const tile=el('div','operator-metric');tile.append(el('span','',name+' · '+s.currency),el('strong','',(n/100).toLocaleString(en?'en':'de',{style:'currency',currency:s.currency})));grid.append(tile);}
  }c.append(grid);note(c,t('Summen je Währung, ohne erfundene Wechselkurse.','Totals per currency, with no invented exchange rates.'));
 }
 if(active==='newsletter')note(c,t('Manuelle Zustell- und eindeutige Interaktionszahlen; keine Empfängerdaten und kein Versand.','Manual delivery and unique interaction counts; no recipient data or sending.'));
 if(active==='creative')note(c,t('Nur Referenzlinks und Produktionsmetadaten; keine öffentlichen Datei-Uploads.','Reference links and production metadata only; no public file uploads.'));
 if(active==='amazon')note(c,t('Produktlinks mit dem bestehenden DE-Partner-Tag; keine Änderung vorhandener Nutzer-Wunschlisten.','Product links use the existing DE affiliate tag; existing user wishlists are never changed.'));
 const existing=rows.find(r=>r.id===view.editing);
 const form=el('form','operator-form'),controls={};
 form.append(el('h5','',existing?t('Eintrag bearbeiten','Edit item'):t('Neuer Eintrag','New item')));
 for(const f of def.fields){
  const wrapper=el('label','operator-field',label(f));let input;
  if(f.type==='select'){
   input=el('select','operator-input');for(const ch of f.choices){const o=el('option','',ch[en?2:1]);o.value=ch[0];o.selected=ch[0]===(existing?.[f.key]||f.choices[0][0]);input.append(o);}
  }else if(f.type==='textarea'){input=el('textarea','operator-input');input.maxLength=1500;input.rows=2;input.value=existing?.[f.key]||'';}
  else{input=el('input','operator-input');input.type=f.type==='date'?'date':f.type==='url'?'url':'text';input.maxLength=f.type==='url'?2048:200;input.value=existing?.[f.key]||'';if(['number','money','positive','integer'].includes(f.type))input.inputMode='decimal';}
  input.required=f.required;input.disabled=busy;controls[f.key]=input;wrapper.append(input);form.append(wrapper);
 }
 const submit=el('button','operator-link',existing?t('Änderung übernehmen','Apply change'):t('Eintrag hinzufügen','Add item'));submit.type='submit';submit.disabled=busy;form.append(submit);
 if(existing)form.append(button(t('Abbrechen','Cancel'),()=>{view.editing=null;onRender();}));
 const error=el('p','operator-note');error.setAttribute('role','status');form.append(error);
 form.addEventListener('submit',e=>{
  e.preventDefault();if(busy)return;
  try{
   const id=existing?.id||(globalThis.crypto?.randomUUID?.()||'entry-'+Date.now()+'-'+Math.random().toString(36).slice(2));
   const row=validateRegisterRow(active,{id,...Object.fromEntries(Object.entries(controls).map(([k,input])=>[k,input.value]))});
   const next=existing?rows.map(r=>r.id===existing.id?row:r):[row,...rows];
   view.editing=null;onUpdate(validateRegisters({...registers,[active]:next}));
  }catch{error.textContent=t('Bitte Pflichtfelder, Datum, Zahlen und HTTPS-Links prüfen.','Check required fields, date, numbers and HTTPS links.');}
 });
 c.append(form);
 const search=el('input','operator-input');search.type='search';search.placeholder=t('Register durchsuchen','Search register');search.setAttribute('aria-label',search.placeholder);search.value=view.query||'';c.append(search);
 const list=el('div','operator-results');c.append(list);
 function draw(){
  list.replaceChildren();const q=String(search.value||'').trim().toLowerCase();const found=rows.filter(r=>!q||Object.values(r).some(v=>String(v).toLowerCase().includes(q)));
  const pages=Math.max(1,Math.ceil(found.length/15));view.page=Math.min(pages-1,Math.max(0,view.page||0));
  note(list,found.length+t(' Einträge · Seite ',' items · page ')+(view.page+1)+' / '+pages);
  for(const row of found.slice(view.page*15,(view.page+1)*15)){
   const d=el('details','operator-details');const statusField=def.fields.find(f=>f.key==='status');
   d.append(el('summary','',[row.title,row.date,statusField&&choose(statusField,row.status)].filter(Boolean).join(' · ')));
   if(active==='goals'){const progress=goalProgress(row);if(progress){const bar=el('progress','operator-goal-progress');bar.max=100;bar.value=Math.min(100,progress.percent);bar.setAttribute('aria-label',row.title);d.append(bar,el('p','',progress.percent.toFixed(1)+'% · '+row.current+' / '+row.target+' '+row.unit));}}
   if(active==='newsletter'&&Number(row.delivered)>0){for(const [k,n] of [['opened',t('Öffnungsrate','Open rate')],['clicked',t('Klickrate','Click rate')]])if(row[k]!=='')d.append(el('p','',n+': '+(100*Number(row[k])/Number(row.delivered)).toFixed(1)+'%'));}
   if(active==='amazon'&&row.kind==='product'&&affiliateProductLink(row.asin)){const a=link(t('Amazon DE · Werbelink','Amazon DE · affiliate link'),affiliateProductLink(row.asin));a.rel='noopener noreferrer sponsored';d.append(a);}
   for(const f of def.fields.filter(f=>f.key!=='title'))if(row[f.key]){
    if(f.type==='url')d.append(link(label(f),row[f.key]));else d.append(el('p','',label(f)+': '+(f.type==='select'?choose(f,row[f.key]):row[f.key])));
   }
   const edit=button(t('Bearbeiten','Edit'),()=>{view.editing=row.id;onRender();}),remove=button(t('Entfernen','Remove'),()=>{if(confirm(t('Eintrag aus diesem Register entfernen?','Remove item from this register?')))onUpdate({...registers,[active]:rows.filter(r=>r.id!==row.id)});});
   edit.disabled=remove.disabled=busy;d.append(edit,remove);list.append(d);
  }
  const prev=button(t('Vorherige Seite','Previous page'),()=>{view.page--;draw();}),next=button(t('Nächste Seite','Next page'),()=>{view.page++;draw();});
  prev.disabled=view.page===0;next.disabled=view.page===pages-1;list.append(prev,next);
 }
 search.addEventListener('input',()=>{view.query=search.value;view.page=0;draw();});draw();
 c.append(button(t('Register exportieren','Export registers'),()=>save('toolya-registers.json',JSON.stringify({format:'toolya-registers-v1',registers},null,2))));
 pick(c,(raw,name)=>{if(!name.toLowerCase().endsWith('.json'))throw Error('JSON');const data=JSON.parse(raw);if(data?.format!=='toolya-registers-v1')throw Error('Format');const incoming=validateRegisters(data.registers);if(confirm(t('Die enthaltenen Register ersetzen die entsprechenden bisherigen Register. Fortfahren?','Included registers replace corresponding existing registers. Continue?')))onUpdate(validateRegisters({...registers,...incoming}));});
}
