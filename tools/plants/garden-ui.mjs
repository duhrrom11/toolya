import {createCatalogue,sources as catalogueSources} from './garden-catalogue.mjs';
import {searchCarePlants,resolveCarePlant,isSearchablePlant,individualCare,careWarnings,symptomAdvice} from './garden-core.mjs?v=plant-workflow';
const root=document.getElementById('garden-v2');
const searchRoot=document.getElementById('plants-search');
const en=()=>window.__toolyaUILocale==='en';
const tr=(de,english)=>en()?english:de;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const name=p=>en()?p.en:p.de;
let stopPlantCamera=()=>{};
let searchLifecycle;
// Only the local, non-sensitive doctor UI state survives a language rebuild.
// A cloud reset or any other result dialog must discard it.
let readDoctorState=null;
// Transient search presentation only; never persist results or replay requests.
let readPlantSearchState=null;
// Keep only completed identification suggestions and fixed status keys during locale rebuilds.
// Never carry over the photo, camera stream or consent.
let readScannerResultState=null;
function build({type}={}){
 // Capture presentation flags before stopping the camera, never the media itself.
 const previousScanner=type==='toolya:locale-change'?readScannerResultState?.():null;
 stopPlantCamera();
 searchLifecycle?.abort();
 searchLifecycle=new AbortController();
 readScannerResultState=null;
 const previousSearch=type==='toolya:plants-cloud-reset'?'':searchRoot?.querySelector('input')?.value || '';
 const previousSearchState=type==='toolya:locale-change'?readPlantSearchState?.():null;
 readPlantSearchState=null;
 const activeDialog=root.querySelector('dialog[open]');
 const previousDoctor=type==='toolya:locale-change'&&activeDialog?.open?readDoctorState?.():null;
 readDoctorState=null;
 if(activeDialog)activeDialog.close();
 searchRoot?.replaceChildren();
 root.replaceChildren();

 function group(de,eng,kind){
  const section=el('section','','plants-group');
  section.dataset.group=kind;
  const title=el('h3',tr(de,eng));
  const grid=el('div','','plants-panel-grid');
  section.append(title,grid);root.append(section);
  return grid;
 }
 const discovery=searchRoot||group('Pflanzenfotos','Plant photos','discovery');
 const careGroup=root.hasAttribute('data-indoor-care')?null:group('Wetter & Pflege','Weather & care','care');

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
  readDoctorState=null;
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
 const catalogue=createCatalogue();
 function searchCatalogue(query){
  return catalogue.search(query,row=>isSearchablePlant(row.scientific));
 }
 function useSpecies(scientific, common, source){
  const species=document.getElementById('plantSpecies');
  if(!species)return;
  if(dialog.open)dialog.close();
  species.closest('[data-b3-panel="create"]')?.removeAttribute('data-b3-hidden');
  species.value=scientific;
  delete species.dataset.catalogueSelection;
  if(Object.hasOwn(catalogueSources,source)){
   species.dataset.catalogueSelection=JSON.stringify({species:scientific,name:common,source});
  }
  const plantName=document.getElementById('plantName');
  if(plantName&&(!plantName.value.trim()||plantName.value===plantName.dataset.selectedPlant)){
   plantName.value=common||scientific;
   plantName.dataset.selectedPlant=plantName.value;
  }
  species.dispatchEvent(new Event('input',{bubbles:true}));
  species.dispatchEvent(new Event('blur'));
  document.getElementById('plantName')?.focus();
 }

 let searchForm, searchQuery;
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
  searchForm=form;
  searchQuery=query;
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

  const attribution=el('details');
  attribution.append(el('summary',tr('Quellen der Pflanzensuche','Plant search sources')));
  const credits=el('ul');
  for(const [source,{url,license,licenseUrl}] of Object.entries(catalogueSources)){
   const item=el('li');
   for(const [label,href] of [[source,url],[license,licenseUrl]]){
    const link=el('a',label,'underline');
    link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    if(item.childNodes.length)item.append(' · ');
    item.append(link);
   }
   credits.append(item);
  }
  attribution.append(credits);
  searchRoot.append(attribution);

  let searchRequest=0;
  let searchState={choices:[],status:'idle'};
  // Preserve only data needed to redraw existing results, not promises or callbacks.
  readPlantSearchState=()=>({...searchState,choices:[...searchState.choices]});
  function clearResults(){
   searchRequest++;
   searchState={choices:[],status:'idle'};
   cards.replaceChildren();
   feedback.textContent='';
  }
  query.addEventListener('input',clearResults);
  searchRoot.addEventListener('toolya:plant-created',()=>{
   query.value='';
   delete document.getElementById('plantSpecies')?.dataset.catalogueSelection;
   clearResults();
  },{signal:searchLifecycle.signal});

  function choiceCopy(choice){
   if(choice.local){
    const common=name(choice.local);
    return {common,label:tr(`${common} – Sorte unbekannt`,`${common} – variety unknown`)};
   }
   return {common:choice.common,label:choice.common};
  }
  function renderSearch(){
   cards.replaceChildren();
   for(const choice of searchState.choices){
    const {common,label}=choiceCopy(choice);
    const card=el('li','','plants-result-card');
    btn(card,label,label,()=>{
     useSpecies(choice.scientific,common,choice.source);
     query.value=common;
     clearResults();
     searchState.status='selected';
     // The chosen name is now user data; preserve it exactly across languages.
     searchState.selected={common,local:!!choice.local};
     renderSearch();
    });
    if(choice.detail)card.append(el('p',choice.detail,'plants-scientific'));
    cards.append(card);
   }
   const count=searchState.choices.length;
   switch(searchState.status){
    case 'selected':{
     const {common,local}=searchState.selected;
     const label=local?tr(`${common} – Sorte unbekannt`,`${common} – variety unknown`):common;
     feedback.textContent=tr(`Ausgewählt: ${label}`,`Selected: ${label}`);
     break;
    }
    case 'short':feedback.textContent=tr('Gib mindestens zwei Zeichen ein.','Enter at least two characters.');break;
    case 'pending':feedback.textContent=tr('Katalog wird durchsucht …','Searching catalogue …');break;
    case 'interrupted':feedback.textContent=tr('Katalogsuche unterbrochen. Starte die Suche erneut.','Catalogue search interrupted. Search again.');break;
    case 'error':feedback.textContent=tr('Der erweiterte Katalog ist gerade nicht erreichbar. Du kannst es erneut versuchen.','The extended catalogue is currently unavailable. You can try again.');break;
    case 'done':
     feedback.textContent=count
      ? tr(`${count} Treffer`,`${count} results`)+(searchState.refine?tr(' · Suche für weitere Sorten genauer.',' · Refine your search to find more varieties.'):'')
      : tr('Keine Treffer. Versuche einen kürzeren oder botanischen Namen.','No results. Try a shorter or scientific name.');
     if(!count && document.getElementById('plantManualCare')){
      const term=searchState.term;
      const choice=el('li');
      btn(choice,'Pflanze manuell anlegen','Add plant manually',()=>{
       useSpecies(term,term);
       const manual=document.getElementById('plantManualCare');
       manual.hidden=false;
       manual.open=true;
      });
      cards.append(choice);
     }
     break;
    default:feedback.textContent='';
   }
  }

  form.addEventListener('submit',async event=>{
   event.preventDefault();
   clearResults();
   const token=searchRequest;
   const term=query.value.trim().replace(/\s+/g,' ');
   if(term.length<2){
    searchState.status='short';renderSearch();return;
   }

   const local=searchCarePlants(term);
   const resolved=resolveCarePlant(term);
   if(resolved&&isSearchablePlant(resolved.scientific)&&!local.includes(resolved))local.push(resolved);
   searchState={choices:local.map(p=>({local:{de:p.de,en:p.en},scientific:p.scientific,detail:p.scientific})),status:'pending',term};
   const generic=local.find(p=>[p.de,p.en,p.scientific].some(n=>n.toLowerCase()===term.toLowerCase()));
   renderSearch();
   try{
    const {matches,total}=await searchCatalogue(generic?.scientific??term);
    if(token!==searchRequest||!cards.isConnected)return;
    const displayed=new Set(local.map(p=>name(p).toLowerCase()));
    for(const p of matches){
     if(displayed.has(p.name.toLowerCase()))continue;
     displayed.add(p.name.toLowerCase());
     const scientific=resolveCarePlant(p.scientific)?.scientific===p.scientific
      ? `${p.scientific} (${p.name})` : p.scientific;
     searchState.choices.push({common:p.name,scientific,detail:p.source+' · '+p.license,source:p.source});
    }
    searchState.status='done';searchState.refine=total>matches.length;renderSearch();
   }catch{
    if(token!==searchRequest||!cards.isConnected)return;
    searchState.status='error';renderSearch();
   }
  });
  if(previousSearchState){
   searchState=previousSearchState;
   // The old request belongs to detached nodes. Never claim it is still running.
   if(searchState.status==='pending')searchState.status='interrupted';
   renderSearch();
  }
 }

 const number=i=>i.value.trim()===''?NaN:Number(i.value);
 if(careGroup){
 const care=panel('Individuelle Pflanzenpflege','Individual plant care',careGroup,'plants-care');const careSpecies=select(care,'Pflanzenart','Species',[['','Unbekannt / nicht gelistet','Unknown / not listed'],...searchCarePlants().map(p=>[p.scientific,p.de,p.en])]);const phase=select(care,'Wachstumsphase','Growth stage',[['unknown','Unbekannt','Unknown'],['active','Aktives Wachstum','Active growth'],['seedling','Keimling / Jungpflanze','Seedling / young plant'],['rest','Ruhephase','Dormancy'],['stressed','Gestresst / krank','Stressed / unhealthy']]);const nutrients=select(care,'Nährstoffversorgung','Nutrient availability',[['unknown','Unbekannt','Unknown'],['low','Gering (z. B. ausgelaugtes Substrat)','Low (e.g. depleted potting mix)'],['rich','Gut versorgt / frisch umgetopft','Well supplied / freshly repotted']]);const fed=select(care,'Kürzlich gedüngt?','Recently fertilized?',[['unknown','Unbekannt','Unknown'],['yes','Ja','Yes'],['no','Nein','No']]);const place=select(care,'Standort','Location',[['indoor','Innen','Indoor'],['outdoor','Außen','Outdoor']]);const rain=field(care,'Erwarteter Regen (mm)','Expected rain (mm)','number');const temp=field(care,'Tiefsttemperatur (°C)','Minimum temperature (°C)','number');temp.removeAttribute('min');const maximum=field(care,'Höchsttemperatur (°C)','Maximum temperature (°C)','number');maximum.removeAttribute('min');const container=select(care,'Anbau','Growing method',[['bed','Beet / Boden','Bed / ground'],['pot','Topf / Kübel','Pot / container']]);const soil=select(care,'Bodenfeuchtigkeit','Soil moisture',[['unknown','Unbekannt','Unknown'],['dry','Trocken','Dry'],['wet','Feucht / nass','Moist / wet']]);const careOut=result(care);
 btn(care,'Empfehlung berechnen','Calculate advice',()=>{const advice=individualCare({scientific:careSpecies.value,phase:phase.value,nutrients:nutrients.value,recentFeed:fed.value!=='no',outdoor:place.value==='outdoor',rain:number(rain),temperature:number(temp),maximum:number(maximum),soil:soil.value,container:container.value==='pot'});const warnings=advice.warnings;const labels={wet:tr('Nicht zusätzlich gießen; Staunässe vermeiden.','Avoid additional watering and waterlogging.'),dry:tr('Wasserbedarf prüfen und bei Bedarf gießen; bei Frost vorsichtig sein.','Check water needs and water if appropriate; be cautious in frost.'),frost:tr('Frostschutz prüfen.','Check frost protection.'),rain:tr('Regen abwarten und Boden erneut prüfen.','Wait for rain and recheck soil.'),check:tr('Boden prüfen; Gießplan bleibt unverändert.','Check soil; watering schedule remains unchanged.'),heat:tr('Hitzestress prüfen; bei Bedarf vor starker Mittagssonne schützen.','Check heat stress; protect from intense midday sun if needed.'),container:tr('Topfsubstrat und Ablauf prüfen; Regen erreicht Kübel nicht immer.','Check potting mix and drainage; rain may not reach containers.')};const water={avoid:tr('Nicht gießen; Ablauf prüfen.','Do not water; check drainage.'),checkRootZone:tr('Feuchtigkeit im Wurzelbereich prüfen.','Check moisture in the root zone.'),check:tr('Substrat prüfen.','Check substrate.'),dryThoroughly:tr('Substrat gründlich abtrocknen lassen.','Allow the substrate to dry thoroughly.'),almostDry:tr('Substrat fast austrocknen lassen.','Let the substrate nearly dry out.'),checkSurface:tr('Oberste Substratschicht vor dem Gießen prüfen.','Check the top layer before watering.'),evenMoisture:tr('Gleichmäßige Feuchtigkeit anstreben, keine Staunässe.','Aim for consistent moisture without waterlogging.'),frostCheck:tr('Bei Frost zuerst Schutz und Boden prüfen.','In frost, check protection and soil first.')};const feed={unknown:tr('Bedarf zunächst anhand Boden und Pflanzenzustand klären.','Establish need from soil and plant condition first.'),hold:tr('Vorerst nicht zusätzlich düngen.','Do not add fertilizer for now.'),low:tr('Geringer Zusatzbedarf: nur bei nachgewiesenem Bedarf düngen.','Low supplementary need: feed only when needed.'),moderate:tr('Bei Bedarf geeigneten Dünger nach Etikett verwenden.','If needed, use suitable fertilizer according to its label.'),high:tr('Nährstoffbedarf prüfen; bei Bedarf geeigneten Dünger nach Etikett verwenden.','Check nutrient needs; if needed, use suitable fertilizer according to its label.'),seedling:tr('Jungpflanzensubstrat und geeignete Produkte prüfen; keine pauschale Dosis.','Check seedling compost and suitable products; no generic dose.')};resultText(careOut,'Pflegeempfehlung','Care advice',[advice.known?tr('Artspezifische Orientierung','Species-specific guidance'):tr('Nur allgemeine Orientierung: kein artspezifisches Profil.','General guidance only: no species profile.'),tr('Gießen: ','Watering: ')+water[advice.water],tr('Düngen: ','Feeding: ')+feed[advice.feed],...warnings.filter(k=>['frost','heat','rain','container'].includes(k)).map(k=>labels[k])].join('\n'));});
 const careSource=el('a',tr('Fachliche Orientierung: RHS – Pflanzen düngen','Reference: RHS – feeding plants'),'underline text-xs');careSource.href='https://www.rhs.org.uk/garden-jobs/nutrition-feeding-plants';careSource.target='_blank';careSource.rel='noopener noreferrer';care.append(careSource,el('p',tr('Keine feste Gießmenge oder Düngerdosis. Bedarf und Produktetikett prüfen.','No fixed watering amount or fertilizer dose. Check needs and product label.'),'text-xs'));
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
  btn(manual,'Wetter abrufen','Fetch weather',()=>loadWeather(number(lat),number(lon),++weatherRequest)).dataset.toolyaAuthRequired='';
  weatherActions.dataset.toolyaAuthRequired='';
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
 if(searchForm)searchForm.after(scanner.parentElement);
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
 let completedMatches=null, scanStatus='', cameraNoticeKey='';
 readScannerResultState=()=>{
  const notice=!cameraArea.hidden?'cameraInterrupted':
   cameraNoticeKey==='unavailable'?'unavailable':
   selectedPhoto&&!completedMatches&&scanStatus!=='pending'?'photoDiscarded':cameraNoticeKey;
  return completedMatches||scanStatus||notice||scanner.parentElement.open?{
   matches:completedMatches?.map(match=>({...match}))??null,
   status:scanStatus,
   notice,
   panelOpen:scanner.parentElement.open,
   dialogOpen:dialog.open&&!!dialogBody.querySelector('[data-plant-scan-results]')
  }:null;
 };
 function restoreCameraNotice(key){
  const messages={
   cameraInterrupted:tr('Kamera beim Sprachwechsel geschlossen. Öffne sie erneut oder wähle ein Foto aus.','Camera closed during language change. Open it again or choose a photo.'),
   photoDiscarded:tr('Foto beim Sprachwechsel verworfen. Wähle es erneut aus, um die Bestimmung zu starten.','Photo discarded during language change. Choose it again to start identification.'),
   unavailable:tr('Kamera nicht verfügbar. Nutze die Handykamera oder wähle ein Foto aus.','Camera unavailable. Use the phone camera or choose a photo.')
  };
  if(!Object.hasOwn(messages,key))return;
  cameraNoticeKey=key;
  selectedMessage=messages[key];
  cameraNotice.textContent=selectedMessage;
  if(key==='unavailable')fallback.hidden=false;
 }

 function setPhoto(image,message){
  completedMatches=null;
  scanStatus='';
  cameraNoticeKey='';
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
  cameraNoticeKey='unavailable';
  fallback.hidden=false;
  cameraNotice.textContent=tr('Kamera nicht verfügbar. Nutze die Handykamera oder wähle ein Foto aus.','Camera unavailable. Use the phone camera or choose a photo.');
 }

 async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){
   nativeCamera.click();
   return;
  }
  const request=++cameraRequest;
  cameraNoticeKey='';
  openCamera.disabled=true;
  shutter.disabled=true;
  cameraArea.hidden=false;
  scanButton.hidden=true;
  scanRequest++;
  completedMatches=null;
  scanStatus='';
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
 function showScanStatus(status){
  scanStatus=status;
  const messages={
   invalid:tr('JPEG oder PNG bis 5 MB wählen.','Choose JPEG or PNG up to 5 MB.'),
   consent:tr('Bitte zuerst der Fotoübertragung zustimmen.','Please consent to photo transmission first.'),
   pending:tr('Foto wird vorbereitet und bestimmt …','Preparing and identifying photo …'),
   interrupted:tr('Bestimmung unterbrochen. Wähle für eine neue Bestimmung erneut ein Foto aus und stimme der Übertragung zu.','Identification interrupted. Choose a photo again and consent to transmission for a new identification.'),
   empty:tr('Keine unterstützte Zimmerpflanze erkannt. Versuche ein anderes Foto.','No supported indoor plant found. Try another photo.'),
   quota:tr('Tageskontingent erreicht. Morgen erneut versuchen.','Daily quota reached. Try again tomorrow.'),
   rate:tr('Zu viele Anfragen. Kurz warten.','Too many requests. Try again shortly.'),
   unavailable:tr('Erkennung nicht verfügbar. Manuelle Artwahl bleibt möglich.','Identification unavailable. Manual species selection remains possible.')
  };
  scanOut.textContent=messages[status]||'';
 }
 sources.dataset.toolyaAuthRequired='';
 const scanButton=btn(scanner,'Foto bestimmen','Identify photo',async()=>{
 completedMatches=null;
 const token=++scanRequest;const f=selectedPhoto;if(!f||!['image/jpeg','image/png'].includes(f.type)||f.size>5000000||!f.size){showScanStatus('invalid');return;}
 if(!scanConsent.checked){showScanStatus('consent');return;}
 scanConsent.checked=false;scanButton.disabled=true;showScanStatus('pending');
 try{
 const {preparePlantPhoto}=await import('./plant-photo.mjs?v=20261129-camera');const blob=await preparePlantPhoto(f);
 if(token!==scanRequest||!scanner.isConnected)return;
 const matches=await window.toolyaGardenCloud?.identify(blob,en()?'en':'de');if(token!==scanRequest||!scanner.isConnected)return;
 if(!Array.isArray(matches)||!matches.every(m=>m&&typeof m.name==='string'&&Number.isFinite(m.score)&&m.score>=0&&m.score<=1))throw Error('Unavailable');scanOut.replaceChildren();
 const indoorMatches=matches.filter(match=>isSearchablePlant(match.name));
 if(!indoorMatches.length){showScanStatus('empty');return;}
 scanStatus='';
 completedMatches=indoorMatches.slice(0,5).map(m=>({name:m.name,common:typeof m.common==='string'?m.common:'',score:m.score}));
 renderScannerResults(completedMatches,scanner.parentElement.open);

 }catch(error){if(token===scanRequest&&scanner.isConnected)showScanStatus(error?.code==='provider_limit'?'quota':error?.code==='rate'?'rate':'unavailable');}finally{scanButton.disabled=false;}
 });
 scanner.append(scanOut);
 function scannerCards(target,indoorMatches){
  for(const m of indoorMatches.slice(0,5)){
   const card=el('div','','plants-result-card');
   card.append(el('h3',m.common||m.name),el('p',m.name+' · '+Math.round(m.score*100)+' %'));
   card.append(el('p',tr('In der Suche übernehmen?','Use this result in the search?')));
   btn(card,'In die Suche übernehmen','Use in search',()=>{
    if(!searchForm){useSpecies(m.name,m.common);return;}
    dialog.close();
    scanner.parentElement.open=false;
    searchQuery.value=m.name;
    searchForm.requestSubmit();
    searchQuery.focus();
   });
   target.append(card);
  }
 }
 function renderScannerResults(matches,openResult){
  scanOut.replaceChildren();
  scannerCards(scanOut,matches);
  if(openResult){
   const scanCards=el('div','','plants-result-list');
   scanCards.setAttribute('data-plant-scan-results','');
   scannerCards(scanCards,matches);
   showResult(tr('Vorschläge zur Pflanzenart','Suggested species'),scanCards);
  }
 }
 if(previousScanner){
  completedMatches=previousScanner.matches;
  scanner.parentElement.open=previousScanner.panelOpen;
  if(completedMatches){
   renderScannerResults(completedMatches,previousScanner.dialogOpen);
   selectedMessage=tr('Ergebnisse der letzten Bestimmung. Für eine neue Bestimmung wähle erneut ein Foto aus.','Results from the last identification. Choose a photo again for a new identification.');
   cameraNotice.textContent=selectedMessage;
  }else{
   // A previous request may already have reached the provider. Never replay it.
   // A consent warning must not suggest the discarded photo is still available.
   showScanStatus(previousScanner.status==='pending'?'interrupted':previousScanner.status==='consent'?'invalid':previousScanner.status);
   restoreCameraNotice(previousScanner.notice);
  }
 }
 function openDoctor(plant,previous){
  const content=el('div','','plants-panel-content');
  const symptom=select(content,'Symptom','Symptom',[
   ['yellow','Gelbe Blätter','Yellow leaves'],['brown','Braune Spitzen','Brown tips'],
   ['spots','Flecken','Spots'],['wilt','Welke','Wilting'],['pests','Sichtbare Schädlinge','Visible pests']
  ]);
  if(previous&&['yellow','brown','spots','wilt','pests'].includes(previous.symptom))symptom.value=previous.symptom;
  const output=result(content);
  const actions=el('div','','plants-action-row');
  let stage='initial';
  function renderStage(nextStage){
   stage=nextStage;
   actions.replaceChildren();
   if(stage==='initial'){output.textContent='';return;}
   const labels={
    watering:tr('Wasserversorgung','Watering'),light:tr('Licht','Light'),nutrients:tr('Nährstoffe','Nutrients'),
    humidity:tr('Luftfeuchte','Humidity'),sunburn:tr('Sonnenbrand','Sunburn'),pests:tr('Schädlinge','Pests'),
    fungus:tr('Pilzbefall','Fungal disease'),roots:tr('Wurzeln','Roots'),heat:tr('Hitze','Heat'),
    isolate:tr('Pflanze getrennt stellen','Isolate plant')
   };
   const observation=symptom.selectedOptions[0].textContent;
   const causes=symptomAdvice(symptom.value).map(key=>labels[key]).join(' · ');
   output.textContent=tr('Mögliche Ursachen: ','Possible causes: ')+causes+'\n'+
    tr('Prüfe Blattunterseiten, Erde und Wurzeln.','Inspect leaf undersides, soil and roots.');
   if(stage==='advice'){
    btn(actions,'Beobachtung bestätigen','Confirm observation',()=>renderStage('confirmation'));
   }else if(stage==='confirmation'){
    actions.append(el('p',tr('Ins Tagebuch eintragen?','Add to the diary?')));
    btn(actions,'Ja, ins Tagebuch','Yes, add to diary',()=>{
     dialog.close();
     window.openDiaryModal(plant.id,tr('Beobachtung: ','Observation: ')+observation+'\n'+
      tr('Mögliche Ursachen: ','Possible causes: ')+causes);
    });
    btn(actions,'Nein','No',()=>renderStage('dismissed'));
   }
  }
  btn(content,'Mögliche Ursachen prüfen','Check possible causes',()=>renderStage('advice'));
  symptom.addEventListener('change',()=>renderStage('initial'));
  content.append(actions);
  if(previous&&['advice','confirmation','dismissed'].includes(previous.stage))renderStage(previous.stage);
  showResult(tr('Pflanzendoktor','Plant doctor')+' · '+plant.name,content);
  readDoctorState=()=>({plantId:plant.id,symptom:symptom.value,stage});
 }

 document.getElementById('plantsList')?.addEventListener('click',event=>{
  const button=event.target.closest('button[data-plant-care-action="doctor"]');
  if(!button)return;
  const plant=window.toolyaGardenCloud?.read()?.plants.find(p=>p?.id===Number(button.dataset.plantId));
  if(!plant)return;
  openDoctor(plant);
 },{signal:searchLifecycle.signal});

 // Recreate only the previously open doctor from the current authenticated snapshot.
 // Do not reopen search/photo dialogs, repeat requests, or confirm a diary entry.
 if(previousDoctor){
  const plant=window.toolyaGardenCloud?.read()?.plants?.find(p=>p?.id===previousDoctor.plantId);
  if(plant)openDoctor(plant,previousDoctor);
 }
}
if(root){
 build();
 document.addEventListener('toolya:locale-change',build);
 document.addEventListener('toolya:plants-cloud-reset',build);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlantCamera();});
 window.addEventListener('pagehide',()=>stopPlantCamera());
}
