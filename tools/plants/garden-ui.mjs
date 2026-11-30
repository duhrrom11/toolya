import {searchCarePlants,resolveCarePlant,isSearchablePlant,individualCare,careWarnings,symptomAdvice} from './garden-core.mjs?v=indoor-care';
const root=document.getElementById('garden-v2');
const searchRoot=document.getElementById('plants-search');
const en=()=>window.__toolyaUILocale==='en';
const tr=(de,english)=>en()?english:de;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const name=p=>en()?p.en:p.de;
let stopPlantCamera=()=>{};
let searchLifecycle;
function build({type}={}){
 stopPlantCamera();
 searchLifecycle?.abort();
 searchLifecycle=new AbortController();
 const previousSearch=type==='toolya:plants-cloud-reset'?'':searchRoot?.querySelector('input')?.value || '';
 const activeDialog=root.querySelector('dialog[open]');
 if(activeDialog)activeDialog.close();
 searchRoot?.replaceChildren();
 root.replaceChildren();
 const heading=el('h2',tr('Zimmerpflanzen-Assistent','Indoor plant care assistant'),'plants-section-title');
 heading.id='plants-assistant-title';root.append(heading);

 function group(de,eng,kind){
  const section=el('section','','plants-group');
  section.dataset.group=kind;
  const title=el('h3',tr(de,eng));
  const grid=el('div','','plants-panel-grid');
  section.append(title,grid);root.append(section);
  return grid;
 }
 const discovery=group('Arten & Pflanzenfotos','Species & plant photos','discovery');
 const careGroup=group('Wetter & Pflege','Weather & care','care');

 function panel(de,eng,group=careGroup,id){
  const d=el('details','','plants-panel');
  if(id)d.id=id;
  const summary=el('summary',tr(de,eng));
  const content=el('div','','plants-panel-content');
  d.append(summary,content);group.append(d);
  return content;
 }
 const dialog=el('dialog','','plants-result-dialog');
 dialog.setAttribute('aria-labelledby','plants-result-title');
 const dialogHeader=el('header','','plants-result-header');
 const dialogTitle=el('h2');dialogTitle.id='plants-result-title';
 const close=el('button',tr('Schließen','Close'),'plants-secondary');
 close.type='button';close.autofocus=true;
 close.addEventListener('click',()=>dialog.close());
 const dialogBody=el('div','','plants-result-body');
 dialogHeader.append(dialogTitle,close);dialog.append(dialogHeader,dialogBody);root.append(dialog);

 function showResult(title,content){
  dialogTitle.textContent=title;dialogBody.replaceChildren(content);dialogBody.scrollTop=0;
  if(!dialog.open)dialog.showModal();
 }
 function resultText(output,de,eng,text){
  output.textContent=text;
  showResult(tr(de,eng),el('p',text,'plants-result-card plants-result-text'));
 }

 function field(p,de,eng,type='text',value=''){const label=el('label',tr(de,eng),'block text-sm');const i=el('input','','w-full border rounded-lg p-2');i.type=type;i.value=value;if(type==='number'){i.min='0';i.step='any';}label.append(i);p.append(label);return i;}
 function select(p,de,eng,opts){const label=el('label',tr(de,eng),'block text-sm');const s=el('select','','w-full border rounded-lg p-2');s.setAttribute('aria-label',tr(de,eng));for(const [v,a,b] of opts)s.add(new Option(tr(a,b),v));label.append(s);p.append(label);return s;}
 function result(p){const o=el('div','','plants-output text-sm whitespace-pre-line');o.setAttribute('role','status');p.append(o);return o;}
 function btn(p,de,eng,fn){const b=el('button',tr(de,eng),'plants-button b3-action');b.type='button';b.addEventListener('click',fn);p.append(b);return b;}
 let client;
 async function searchCatalogue(query){
  if(!client){
   const {createCatalogue}=await import('./garden-catalogue.mjs');
   client??=createCatalogue();
  }
  return client.search(query, row=>isSearchablePlant(row.scientific));
 }
 function useSpecies(scientific, common){
  const species=document.getElementById('plantSpecies');
  if(!species)return;
  if(dialog.open)dialog.close();
  species.closest('[data-b3-panel="create"]')?.removeAttribute('data-b3-hidden');
  species.value=scientific;
  const plantName=document.getElementById('plantName');
  if(plantName&&(!plantName.value.trim()||plantName.value===plantName.dataset.selectedPlant)){
   plantName.value=common||scientific;
   plantName.dataset.selectedPlant=plantName.value;
  }
  species.dispatchEvent(new Event('input',{bubbles:true}));
  species.dispatchEvent(new Event('blur'));
  document.getElementById('plantName')?.focus();
 }

 if(searchRoot){
  const title=el('h3',tr('Pflanze suchen','Find your plant'),'plants-section-title');
  title.id='plants-search-title';
  const form=el('form','','plants-search-form');
  form.setAttribute('role','search');
  const query=el('input');
  query.type='search';
  query.id='plants-search-query';
  query.placeholder=tr('z. B. Monstera, Orchidee oder Bonsai','e.g. monstera, orchid or bonsai');
  query.value=previousSearch;
  const label=el('label',tr('Name, Sorte oder botanischer Name','Common name, variety or scientific name'));
  label.htmlFor=query.id;
  const controls=el('div','','plants-search-controls');
  const submit=el('button',tr('Suchen','Search'),'plants-button b3-action');
  submit.type='submit';
  const feedback=el('p','','plants-output');
  feedback.setAttribute('role','status');
  const cards=el('ul','','plants-result-list');
  cards.id='plants-search-results';
  controls.append(query,submit);
  form.append(label,controls);
  searchRoot.append(title,form,feedback,cards);

  let searchRequest=0;
  function clearResults(){
   searchRequest++;
   cards.replaceChildren();
   feedback.textContent='';
  }
  query.addEventListener('input',clearResults);
  searchRoot.addEventListener('toolya:plant-created',()=>{
   query.value='';
   clearResults();
  },{signal:searchLifecycle.signal});

  function addChoice(label,scientific,common,detail){
   const card=el('li','','plants-result-card');
   btn(card,label,label,()=>{
    useSpecies(scientific,common);
    query.value=common;
    clearResults();
    feedback.textContent=tr(`Ausgewählt: ${label}`,`Selected: ${label}`);
   });
   if(detail)card.append(el('p',detail,'plants-scientific'));
   cards.append(card);
  }

  form.addEventListener('submit',async event=>{
   event.preventDefault();
   clearResults();
   const token=searchRequest;
   const term=query.value.trim().replace(/\s+/g,' ');
   if(term.length<2){
    feedback.textContent=tr('Gib mindestens zwei Zeichen ein.','Enter at least two characters.');
    return;
   }

   const local=searchCarePlants(term);
   const resolved=resolveCarePlant(term);
   if(resolved&&isSearchablePlant(resolved.scientific)&&!local.includes(resolved))local.push(resolved);
   for(const p of local){
    const common=name(p);
    addChoice(tr(`${common} – Sorte unbekannt`,`${common} – variety unknown`),p.scientific,common,p.scientific);
   }
   const generic=local.find(p=>[p.de,p.en,p.scientific].some(n=>n.toLowerCase()===term.toLowerCase()));
   feedback.textContent=tr('Katalog wird durchsucht …','Searching catalogue …');
   try{
    const {matches,total}=await searchCatalogue(generic?.scientific??term);
    if(token!==searchRequest||!cards.isConnected)return;
    const displayed=new Set(local.map(p=>name(p).toLowerCase()));
    for(const p of matches){
     if(displayed.has(p.name.toLowerCase()))continue;
     displayed.add(p.name.toLowerCase());
     const scientific=resolveCarePlant(p.scientific)?.scientific===p.scientific
      ? `${p.scientific} (${p.name})` : p.scientific;
     addChoice(p.name,scientific,p.name,p.source+' · '+p.license);
    }
    feedback.textContent=cards.childElementCount
     ? tr(`${cards.childElementCount} Treffer`,`${cards.childElementCount} results`)+(total>matches.length?tr(' · Suche für weitere Sorten genauer.',' · Refine your search to find more varieties.'):'')
     : tr('Keine Treffer. Versuche einen kürzeren oder botanischen Namen.','No results. Try a shorter or scientific name.');
    if(!cards.childElementCount && document.getElementById('plantManualCare')){
     const choice=el('li');
     btn(choice,'Pflanze manuell anlegen','Add plant manually',()=>{
      useSpecies(term,term);
      const manual=document.getElementById('plantManualCare');
      manual.hidden=false;
      manual.open=true;
     });
     cards.append(choice);
    }
   }catch{
    if(token!==searchRequest||!cards.isConnected)return;
    feedback.textContent=tr('Der erweiterte Katalog ist gerade nicht erreichbar. Du kannst es erneut versuchen.','The extended catalogue is currently unavailable. You can try again.');
   }
  });
 }

 const number=i=>i.value.trim()===''?NaN:Number(i.value);
 const lex=panel('Pflanzenlexikon','Plant encyclopedia',discovery);const q=field(lex,'Art suchen','Find species');const light=select(lex,'Lichtbedarf','Light requirements',[['all','Alle','All'],['sun','Sonne','Sun'],['half','Halbschatten / hell indirekt','Partial shade / bright indirect']]);const count=result(lex);const list=el('div','','space-y-2');lex.append(list);
 function search(){list.replaceChildren();const matches=searchCarePlants(q.value).filter(p=>light.value==='all'||p.light===light.value);count.textContent=matches.length+' '+tr('Treffer','matches');if(!matches.length)list.append(el('p',tr('Keine Treffer','No matches')));for(const p of matches){const item=el('div','','border rounded-lg p-2');item.append(el('strong',name(p)+' · '+p.scientific));item.append(el('p',tr('Licht: ','Light: ')+(p.light==='sun'?tr('Sonne','Sun'):tr('Halbschatten / hell indirekt','Partial shade / bright indirect'))+(p.spacing?' · '+p.spacing+' cm':''),'text-sm'));btn(item,'In Pflanzenformular übernehmen','Use in plant form',()=>{useSpecies(p.scientific,name(p));});list.append(item);}}
 q.addEventListener('input',search);light.addEventListener('change',search);search();
 const external=panel('Erweitertes Pflanzenlexikon','Extended plant encyclopedia',discovery);
 external.append(el('p',tr('Namensanfang eingeben (mindestens zwei Zeichen). Externe Daten werden erst bei der Suche geladen.','Enter the beginning of a name (at least two characters). External data loads only on search.'),'text-sm'));
 const extQuery=field(external,'Pflanzenname oder botanischer Name','Plant or scientific name');const extStatus=result(external);const extList=el('div','','space-y-2');external.append(extList);let request=0;
 const attribution=el('p',tr('Quellen: OpenPlantDB (CC0) und Wind River Greens (CC BY 4.0). Ausgewählte Felder; Dubletten zusammengeführt und kollidierende IDs geändert. Namen sind nicht vollständig übersetzt; keine regional geprüften Pflegeempfehlungen.','Sources: OpenPlantDB (CC0) and Wind River Greens (CC BY 4.0). Selected fields; duplicates merged and colliding IDs changed. Names are not fully translated; no regionally verified care advice.'),'text-xs');external.append(attribution);
 for(const [label,url] of [['OpenPlantDB','https://github.com/cwfrazier1/openplantdb'],['CC0','https://creativecommons.org/publicdomain/zero/1.0/'],['Wind River Greens','https://github.com/bripatch/plant-variety-database'],['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']]){const a=el('a',label,'underline text-xs');a.href=url;a.target='_blank';a.rel='noopener noreferrer';external.append(a,document.createTextNode(' '));}
 extQuery.addEventListener('input',()=>{request++;extList.replaceChildren();extStatus.textContent='';});
 async function externalSearch(){const token=++request;const query=extQuery.value.trim();extList.replaceChildren();if(query.length<2){extStatus.textContent=tr('Mindestens zwei Zeichen eingeben.','Enter at least two characters.');return;}extStatus.textContent=tr('Katalog wird geladen …','Loading catalogue …');try{const {matches,total}=await searchCatalogue(query);if(token!==request||!external.isConnected)return;extStatus.textContent=total?tr('Treffer: ','Matches: ')+total+(total>30?tr(' (erste 30; Suche verfeinern)',' (first 30; refine search)'):''):tr('Keine Treffer.','No matches.');for(const p of matches){const item=el('div','','border rounded-lg p-2');item.append(el('strong',p.name+' · '+p.scientific),el('p',p.source+' · '+p.license,'text-xs'));btn(item,'Art übernehmen','Use species',()=>{useSpecies(p.scientific,p.name);});extList.append(item);}}catch{if(token===request&&external.isConnected)extStatus.textContent=tr('Externer Katalog nicht verfügbar. Das lokale Lexikon bleibt nutzbar. Erneut versuchen.','External catalogue unavailable. The local encyclopedia remains usable. Try again.');}}
 btn(external,'Katalog durchsuchen','Search catalogue',externalSearch);extQuery.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();externalSearch();}});
 const care=panel('Individuelle Pflanzenpflege','Individual plant care',careGroup,'plants-care');const careSpecies=select(care,'Pflanzenart','Species',[['','Unbekannt / nicht gelistet','Unknown / not listed'],...searchCarePlants().map(p=>[p.scientific,p.de,p.en])]);const phase=select(care,'Wachstumsphase','Growth stage',[['unknown','Unbekannt','Unknown'],['active','Aktives Wachstum','Active growth'],['seedling','Keimling / Jungpflanze','Seedling / young plant'],['rest','Ruhephase','Dormancy'],['stressed','Gestresst / krank','Stressed / unhealthy']]);const nutrients=select(care,'Nährstoffversorgung','Nutrient availability',[['unknown','Unbekannt','Unknown'],['low','Gering (z. B. ausgelaugtes Substrat)','Low (e.g. depleted potting mix)'],['rich','Gut versorgt / frisch umgetopft','Well supplied / freshly repotted']]);const fed=select(care,'Kürzlich gedüngt?','Recently fertilized?',[['unknown','Unbekannt','Unknown'],['yes','Ja','Yes'],['no','Nein','No']]);const place=select(care,'Standort','Location',[['indoor','Innen','Indoor'],['outdoor','Außen','Outdoor']]);const rain=field(care,'Erwarteter Regen (mm)','Expected rain (mm)','number');const temp=field(care,'Tiefsttemperatur (°C)','Minimum temperature (°C)','number');temp.removeAttribute('min');const maximum=field(care,'Höchsttemperatur (°C)','Maximum temperature (°C)','number');maximum.removeAttribute('min');const container=select(care,'Anbau','Growing method',[['bed','Beet / Boden','Bed / ground'],['pot','Topf / Kübel','Pot / container']]);const soil=select(care,'Bodenfeuchtigkeit','Soil moisture',[['unknown','Unbekannt','Unknown'],['dry','Trocken','Dry'],['wet','Feucht / nass','Moist / wet']]);const careOut=result(care);
 if(root.hasAttribute('data-indoor-care')){
  for(const input of [place,rain,temp,maximum,container])input.closest('label').remove();
  container.value='pot';
 }
 btn(care,'Empfehlung berechnen','Calculate advice',()=>{const advice=individualCare({scientific:careSpecies.value,phase:phase.value,nutrients:nutrients.value,recentFeed:fed.value!=='no',outdoor:place.value==='outdoor',rain:number(rain),temperature:number(temp),maximum:number(maximum),soil:soil.value,container:container.value==='pot'});const warnings=advice.warnings;const labels={wet:tr('Nicht zusätzlich gießen; Staunässe vermeiden.','Avoid additional watering and waterlogging.'),dry:tr('Wasserbedarf prüfen und bei Bedarf gießen; bei Frost vorsichtig sein.','Check water needs and water if appropriate; be cautious in frost.'),frost:tr('Frostschutz prüfen.','Check frost protection.'),rain:tr('Regen abwarten und Boden erneut prüfen.','Wait for rain and recheck soil.'),check:tr('Boden prüfen; Gießplan bleibt unverändert.','Check soil; watering schedule remains unchanged.'),heat:tr('Hitzestress prüfen; bei Bedarf vor starker Mittagssonne schützen.','Check heat stress; protect from intense midday sun if needed.'),container:tr('Topfsubstrat und Ablauf prüfen; Regen erreicht Kübel nicht immer.','Check potting mix and drainage; rain may not reach containers.')};const water={avoid:tr('Nicht gießen; Ablauf prüfen.','Do not water; check drainage.'),checkRootZone:tr('Feuchtigkeit im Wurzelbereich prüfen.','Check moisture in the root zone.'),check:tr('Substrat prüfen.','Check substrate.'),dryThoroughly:tr('Substrat gründlich abtrocknen lassen.','Allow the substrate to dry thoroughly.'),almostDry:tr('Substrat fast austrocknen lassen.','Let the substrate nearly dry out.'),checkSurface:tr('Oberste Substratschicht vor dem Gießen prüfen.','Check the top layer before watering.'),evenMoisture:tr('Gleichmäßige Feuchtigkeit anstreben, keine Staunässe.','Aim for consistent moisture without waterlogging.'),frostCheck:tr('Bei Frost zuerst Schutz und Boden prüfen.','In frost, check protection and soil first.')};const feed={unknown:tr('Bedarf zunächst anhand Boden und Pflanzenzustand klären.','Establish need from soil and plant condition first.'),hold:tr('Vorerst nicht zusätzlich düngen.','Do not add fertilizer for now.'),low:tr('Geringer Zusatzbedarf: nur bei nachgewiesenem Bedarf düngen.','Low supplementary need: feed only when needed.'),moderate:tr('Bei Bedarf geeigneten Dünger nach Etikett verwenden.','If needed, use suitable fertilizer according to its label.'),high:tr('Nährstoffbedarf prüfen; bei Bedarf geeigneten Dünger nach Etikett verwenden.','Check nutrient needs; if needed, use suitable fertilizer according to its label.'),seedling:tr('Jungpflanzensubstrat und geeignete Produkte prüfen; keine pauschale Dosis.','Check seedling compost and suitable products; no generic dose.')};resultText(careOut,'Pflegeempfehlung','Care advice',[advice.known?tr('Artspezifische Orientierung','Species-specific guidance'):tr('Nur allgemeine Orientierung: kein artspezifisches Profil.','General guidance only: no species profile.'),tr('Gießen: ','Watering: ')+water[advice.water],tr('Düngen: ','Feeding: ')+feed[advice.feed],...warnings.filter(k=>['frost','heat','rain','container'].includes(k)).map(k=>labels[k])].join('\n'));});
 const careSource=el('a',tr('Fachliche Orientierung: RHS – Pflanzen düngen','Reference: RHS – feeding plants'),'underline text-xs');careSource.href='https://www.rhs.org.uk/garden-jobs/nutrition-feeding-plants';careSource.target='_blank';careSource.rel='noopener noreferrer';care.append(careSource,el('p',tr('Keine feste Gießmenge oder Düngerdosis. Bedarf und Produktetikett prüfen.','No fixed watering amount or fertilizer dose. Check needs and product label.'),'text-xs'));
 if(!root.hasAttribute('data-indoor-care')){
  const weather=panel('Wettervorhersage','Weather forecast',careGroup,'plants-weather');
  careGroup.prepend(weather.parentElement);
  const weatherActions=el('div','','plants-action-row');
  const weatherOut=result(weather);
  weather.prepend(weatherActions);
  const manual=el('details','','plants-weather-manual');
  manual.append(el('summary',tr('Koordinaten manuell eingeben','Enter coordinates manually')));
  const coordinates=el('div','','plants-coordinate-fields');manual.append(coordinates);weather.append(manual);
  const lat=field(coordinates,'Breitengrad (gerundet)','Latitude (rounded)','number');lat.removeAttribute('min');
  const lon=field(coordinates,'Längengrad (gerundet)','Longitude (rounded)','number');lon.removeAttribute('min');
  weather.append(el('p',tr('Nur auf Wunsch: Der Browser fragt nach Standortfreigabe. Alternativ Koordinaten eingeben. Nur auf zwei Dezimalstellen gerundete Koordinaten werden über Toolya an MET Norway übertragen; keine dauerhafte Speicherung durch Toolya.','On request only: the browser asks for location permission. Alternatively enter coordinates. Only coordinates rounded to two decimal places are sent through Toolya to MET Norway; no permanent storage by Toolya.'),'text-xs'));
  const weatherPrivacy=el('a',tr('Datenschutz zur Wettervorhersage','Weather forecast privacy notice'),'underline text-xs');weatherPrivacy.href=tr('/privacy.html#plants-weather-privacy','/en/privacy.html#plants-weather-privacy');weatherPrivacy.target='_blank';weatherPrivacy.rel='noopener noreferrer';weather.append(weatherPrivacy);
  let weatherRequest=0;
  for(const input of [lat,lon])input.addEventListener('input',()=>{weatherRequest++;weatherOut.textContent='';});
  async function loadWeather(a,b,token){
   if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>90||Math.abs(b)>180){weatherOut.textContent=tr('Ungültige Koordinaten.','Invalid coordinates.');return;}
   weatherOut.textContent=tr('Wetter wird geladen …','Loading weather …');
   try{
    const data=await window.toolyaGardenCloud?.weather(Math.round(a*100)/100,Math.round(b*100)/100);
    if(token!==weatherRequest||!weather.isConnected)return;
    if(!data||![data.rain,data.temperature,data.maximum].every(Number.isFinite)||data.rain<0||data.maximum<data.temperature||!Number.isFinite(Date.parse(data.from))||Date.parse(data.to)-Date.parse(data.from)!==86400000)throw Error('Unavailable');
    rain.value=String(data.rain);temp.value=String(data.temperature);maximum.value=String(data.maximum);
    const locale=en()?'en':'de';
    const format=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'});
    const stats=el('dl','','plants-weather-stats');
    for(const [kind,label,value,unit] of [
     ['low',tr('Tiefstwert','Low'),data.temperature,'°C'],
     ['high',tr('Höchstwert','High'),data.maximum,'°C'],
     ['rain',tr('Niederschlag','Precipitation'),data.rain,'mm']
    ]){
     const tile=el('div','','plants-weather-tile');tile.dataset.weather=kind;
     tile.append(el('dt',label),el('dd',value.toLocaleString(locale)+' '+unit));stats.append(tile);
    }
    const warnings=careWarnings({...data,outdoor:true});
    const labels={frost:tr('Frost möglich','Frost possible'),heat:tr('Hitze ab 30 °C','Heat at or above 30 °C'),rain:tr('Ab 5 mm Niederschlag','At least 5 mm of precipitation')};
    const alerts=el('ul','','plants-weather-alerts');
    for(const key of warnings){
     if(!labels[key])continue;
     const item=el('li',labels[key]);item.dataset.weather=key;alerts.append(item);
    }
    const period=el('p',format.formatRange(new Date(data.from),new Date(data.to)),'plants-weather-period');
    weatherOut.replaceChildren(el('h4',tr('Die nächsten 24 Stunden','The next 24 hours')),period,stats);
    if(alerts.childElementCount)weatherOut.append(alerts);
    weatherOut.append(el('p',tr('Wetterwerte in die Pflege übernommen.','Weather values copied to care.')));
    const openCare=btn(weatherOut,'Zur Pflege für draußen','Open outdoor care',()=>{
     care.parentElement.open=true;place.value='outdoor';place.focus();
    });
    openCare.classList.add('b3-outline');
   }catch{if(token===weatherRequest&&weather.isConnected)weatherOut.textContent=tr('Wetterdienst nicht verfügbar. Manuelle Pflegewerte bleiben nutzbar.','Weather unavailable. Manual care values remain usable.');}
  }
  btn(manual,'Wetter abrufen','Fetch weather',()=>loadWeather(number(lat),number(lon),++weatherRequest));
  btn(weatherActions,'Standort verwenden & Wetter abrufen','Use location & fetch weather',()=>{
   const token=++weatherRequest;
   if(!navigator.geolocation){weatherOut.textContent=tr('Standort nicht verfügbar. Koordinaten manuell eingeben.','Location unavailable. Enter coordinates manually.');return;}
   weatherOut.textContent=tr('Standortfreigabe abwarten …','Waiting for location permission …');
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(token!==weatherRequest||!weather.isConnected)return;
    lat.value=String(Math.round(coords.latitude*100)/100);lon.value=String(Math.round(coords.longitude*100)/100);
    loadWeather(number(lat),number(lon),token);
   },()=>{if(token===weatherRequest&&weather.isConnected)weatherOut.textContent=tr('Standort nicht freigegeben oder nicht verfügbar. Koordinaten manuell eingeben.','Location denied or unavailable. Enter coordinates manually.');},{enableHighAccuracy:false,timeout:10000,maximumAge:0});
  });
  const met=el('a','MET Norway · CC BY 4.0','underline text-xs');met.href='https://api.met.no/';met.target='_blank';met.rel='noopener noreferrer';weather.append(met);
 }
 const scanner=panel('Pflanzenscanner','Plant scanner',discovery,'plants-scanner');
 const photo=el('input');photo.type='file';photo.accept='image/jpeg,image/png';photo.id='plants-scan-file';photo.hidden=true;
 const nativeCamera=el('input');nativeCamera.type='file';nativeCamera.accept='image/*';nativeCamera.setAttribute('capture','environment');nativeCamera.hidden=true;
 const sources=el('div','','plants-action-row');
 const openCamera=btn(sources,'Kamera öffnen','Open camera',startCamera);
 const choosePhoto=btn(sources,'Foto auswählen','Choose photo',()=>{stopCamera();photo.click();});
 choosePhoto.classList.add('b3-outline');
 const fallback=btn(sources,'Handykamera verwenden','Use phone camera',()=>nativeCamera.click());
 fallback.classList.add('b3-outline');fallback.hidden=true;
 const cameraNotice=el('p','','plants-output');cameraNotice.setAttribute('aria-live','polite');
 const cameraArea=el('div','','plants-camera-preview');cameraArea.hidden=true;
 const video=el('video');video.autoplay=true;video.muted=true;video.playsInline=true;
 video.setAttribute('aria-label',tr('Kameravorschau','Camera preview'));
 const cameraActions=el('div','','plants-action-row');
 const shutter=btn(cameraActions,'Foto aufnehmen','Take photo',takePhoto);shutter.disabled=true;
 const cancel=btn(cameraActions,'Kamera schließen','Close camera',()=>{stopCamera();openCamera.focus();});
 cancel.classList.add('b3-outline');
 cameraArea.append(video,cameraActions);
 scanner.append(sources,photo,nativeCamera,cameraArea,cameraNotice);
 const scanOut=result(scanner);
 let scanRequest=0, cameraRequest=0, selectedPhoto=null, selectedMessage='';

 function setPhoto(image,message){
  selectedPhoto=image;
  selectedMessage=message;
  scanRequest++;
  scanConsent.checked=false;
  scanOut.replaceChildren();
  cameraNotice.textContent=message;
 }

 function stopCamera(){
  cameraRequest++;
  for(const track of video.srcObject?.getTracks()||[])track.stop();
  video.srcObject=null;
  cameraArea.hidden=true;
  openCamera.disabled=false;
  shutter.disabled=true;
  scanButton.hidden=false;
  cameraNotice.textContent=selectedMessage;
 }
 stopPlantCamera=stopCamera;
 const scannerPanel=scanner.parentElement;
 scannerPanel.addEventListener('toggle',()=>{if(!scannerPanel.open)stopCamera();});

 function cameraFailed(){
  stopCamera();
  fallback.hidden=false;
  cameraNotice.textContent=tr('Kamera nicht verfügbar. Nutze die Handykamera oder wähle ein Foto aus.','Camera unavailable. Use the phone camera or choose a photo.');
 }

 async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){
   nativeCamera.click();
   return;
  }
  const request=++cameraRequest;
  openCamera.disabled=true;
  shutter.disabled=true;
  cameraArea.hidden=false;
  scanButton.hidden=true;
  scanRequest++;
  scanConsent.checked=false;
  scanOut.replaceChildren();
  cameraNotice.textContent=tr('Bitte erlaube den Zugriff auf die Kamera.','Please allow camera access.');
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
   if(request!==cameraRequest||!scannerPanel.open||!scanner.isConnected){
    for(const track of stream.getTracks())track.stop();
    return;
   }
   video.srcObject=stream;
   await video.play();
   if(request!==cameraRequest)return;
   fallback.hidden=true;
   shutter.disabled=false;
   cameraNotice.textContent='';
   shutter.focus();
  }catch{
   if(request===cameraRequest){cameraFailed();openCamera.focus();}
  }
 }

 async function takePhoto(){
  const request=cameraRequest;
  shutter.disabled=true;
  try{
   const {capturePlantPhoto}=await import('./plant-photo.mjs?v=20261129-camera');
   if(request!==cameraRequest)return;
   const image=await capturePlantPhoto(video);
   if(request!==cameraRequest)return;
   stopCamera();
   setPhoto(image,tr('Foto aufgenommen. Du kannst es jetzt bestimmen lassen.','Photo taken. You can identify it now.'));
   scanConsent.focus();
  }catch{
   if(request!==cameraRequest)return;
   shutter.disabled=false;
   cameraNotice.textContent=tr('Foto konnte nicht aufgenommen werden. Versuche es erneut.','Could not take the photo. Try again.');
  }
 }

 for(const input of [photo,nativeCamera])input.addEventListener('change',()=>{
  if(input.files[0])setPhoto(input.files[0],tr('Foto ausgewählt. Du kannst es jetzt bestimmen lassen.','Photo selected. You can identify it now.'));
  input.value='';
 });
 scanner.append(el('p',tr('Nur beim Klick auf Foto bestimmen wird eine lokal neu kodierte Kopie ohne ursprüngliche Metadaten über Toolya an Pl@ntNet gesendet. Keine Personen oder privaten Inhalte fotografieren. Toolya speichert das Foto nicht dauerhaft. Laut Pl@ntNet werden Fotos nur zur Identifizierung im Arbeitsspeicher verarbeitet; Anfragezeitpunkte und gegebenenfalls Bild-URLs werden protokolliert.','Only clicking Identify photo sends a locally re-encoded copy without original metadata through Toolya to Pl@ntNet. Avoid people and private content. Toolya does not permanently store the photo. Pl@ntNet states that images are processed in memory for identification; query times and any submitted image URLs are recorded.'),'text-xs'));
 const provider=el('a',tr('Erkennung basiert auf Pl@ntNet – Anbieterbedingungen','Identification powered by Pl@ntNet – provider terms'),'underline text-xs');provider.href='https://my.plantnet.org/terms_of_use';provider.target='_blank';provider.rel='noopener noreferrer';scanner.append(provider);
 const plantnetAttribution=el('a',tr('Pflanzenerkennung mit der regelmäßig aktualisierten Pl@ntNet-API','Plant identification uses the regularly updated Pl@ntNet API'),'underline text-xs');plantnetAttribution.href='https://my.plantnet.org/';plantnetAttribution.target='_blank';plantnetAttribution.rel='noopener noreferrer';scanner.append(plantnetAttribution);
 const logo=el('img');logo.alt='Powered by Pl@ntNet';logo.width=172;logo.height=47;logo.style.maxWidth='100%';logo.style.height='auto';logo.style.display='block';logo.loading='lazy';logo.decoding='async';plantnetAttribution.append(logo);logo.src=new URL('./assets/plantnet-logo.png',import.meta.url).href;

 scanner.append(el('p',tr('Treffer sind Vorschläge, keine sichere Bestimmung. Nicht zur Beurteilung von Essbarkeit oder Giftigkeit verwenden.','Matches are suggestions, not definitive identification. Do not use to determine edibility or toxicity.'),'text-xs'));
 const scannerPrivacy=el('a',tr('Datenschutz zur Fotoerkennung','Photo identification privacy notice'),'underline text-xs');scannerPrivacy.href=tr('/privacy.html#plants-photo-privacy','/en/privacy.html#plants-photo-privacy');scannerPrivacy.target='_blank';scannerPrivacy.rel='noopener noreferrer';scanner.append(scannerPrivacy);
 const consentLabel=el('label','','flex items-start gap-2 text-sm');const scanConsent=el('input');scanConsent.type='checkbox';consentLabel.append(scanConsent,el('span',tr('Ich willige ein, dass mein aufbereitetes Pflanzenfoto zur Artbestimmung an Pl@ntNet gesendet wird.','I consent to my prepared plant photo being sent to Pl@ntNet for species identification.')));scanner.append(consentLabel);
 const scanButton=btn(scanner,'Foto bestimmen','Identify photo',async()=>{
 const token=++scanRequest;const f=selectedPhoto;if(!f||!['image/jpeg','image/png'].includes(f.type)||f.size>5000000||!f.size){scanOut.textContent=tr('JPEG oder PNG bis 5 MB wählen.','Choose JPEG or PNG up to 5 MB.');return;}
 if(!scanConsent.checked){scanOut.textContent=tr('Bitte zuerst der Fotoübertragung zustimmen.','Please consent to photo transmission first.');return;}
 scanConsent.checked=false;scanButton.disabled=true;scanOut.textContent=tr('Foto wird vorbereitet und bestimmt …','Preparing and identifying photo …');
 try{
 const {preparePlantPhoto}=await import('./plant-photo.mjs?v=20261129-camera');const blob=await preparePlantPhoto(f);
 if(token!==scanRequest||!scanner.isConnected)return;
 const matches=await window.toolyaGardenCloud?.identify(blob,en()?'en':'de');if(token!==scanRequest||!scanner.isConnected)return;
 if(!Array.isArray(matches)||!matches.every(m=>m&&typeof m.name==='string'&&Number.isFinite(m.score)&&m.score>=0&&m.score<=1))throw Error('Unavailable');scanOut.replaceChildren();
 const indoorMatches=matches.filter(match=>isSearchablePlant(match.name));
 if(!indoorMatches.length){scanOut.textContent=tr('Keine unterstützte Zimmerpflanze erkannt. Versuche ein anderes Foto.','No supported indoor plant found. Try another photo.');return;}
 function scannerCards(target){
  for(const m of indoorMatches.slice(0,5)){
   const card=el('div','','plants-result-card');
   card.append(el('h3',m.common||m.name),el('p',m.name+' · '+Math.round(m.score*100)+' %'));
   btn(card,'Art übernehmen','Use species',()=>useSpecies(m.name,m.common));
   target.append(card);
  }
 }
 scannerCards(scanOut);
 const scanCards=el('div','','plants-result-list');scannerCards(scanCards);
 if(scanner.parentElement.open)showResult(tr('Vorschläge zur Pflanzenart','Suggested species'),scanCards);

 }catch(error){if(token===scanRequest&&scanner.isConnected)scanOut.textContent=error?.code==='provider_limit'?tr('Tageskontingent erreicht. Morgen erneut versuchen.','Daily quota reached. Try again tomorrow.'):error?.code==='rate'?tr('Zu viele Anfragen. Kurz warten.','Too many requests. Try again shortly.'):tr('Erkennung nicht verfügbar. Manuelle Artwahl bleibt möglich.','Identification unavailable. Manual species selection remains possible.');}finally{scanButton.disabled=false;}
 });
 scanner.append(scanOut);
 const doc=panel('Pflanzendoktor – Symptome','Plant doctor – symptoms',careGroup);const symptom=select(doc,'Symptom','Symptom',[['yellow','Gelbe Blätter','Yellow leaves'],['brown','Braune Spitzen','Brown tips'],['spots','Flecken','Spots'],['wilt','Welke','Wilting'],['pests','Sichtbare Schädlinge','Visible pests']]);const docOut=result(doc);btn(doc,'Mögliche Ursachen prüfen','Check possible causes',()=>{const labels={watering:tr('Wasserversorgung','Watering'),light:tr('Licht','Light'),nutrients:tr('Nährstoffe','Nutrients'),humidity:tr('Luftfeuchte','Humidity'),sunburn:tr('Sonnenbrand','Sunburn'),pests:tr('Schädlinge','Pests'),fungus:tr('Pilzbefall','Fungal disease'),roots:tr('Wurzeln','Roots'),heat:tr('Hitze','Heat'),isolate:tr('Pflanze getrennt stellen','Isolate plant')};resultText(docOut,'Pflanzendoktor','Plant doctor',symptomAdvice(symptom.value).map(k=>labels[k]).join(' · ')+'\n'+tr('Keine Diagnose. Blattunterseiten, Substrat und Wurzeln kontrollieren.','Not a diagnosis. Inspect leaf undersides, substrate and roots.'));});
 const growth=panel('Wachstum & Fotovergleich','Growth & photo comparison',careGroup);const before=field(growth,'Vorher (cm)','Before (cm)','number');const after=field(growth,'Nachher (cm)','After (cm)','number');const growthOut=result(growth);btn(growth,'Wachstum berechnen','Calculate growth',()=>{const a=number(before),b=number(after);resultText(growthOut,'Wachstum','Growth',[a,b].every(v=>Number.isFinite(v)&&v>=0)?tr('Veränderung: ','Change: ')+(b-a).toLocaleString(en()?'en':'de',{maximumFractionDigits:2})+' cm':tr('Ungültige Messwerte.','Invalid measurements.'));});const photos=el('div','','plants-photo-grid');growth.append(photos);for(const label of [tr('Vorher','Before'),tr('Nachher','After')]){const wrap=el('label',label,'block text-sm');const file=el('input','','w-full');file.type='file';file.accept='image/jpeg,image/png,image/webp';const img=el('img');img.alt=label;img.hidden=true;img.className='w-full rounded-lg';file.addEventListener('change',()=>{img.removeAttribute('src');img.hidden=true;const f=file.files[0];if(!f||!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>10000000)return;const reader=new FileReader();reader.onload=()=>{if(file.files[0]!==f)return;img.src=String(reader.result);img.hidden=false;};reader.readAsDataURL(f);});wrap.append(file,img);photos.append(wrap);}const growthPlant=select(growth,'Pflanze für Messhistorie','Plant for measurement history',[]);const history=result(growth);function showHistory(){const data=window.toolyaGardenCloud?.read();const p=data?.plants.find(v=>String(v.id)===growthPlant.value);history.textContent=(p?.growthLog||[]).map(v=>new Date(v.date).toLocaleDateString(en()?'en':'de')+' · '+v.cm+' cm').join('\n')||tr('Keine Messungen.','No measurements.');}btn(growth,'Pflanzen aus Cloud laden','Load plants from cloud',()=>{const data=window.toolyaGardenCloud?.read();growthPlant.replaceChildren(new Option(tr('Pflanze wählen','Choose plant'),''));for(const p of data?.plants||[])growthPlant.add(new Option(p.name,String(p.id)));showHistory();});growthPlant.addEventListener('change',showHistory);btn(growth,'Messung speichern','Save measurement',async()=>{if(!growthPlant.value)return;const ok=await window.toolyaGardenCloud?.recordGrowth(Number(growthPlant.value),number(after));if(ok)showHistory();else history.textContent=tr('Speicherung nicht bestätigt.','Save not confirmed.');});growth.append(el('p',tr('Fotos bleiben im Browser und werden nicht gespeichert.','Photos stay in the browser and are not saved.'),'text-xs'));
}
if(root){
 build();
 document.addEventListener('toolya:locale-change',build);
 document.addEventListener('toolya:plants-cloud-reset',build);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlantCamera();});
 window.addEventListener('pagehide',()=>stopPlantCamera());
}
