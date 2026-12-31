import { requireVerifiedUser } from './cloud-auth-gate.mjs';

// Only enable after validating shop receipts, delivery, terms and refund handling.
export const pilot = Object.freeze({enabled:true,
 downloads:['estate','budget','moving','baking','pet-health','plants','car','parking','loans','wishes','meters','housemates'],
 plans:{
  'budget':'5758199db8d747a0976c92b1313dbb61c5298024a2f07e26e50dfcbbaafe68af',
  'moving':'7fd18152b4fe64ba8540a60fe6b5b9e468c135b1616ae8ed7a76b9d1e32a31fe',
  'baking':'20fcc764faafbfb3b91f54edc94f166830824bf6423002d1dcbaf7ac94429abc',
  'pet-health':'84b3d0656a239d2f81f4ad11a53ec20b8348ebbb2712f0bc457069e002cd40f9',
  'plants':'0fce4c11369490681c48361b8e1155d61d3e1751a5a7b43d103f5d00d8f59fa6',
  'car':'6aaf4de74679d5256c4b4fd42796e1cb27235c205c9cd748ff7a4429369fd0e2',
  'parking':'9fe4afb485d555454b0b67d74b5ed2dc22d10fde256682eb4b3b1d3bbfe73bc6',
  'loans':'72c222c0eaf27401eb72652d21a4e2e594c0a673a0bf8377d8104c916dc21475',
  'wishes':'aa21aaa7689d37cbadc1a70c62d97945b1bc6ce3dd928b34d6648c24526c2278',
  'meters':'9c1b49669482ba145c1b7de6605d76f873f43a623829cfcc31058ce2ba052cd0',
  'housemates':'8686f39832280309cedc832d6ae253b049f321360316c9b160e87fd6766b5069',
 },
 zipIntegrity:{
  'estate':{size:3321661,sha256:'9ce87cca035769c204a0d942825eda8907d167551731a101c87b9ec5cb8a84bd'},
  'budget':{size:78737,sha256:'743f3d2f9525d4bea11b740363d3a59d85eb6641ee33289b1171ba57f7767c17'},
  'moving':{size:56222,sha256:'492753d6078c2b20192869b9709698814eeb85459397fb89841adc29cf4b7677'},
  'baking':{size:45051,sha256:'62f8b79f5633e0cc897ca2f330643046843649011c7c4b5d5c648406266e93f7'},
  'pet-health':{size:47250,sha256:'a69b9dceefb03605910a256a1edbdb8800b63dfbf3d7ae64b975fa8ae3727edb'},
  'plants':{size:36284,sha256:'f7e4f18ce7b68259d3b7aa5d1d5c49def2c2279a9db9597b1d28fd83ee6adb14'},
  'car':{size:41139,sha256:'1abf3d3ad7c7c3e5d7a2dd0a1aff5f2fe5337cd6324f25f808fbdc26de43c61a'},
  'parking':{size:36395,sha256:'94bcf20243a5989f3393e3ce8be314064d641c02c4e4dde63c35e7595a1b65c9'},
  'loans':{size:40362,sha256:'6bcea9b89b6c2f82bff6274d6e12984c02780241344bf2b3b14970b9a8cac501'},
  'wishes':{size:36687,sha256:'2b0770d396bfae86ccae1cf82edb752e648783f050e643e31088de994b6f870c'},
  'meters':{size:42925,sha256:'7093a1fcb7b627342c555c3e0330f0434a0e73366e29ebcd16a09007483a223c'},
  'housemates':{size:38894,sha256:'a927c895488710fc873c7c1c703979145bb9c8d47bfa204f1ff75acf43cf8e5d'},
 },
});
const names = {
 estate:['Familienmappe','Family folder'], budget:['Bis zum Zahltag','Until payday'],
 moving:['Kistenübergabe','Box handover'], baking:['Backversuch','Baking trial'],
 'pet-health':['Besuchsübergabe','Visit handover'], plants:['Pflanzenbesuch','Plant visit'],
 car:['Fahrzeugvergleich','Vehicle comparison'], parking:['Rückweg','Return route'],
 loans:['Teilrückgaben','Partial returns'], wishes:['Geschenkbudget','Gift budget'],
 meters:['Rechnungscheck','Bill check'], housemates:['Tauschvorschau','Swap preview'],
};

const benefitCopy={
 estate:['Eine separate Familienmappe hilft, die nächsten Schritte zu ordnen. Notfallzugang und deine vorhandenen Daten bleiben kostenlos.','A separate family folder helps organize next steps. Emergency access and the data you already have stay free.'],
 budget:['Sieh vor einem Kauf, wie viel bis zum nächsten Zahltag übrig bleibt, ohne deine Rücklage anzutasten.','Before buying, see what is left until your next payday without touching your reserve.'],
 moving:['Erstelle eine Helferliste für eine Fahrt oder ein Ziel, ohne Kisteninhalte oder Adressen weiterzugeben.','Make a helper checklist for a trip or destination without sharing box contents or addresses.'],
 baking:['Halte zwei Backversuche nebeneinander und plane, was du beim nächsten Mal gezielt ändern willst.','Compare two baking trials and decide what to change in the next one.'],
 'pet-health':['Stelle ausgewählte Beobachtungen aus deinem Tagebuch für den nächsten Tierarztbesuch zusammen.','Select diary observations to bring to your next vet visit.'],
 plants:['Gib der Urlaubsvertretung nur die ausgewählten Pflanzen und ihre nächsten Gießtermine mit.','Give your plant sitter just the plants you select and their next watering dates.'],
 car:['Vergleiche, wie viel Geld in zwölf Monaten für Reparieren oder Ersetzen abfließt.','Compare how much cash you would spend over twelve months if you repair or replace your car.'],
 parking:['Halte Eingang, Wegmarke und Parkbereich auf einer Karte fest, die auch ohne Internet aufgeht.','Save the entrance, a landmark and the parking zone on a card you can open without internet.'],
 loans:['Halte bei der Rückgabe fest, was zurück ist, was fehlt und was du noch nicht geprüft hast.','At return, note what came back, what is missing and what has not been checked.'],
 wishes:['Prüfe die Preise, die du selbst für deine Geschenke eingibst, gegen dein Budget.','Check the prices you enter for your planned gifts against your budget.'],
 meters:['Vergleiche, was ein neuer Arbeitspreis bei deinem geschätzten Verbrauch ausmacht.','Compare how a new unit rate would change costs at your estimated usage.'],
 housemates:['Sieh dir einen Aufgabentausch an, ohne den gemeinsamen Plan zu ändern.','Preview a task swap without changing the shared plan.'],
};

// Fictional examples only. Never read or send account records for a preview.
const examples={
 estate:['Ordner „Versicherung“ im Flur. Private Notizen bleiben in der geschützten Mappe.','Insurance folder in the hall. Private notes stay in the protected folder.'],
 budget:['480 € frei. Nach einem Kauf für 86 € bleiben 394 €. Bei 500 € fehlen 20 €.','€480 available. Spend €86 and €394 remains. Spend €500 and you’re €20 short.'],
 moving:['Fahrt 2 ins Lager. Die Helfer sehen die Kistennummern, der Inhalt bleibt privat.','Trip 2 to storage. Helpers see box numbers while contents stay private.'],
 'pet-health':['Für die Praxis nur die drei Beobachtungen dieser Woche auswählen.','Select just this week’s three observations for the vet.'],
 baking:['Die Mitte blieb feucht. Beim nächsten Versuch nur die Backzeit ändern und vergleichen.','The centre stayed wet. Change just the baking time and compare the results.'],
 housemates:['Küche gegen Bad tauschen und vorab prüfen, wer wann dran wäre.','Swap the kitchen and bathroom shifts and check who would be on duty.'],
 wishes:['60 € geplant. Zwei Geschenke für 24 € und 29 € lassen noch 7 € übrig.','€60 planned. Two gifts at €24 and €29 leave €7.'],
 meters:['Bei 2.000 kWh kosten 3 Cent mehr pro kWh im Jahr 60 € extra.','At 2,000 kWh, an extra 3 cents per kWh adds €60 a year.'],
 car:['Vergleiche die einmalige Reparatur mit den Zahlungen für den Ersatzwagen im ersten Jahr.','Compare a one-off repair with first-year payments for a replacement car.'],
 plants:['Nur die beiden Balkonpflanzen kommen auf die Urlaubsliste.','Only the two balcony plants go on the holiday list.'],
 loans:['Kamera zurück, Ladekabel fehlt, Stativ noch ungeprüft.','Camera returned, charger missing, tripod still unchecked.'],
 parking:['Eingang West → blauer Aufzug → Ebene B2 → Platz 17.','West entrance → blue lift → level B2 → space 17.'],
};
const tariffs=new Map([[1,5],[6,25],[12,50],[0,100]]);

// Reject obvious wrong or truncated responses before offering a ZIP to the user.
// This is a format sanity check, not a checksum or full archive validation.
async function looksLikeZip(blob){
 if(!(blob instanceof Blob)||blob.size<52)return false;
 const prefix=new Uint8Array(await blob.slice(0,4).arrayBuffer());
 if(prefix[0]!==0x50||prefix[1]!==0x4b||prefix[2]!==3||prefix[3]!==4)return false;
 // The ZIP end record is at least 22 bytes, with up to 65535 comment bytes.
 const tail=new DataView(await blob.slice(-65557).arrayBuffer());
 for(let i=tail.byteLength-22;i>=0;i--){
  if(tail.getUint32(i,true)===0x06054b50&&i+22+tail.getUint16(i+20,true)===tail.byteLength)return true;
 }
 return false;
}

// A release pin binds the delivered bytes to the separately reviewed archive.
function validArchivePin(pin){
 return !!pin&&Number.isSafeInteger(pin.size)&&pin.size>=52&&typeof pin.sha256==='string'&&/^[a-f0-9]{64}$/.test(pin.sha256);
}
async function matchesArchive(blob,pin){
 if(!validArchivePin(pin)||!(blob instanceof Blob)||blob.size!==pin.size||!await looksLikeZip(blob))return false;
 const bytes=await blob.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  x=>x.toString(16).padStart(2,'0')).join('');
 return digest===pin.sha256;
}

// What the pack contains, beyond the free tool. List only what is really delivered.
const offline=['Plan herunterladen und ohne Internet nutzen','Download the plan and use it offline'];
const exportFeature=['Sicherungen und Exporte in allen Tools: PDF, CSV, Kalenderdateien und Drucken','Backups and exports in every tool: PDF, CSV, calendar files and printing'];
const featureCopy={
 estate:[
  ['Fertige Seiten für Notfallblatt, Kontakte und wichtige Unterlagen','Ready-made pages for emergency details, contacts and important documents'],
  ['Am Bildschirm ausfüllen oder leer ausdrucken, auf A4 oder US Letter','Fill in on screen or print blank, on A4 or US Letter'],
  ['Vertrauliche Blätter getrennt von der normalen Mappe','Confidential sheets kept apart from the main folder'],
  ['Alles auf Deutsch und Englisch, auch ohne Internet','Everything in German and English, also offline'],
 ],
 budget:[
  ['Sehen, wie viel bis zum Zahltag wirklich frei ist, ohne deine Rücklage','See what is really free until payday, without your reserve'],
  ['Einen Kauf vorab testen und den niedrigsten Kontostand sehen','Test a purchase first and see your lowest balance'],
  ['Erfahren, ab wann das Geld für den Kauf reichen könnte','Find out when you might be able to afford it'],
  ['Mit deiner Finanzplanung rechnen oder den Plan ohne Internet nutzen','Use your own financial plan, or the separate plan offline'],
 ],
 moving:[
  ['Helferliste für eine Fahrt und einen Zielraum, nur mit Kistennummern','Helper list for one trip and room, showing box numbers only'],
  ['Ankunft Kiste für Kiste prüfen und Fehlleitungen sehen','Check arrivals box by box and spot misrouted ones'],
  ['Persönliches Ankunftsprotokoll zum Herunterladen','A personal arrival record to download'],
  offline,
 ],
 baking:[
  ['Zwei Backversuche nebeneinander vergleichen','Compare two baking trials side by side'],
  ['Genau eine Änderung für den nächsten Versuch auswählen','Pick exactly one change for the next trial'],
  ['Versuchskarte zum Herunterladen und Ausfüllen','A trial card to download and fill in'],
  offline,
 ],
 'pet-health':[
  ['Ausgewählte Tagebucheinträge für den Tierarztbesuch zusammenstellen','Put together selected diary entries for the vet'],
  ['Betreuungsliste für den Urlaub, auch für mehrere Tiere','A care checklist for holidays, also for several pets'],
  ['Aufgaben auf zwei Helfer verteilen','Share the tasks between two helpers'],
  offline,
 ],
 plants:[
  ['Gießliste nur mit den Pflanzen, die du auswählst','A watering list with just the plants you select'],
  ['Getrennte Listen für zwei Helfer','Separate lists for two helpers'],
  ['Geprüft, noch feucht oder gegossen einzeln abhaken','Tick off checked, still moist or watered'],
  offline,
 ],
 car:[
  ['Reparieren und Ersetzen für zwölf Monate gegenüberstellen','Compare repairing and replacing over twelve months'],
  ['Geschätzten Wert beider Autos mitrechnen','Include the estimated value of both cars'],
  ['Sehen, ab welcher Strecke im Monat sich der Wechsel lohnt','See from what monthly distance switching pays off'],
  offline,
 ],
 parking:[
  ['Rückweg vom Eingang zum Auto mit bis zu acht Wegmarken','A way back from the entrance to your car with up to eight landmarks'],
  ['Bis zu drei Fotos direkt an den Wegmarken','Up to three photos placed at the landmarks'],
  ['Karte, die auch ohne Internet und GPS aufgeht','A card that opens without internet or GPS'],
 ],
 loans:[
  ['Teile und Zubehör einzeln prüfen: zurück, fehlt oder noch offen','Check parts and accessories one by one: returned, missing or unchecked'],
  ['Rückgabeliste zum Herunterladen','A return checklist to download'],
  ['Fehlteile beim Umzug wiederfinden und zuordnen','Match missing parts that turn up during a move'],
  offline,
 ],
 wishes:[
  ['Preise und Versand deiner Geschenke gegen dein Budget rechnen','Check gift prices and shipping against your budget'],
  ['Sehen, was für die übrigen Geschenke bleibt','See what is left for the remaining gifts'],
  ['Kosten auf mehrere Personen aufteilen','Split the cost between several people'],
  ['Geschenkplan herunterladen und ohne Internet nutzen','Download the gift plan and use it offline'],
 ],
 meters:[
  ['Neuen Preis mit deinem Verbrauch durchrechnen, auf Wunsch mit Grundpreis','Compare a new rate at your own usage, with standing charges if you like'],
  ['Jahresrechnung mit Grundpreis und bereits gezahltem Betrag schätzen','Estimate your annual bill with standing charges and what you have already paid'],
  ['Erhaltene Rechnung mit deinen Zahlungen vergleichen','Check a bill you received against your payments'],
  offline,
 ],
 housemates:[
  ['Aufgabentausch ausprobieren, ohne den Putzplan zu ändern','Try a task swap without changing the cleaning plan'],
  ['Zeitaufwand pro Tausch und Monat vergleichen','Compare the time per swap and per month'],
  ['Rechnung bei Einzug oder Auszug nach Tagen aufteilen','Split a bill by days when someone moves in or out'],
  offline,
 ],
};
const hintCopy={
 estate:['Fertige Seiten für Notfallblatt, Kontakte und Unterlagen zum Ausfüllen und Ausdrucken.','Ready-made pages for emergency details, contacts and documents to fill in and print.'],
 budget:['Teste vor einem Kauf, ob dein Geld bis zum nächsten Zahltag reicht.','Test before you buy whether your money lasts until your next payday.'],
 moving:['Gib Helfern eine Liste nur mit Kistennummern und prüfe die Ankunft Kiste für Kiste.','Give helpers a list with box numbers only and check arrivals box by box.'],
 baking:['Vergleiche zwei Backversuche und plane gezielt den nächsten.','Compare two baking trials and plan the next one with care.'],
 'pet-health':['Stelle Einträge für den Tierarzt zusammen oder erstelle eine Liste für die Urlaubsbetreuung.','Put together entries for the vet or make a checklist for a pet sitter.'],
 plants:['Gib deiner Urlaubsvertretung eine Gießliste mit genau den richtigen Pflanzen.','Give your plant sitter a watering list with just the right plants.'],
 car:['Reparieren oder ersetzen? Stelle die Kosten für zwölf Monate gegenüber.','Repair or replace? Compare the costs over twelve months.'],
 parking:['Halte den Rückweg mit Wegmarken und Fotos fest, auch ohne Internet.','Save the way back with landmarks and photos, even without internet.'],
 loans:['Prüfe bei der Rückgabe jedes Teil einzeln und halte fest, was fehlt.','Check every part at return and note what is missing.'],
 wishes:['Rechne Preise und Versand deiner Geschenke gegen dein Budget.','Check gift prices and shipping against your budget.'],
 meters:['Rechne einen neuen Preis mit deinem Verbrauch durch und vergleiche deine Rechnung mit deinen Zahlungen.','Compare a new rate at your own usage and check your bill against your payments.'],
 housemates:['Probiere einen Aufgabentausch aus oder teile eine Rechnung bei Einzug und Auszug nach Tagen auf.','Try a task swap or split a bill by days when someone moves in or out.'],
};

// One quiet pointer inside the free tool. It never covers, blocks or changes a free feature.
export function mountPassHint(host, tool, language, config=pilot) {
 if(!host||!config.enabled||!Object.hasOwn(hintCopy,tool)||!config.downloads.includes(tool))return;
 if(host.passHint){host.passHint.render();return;}
 let active,shown='',account;
 // Newcomers see their empty tool first: wait until the page shows own entries.
 const needs=host.dataset.premiumHint,root=needs&&document.querySelector(needs.split(' ')[0]);
 const render=()=>{
  if(active===undefined)return;
  const hide=Boolean(needs)&&!document.querySelector(needs);
  if(host.hidden!==hide)host.hidden=hide;
  const en=language()==='en',key=en+'|'+active;
  if(key===shown)return;
  shown=key;
  const create=(tag,name,text='')=>{const el=document.createElement(tag);el.className=name;el.textContent=text;return el;};
  const title=create('p','ty-pass-hint-title');
  if(!active){const lock=create('span','','🔒 ');lock.setAttribute('aria-hidden','true');title.append(lock);}
  title.append(create('strong','',names[tool][Number(en)]),create('span','ty-pass-hint-tag','Premium'));
  const open=create('button','ty-pass-hint-open',active?(en?'Open':'Öffnen'):(en?'View':'Ansehen'));
  open.type='button';
  open.setAttribute('aria-label',names[tool][Number(en)]+': '+open.textContent);
  open.onclick=()=>openPanel();
  host.className='ty-pass-hint';host.replaceChildren(title,create('p','',hintCopy[tool][Number(en)]),open);
 };
 const openPanel=()=>{
  const group=document.querySelector('[data-pass]');
  if(!group)return;
  if(!group.getClientRects().length)document.querySelector('.ty-tool-hero-settings,#settingsBtn,.b3-settings-trigger,.toolya-settings-trigger')?.click();
  group.open=true;
  const heading=group.querySelector('summary');
  heading.focus({preventScroll:true});
  // The panel grows while the account and offers load. Keep it in place until then,
  // but hand over at once when the person scrolls, taps or types.
  let target=group;
  const reveal=()=>target.scrollIntoView({block:'start'});
  const grow=new ResizeObserver(reveal),inputs=['wheel','touchstart','pointerdown','keydown'];
  const release=()=>{grow.disconnect();clearTimeout(limit);for(const name of inputs)removeEventListener(name,release,true);};
  const limit=setTimeout(release,4000);
  requestAnimationFrame(()=>{for(const name of inputs)addEventListener(name,release,{capture:true,passive:true});});
  grow.observe(group);
  if(!active)return;
  // Owners go straight to the feature as soon as the panel has verified the pass.
  const start=()=>{const feature=group.querySelector('[data-premium-feature]');if(!feature)return false;target=feature;feature.click();reveal();return true;};
  if(start())return;
  const watch=new MutationObserver(()=>{if(start())watch.disconnect();});
  watch.observe(group,{childList:true,subtree:true});setTimeout(()=>watch.disconnect(),10000);
 };
 const set=next=>{active=next;render();};
 host.passHint={render};
 if(root)new MutationObserver(render).observe(root,{childList:true});
 document.addEventListener('toolya:premium-state',event=>set(event.detail===true));
 try{
  const client=window.toolyaAuth.get();
  client.auth.onAuthStateChange((event,session)=>{
   const id=session?.user?.id||null;
   if(id===account)return;
   account=id;
   if(!id){set(false);return;}
   // The client must not be called from inside its own auth callback.
   setTimeout(async()=>{
    let next=false;
    try{const {data,error}=await client.rpc('toolya_my_pass');next=!error&&data?.active===true;}catch{/* Show the neutral pointer. */}
    if(account===id)set(next);
   },0);
  });
 }catch{set(false);}
}

export function mountPass(surface, tool, language, config=pilot) {
 if(!config.enabled || !Object.hasOwn(names,tool))return;
 const mounted=surface.querySelector('[data-pass]');
 if(mounted){mounted.dispatchEvent(new Event('toolya:premium-locale-change'));return;}
 const create=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 if(!document.getElementById('toolya-premium-styles')){
  const sheet=create('link');sheet.id='toolya-premium-styles';sheet.rel='stylesheet';
  sheet.href=new URL('./premium.css',import.meta.url).href;document.head.append(sheet);
 }
 const group=create('details');group.dataset.pass='';group.className='ty-settings-group ty-premium-group';
 const panel=create('div');panel.className='ty-settings-content';
 const heading=create('summary','Toolya Premium');group.append(heading,panel);
 surface.append(group);
 let generation=0,subscription,viewer,renderedLocale,localeNotice;
 const setPending=(button,pending)=>{
  button.disabled=pending;
  if(pending)button.dataset.premiumActionPending='';
  else delete button.dataset.premiumActionPending;
 };
 const pendingAction=()=>Boolean(panel.querySelector('[data-premium-action-pending]'));
 const hasPanelFocus=()=>panel.contains(document.activeElement)||!!viewer?.contains(document.activeElement);
 function reset(restoreFocus=hasPanelFocus()){
   if(viewer){viewer.close();viewer.remove();viewer=null;}
   generation++;panel.replaceChildren();subscription?.unsubscribe();subscription=null;localeNotice=null;
   // Removing a focused field/plan must not strand keyboard users at the
   // document body. Never take focus from an independent Basic control.
   if(restoreFocus&&group.isConnected)heading.focus({preventScroll:true});
 }
 function closeForAccountChange(){
   const restoreFocus=hasPanelFocus();
   group.open=false;reset(restoreFocus);
 }
 // A locale refresh from the existing platform must not silently erase a
 // running rehearsal, a personal preview, a typed code or an in-flight action.
 group.addEventListener('toolya:premium-locale-change',()=>{
  const next=language()==='en'?'en':'de';
  if(!group.open||!renderedLocale||next===renderedLocale){localeNotice?.remove();localeNotice=null;return;}
  if(localeNotice)return;
  const hasDraft=viewer||panel.querySelector('[data-premium-preview]:not(:empty),.ty-pass-practice[open]')||pendingAction()||
   [...panel.querySelectorAll('input,textarea')].some(input=>input.type==='checkbox'?input.checked:input.value.trim());
  if(!hasDraft){void group.ontoggle();return;}
  const en=next==='en';
  localeNotice=create('div');localeNotice.className='ty-pass-locale-notice';
  const explain=create('p',en?'Your current Premium inputs are still in the previous language. Save or finish them before switching.':'Deine aktuellen Premium-Eingaben sind noch in der bisherigen Sprache. Sichere oder beende sie vor dem Sprachwechsel.');
  explain.setAttribute('role','status');
  const apply=create('button',en?'Switch language and reset Premium inputs':'Sprache wechseln und Premium-Eingaben zurücksetzen');apply.type='button';
  apply.onclick=()=>{
   if(pendingAction()){
    explain.textContent=en?'Wait for the current Premium action to finish before switching languages.':'Warte, bis die laufende Premium-Aktion beendet ist, bevor du die Sprache wechselst.';
    return;
   }
   void group.ontoggle();
  };
  localeNotice.append(explain,apply);panel.prepend(localeNotice);
 });
 group.ontoggle=async()=>{
  reset();
  if(!group.open)return;
  const n=generation;
  const currentGeneration=()=>n===generation&&group.open&&group.isConnected;
  const en=language()==='en',t=(de,eng)=>en?eng:de;
  renderedLocale=en?'en':'de';
  const status=create('p',t('Konto wird geprüft …','Checking account…'));
  status.setAttribute('role','status');panel.append(status);
  const unavailable=t('Prüfung nicht möglich. Basic bleibt verfügbar.','Cannot verify access. Basic remains available.');
  try {
   const client=window.toolyaAuth.get();
   // Observe identity changes before the first asynchronous account check.
   // An account switch can otherwise occur before the subscription exists.
   let observedId, verifiedId;
   const nextSubscription=client.auth.onAuthStateChange((event,session)=>{
     if(n!==generation)return;
     const id=session?.user?.id;
     // A guest's initial null session is not an account switch; getUser
     // below will report the unavailable state without hiding Basic.
     if(event==='INITIAL_SESSION' && !id && observedId===undefined && !verifiedId){
      observedId=null;return;
     }
     if(!id || event==='SIGNED_OUT' || (observedId!==undefined&&id!==observedId) ||
        (verifiedId&&id!==verifiedId)){
      closeForAccountChange();
      return;
     }
     observedId=id;
   }).data.subscription;
   if(!currentGeneration()){nextSubscription?.unsubscribe();return;}
   subscription=nextSubscription;
   if(window.toolyaTrial?.active){
    status.textContent=t('Premium gehört zu einem Toolya-Konto.','Premium belongs to a Toolya account.');
    const list=create('ul');list.className='ty-pass-features';
    for(const feature of [exportFeature,...(featureCopy[tool]||[])])list.append(create('li',feature[Number(en)]));
    const join=create('button',t('Anmelden oder registrieren','Sign in or register'));join.type='button';
    join.onclick=()=>window.toolyaGuestAccess?.open();
    panel.append(create('small',t('Das ist enthalten','What you get')),list,join);
    return;
   }
   const user=await requireVerifiedUser(client);
   if(!currentGeneration())return;
   if(!user.email_confirmed_at)throw Error();
   if(observedId!==undefined&&observedId!==user.id){closeForAccountChange();return;}
   verifiedId=user.id;
   const {data:pass,error}=await client.rpc('toolya_my_pass');
   if(!currentGeneration())return;
   if(error||typeof pass?.active!=='boolean')throw Error();
   document.dispatchEvent(new CustomEvent('toolya:premium-state',{detail:pass.active}));
   status.textContent=pass.active?(pass.lifetime?t('Dauerzugang','Lifetime access'):
     t('Aktiv bis ','Active until ')+new Date(pass.until).toLocaleString(en?'en-GB':'de-DE')):'Basic';
   if(pass.until&&Number.isFinite(Date.parse(pass.until))){
    const end=Date.parse(pass.until);
    if(!pass.active){
     panel.append(create('p',t('Premium ist abgelaufen. Deine Daten und Basic bleiben verfügbar.','Premium has expired. Your data and Basic remain available.')));
    }else if(!pass.lifetime&&end>Date.now()){
     const remaining=Math.ceil((end-Date.now())/86400000);
     panel.append(create('p',remaining===1?t('Noch höchstens 24 Stunden','Up to 24 hours left'):
       t('Noch rund '+remaining+' Tage','About '+remaining+' days left')));
    }
   }
   const files=[...new Set([tool,...config.downloads])].filter(x=>config.downloads.includes(x)&&Object.hasOwn(names,x));
   if(!pass.active&&config.downloads.includes(tool)){
    const benefit=create('p',benefitCopy[tool][Number(en)]);
    benefit.className='ty-premium-benefit';
    const preview=create('section');
    preview.className='ty-pass-example';
    preview.append(create('strong',names[tool][Number(en)]),benefit);
    if(featureCopy[tool]){
     const list=create('ul');list.className='ty-pass-features';
     for(const feature of [exportFeature,...featureCopy[tool]])list.append(create('li',feature[Number(en)]));
     benefit.replaceWith(create('small',t('Das ist enthalten','What you get')),list);
    }
    preview.append(create('small',t('Beispiel','Example')),create('p',examples[tool][Number(en)]));
    if(featureCopy[tool])preview.append(create('p',t('Ein Pass gilt für alle zwölf Werkzeuge.','One pass covers all twelve tools.')));
    panel.append(preview);
   }
   const library=create('details');
   library.className='ty-pass-library';
   const others=files.filter(id=>id!==tool);
   if(others.length){
    library.append(create('summary',pass.active?t('Weitere Downloads','More downloads'):
      t('Was ist noch enthalten?','What else is included?')),
      create('p',t('Ein Zugang für alle hier aufgeführten Pakete.','One pass covers all the packs listed here.')));
    if(!pass.active){
     for(const id of others){
      const entry=create('details');
      entry.append(create('summary',names[id][Number(en)]),create('p',benefitCopy[id][Number(en)]),
       create('p',t('Beispiel · ','Example · ')+examples[id][Number(en)]));
      library.append(entry);
     }
     panel.append(library);
    }
   }
   const message=create('p');message.setAttribute('role','status');
   if(pass.active){
    // Only reviewed, pinned offline plans can run. Never grant access to the parent origin.
    const expected=config.plans?.[tool];
    if(tool!=='estate' && typeof expected==='string' && /^[a-f0-9]{64}$/.test(expected)){
     const open=create('button',names[tool][Number(en)]+t(' öffnen',' · Open'));
     open.type='button';
     const planButtons=[open];
     let planPending=false;
     const launch=async(button,usePlanning=false)=>{
      if(planPending||viewer)return;
      planPending=true;
      for(const control of planButtons)setPending(control,true);
      message.textContent='';
      try{
       const {data,error}=await client.functions.invoke('premium-download',{body:{tool,format:'html'}});
       if(error || !(data instanceof Blob) || !data.size || data.size>2000000)throw Error();
       const bytes=await data.arrayBuffer();
       const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
         x=>x.toString(16).padStart(2,'0')).join('');
       if(hash!==expected)throw Error();
       if(!currentGeneration() || viewer)return;
       const dialog=create('dialog'),frame=create('iframe'),bar=create('div');
       dialog.setAttribute('aria-label',names[tool][Number(en)]);
       dialog.style.cssText='box-sizing:border-box;width:100%;height:100%;max-width:100%;max-height:100dvh;padding:0;border:0;background:#0b1021;color:white;display:flex;flex-direction:column';
       bar.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px';
       const close=create('button',t('Zurück','Back')),cancel=create('button',t('Weiterarbeiten','Keep editing'));
       const note=create('span',t('Vor dem Schließen sichern','Save before closing'));
       cancel.hidden=true;close.type=cancel.type='button';
       for(const control of [close,cancel])control.style.cssText='min-height:44px;background:#1a3051;border:1px solid #6791b4;color:white;border-radius:10px;padding:8px 12px;font:inherit';
       cancel.onclick=()=>{cancel.hidden=true;close.textContent=t('Zurück','Back');close.focus()};
       close.onclick=()=>{
        if(cancel.hidden){cancel.hidden=false;close.textContent=t('Plan schließen','Close plan');cancel.focus();return}
        dialog.close();dialog.remove();viewer=null;button.focus();
       };
       dialog.oncancel=e=>{e.preventDefault();if(cancel.hidden)close.click();else cancel.click()};
       frame.title=names[tool][Number(en)];
       frame.style.cssText='border:0;width:100%;flex:1;min-height:0';
       frame.setAttribute('sandbox','allow-scripts allow-downloads allow-modals');
       frame.referrerPolicy='no-referrer';
       const html=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
       if(usePlanning){
        const local=create('div');
        dialog.append(bar,local);bar.append(close,cancel,note);document.body.append(dialog);
        note.textContent=t('Vorschau · keine Speicherung','Preview · nothing saved');
        viewer=dialog;
        dialog.addEventListener('close',()=>{dialog.remove();if(viewer===dialog)viewer=null},{once:true});
        dialog.showModal();
        await window.toolyaBudgetPlanning.showPayday(local,user.id,en);
        return;
       }
       frame.srcdoc=en?html.replace('</body>', `<script>if(document.documentElement.lang==='de')document.getElementById('lang')?.click()</script></body>`):html;
       bar.append(close,cancel,note);dialog.append(bar,frame);document.body.append(dialog);
       // Browsers may close a dialog on repeated Escape without a cancellable
       // event. Keep the unsaved plan and its modal protection until confirmed.
       dialog.addEventListener('close',()=>{if(viewer===dialog&&dialog.isConnected){dialog.showModal();(cancel.hidden?close:cancel).focus();}});
       viewer=dialog;dialog.showModal();
      }catch{
       if(!currentGeneration())return;
       viewer?.close();viewer?.remove();viewer=null;
       message.textContent=files.includes(tool)?
        t('Plan kann nicht geöffnet werden. Bitte versuche den Download oder öffne den Plan erneut.','Unable to open the plan. Try the download or open the plan again.'):
        t('Plan kann nicht geöffnet werden. Bitte erneut versuchen.','Unable to open the plan. Please try again.');
      }
      finally{
       planPending=false;
       for(const control of planButtons)setPending(control,false);
      }
     };
     open.onclick=()=>launch(open);
     if(tool==='budget'&&typeof window.toolyaBudgetPlanning?.showPayday==='function'){
      const personal=create('button',t('Mit meiner Finanzplanung rechnen','Use my financial plan'));
      personal.type='button';personal.dataset.premiumFeature='';
      personal.onclick=()=>launch(personal,true);
      planButtons.push(personal);panel.append(personal);
      open.textContent=t('Separaten Plan mit Beispiel öffnen','Open standalone plan with example');
     }
     panel.append(open);
    }
    const ownerPreview=tool==='moving'?
     {snapshot:window.toolyaMovingPremiumSnapshot,title:t('Helferliste aus meinem Umzug','Helper list from my move'),
      unavailable:t('Öffne zuerst deinen aktiven Umzug und prüfe deinen Premium-Zugang.','Open your active move and verify your Premium access first.'),
      load:async()=>(await import('../../tools/moving/moving-helper-sheet.mjs')).mountMovingHelperSheet}:
     tool==='pet-health'?
     {snapshot:window.toolyaPetPremiumSnapshot,title:t('Besuchsübersicht aus meinem Tagebuch','Visit summary from my diary'),
      unavailable:t('Öffne zuerst dein Tiergesundheitstagebuch und prüfe deinen Premium-Zugang.','Open your pet health diary and verify your Premium access first.'),
      load:async()=>(await import('../../tools/pet-health/visit-summary.mjs')).mountVisitSummary}:
     tool==='baking'?
     {snapshot:window.toolyaBakingPremiumSnapshot,title:t('Nächsten Backversuch planen','Plan the next baking trial'),
      unavailable:t('Öffne zuerst Backstudio und prüfe deinen Premium-Zugang.','Open Baking Studio and verify your Premium access first.'),
      load:async()=>(await import('../../tools/baking/trial-card.mjs')).mountTrialCard}:
     tool==='housemates'?
     {snapshot:window.toolyaHousematesPremiumSnapshot,title:t('Aufgabentausch ausprobieren','Preview a task swap'),
      unavailable:t('Öffne zuerst eine kontogeschützte WG und prüfe deinen Premium-Zugang.','Open an account-protected household and verify your Premium access first.'),
      load:async()=>(await import('../../tools/housemates/swap-preview.mjs')).mountSwapPreview}:
     tool==='wishes'?
     {snapshot:window.toolyaWishesPremiumSnapshot,title:t('Geschenkbudget prüfen','Check a gift budget'),
      unavailable:t('Öffne zuerst eine eigene Wunschliste und prüfe deinen Premium-Zugang.','Open one of your wishlists and verify your Premium access first.'),
      load:async()=>(await import('../../tools/wishes/budget-preview.mjs')).mountDirectoryGiftBudget}:
     tool==='meters'?
     {snapshot:window.toolyaMetersPremiumSnapshot,title:t('Preisänderung durchrechnen','Compare a price change'),
      unavailable:t('Öffne zuerst deine Zählerstände und prüfe deinen Premium-Zugang.','Open your meter readings and verify your Premium access first.'),
      load:async()=>(await import('../../tools/meters/tariff-preview.mjs')).mountTariffPreview}:
     tool==='car'?
     {snapshot:window.toolyaCarPremiumSnapshot,title:t('Reparieren oder ersetzen?','Repair or replace?'),
      unavailable:t('Öffne zuerst deine Autokosten und prüfe deinen Premium-Zugang.','Open your vehicle costs and verify your Premium access first.'),
      load:async()=>(await import('../../tools/car/repair-preview.mjs')).mountRepairPreview}:
     tool==='plants'?
     {snapshot:window.toolyaPlantsPremiumSnapshot,title:t('Gießliste für die Vertretung','Watering checklist for a sitter'),
      unavailable:t('Öffne zuerst deinen Gießplan und prüfe deinen Premium-Zugang.','Open your watering plan and verify your Premium access first.'),
      load:async()=>(await import('../../tools/plants/sitter-sheet.mjs')).mountSitterSheet}:
     tool==='loans'?
     {snapshot:window.toolyaLoansPremiumSnapshot,title:t('Teilrückgabe prüfen','Check a partial return'),
      unavailable:t('Öffne zuerst deine Leihliste und prüfe deinen Premium-Zugang.','Open your loan list and verify your Premium access first.'),
      load:async()=>(await import('../../tools/loans/partial-return.mjs')).mountPartialReturn}:
     tool==='parking'?
     {snapshot:window.toolyaParkingPremiumSnapshot,title:t('Rückweg ohne GPS festhalten','Save a return route without GPS'),
      unavailable:t('Öffne zuerst deinen Parkplatz-Merker und prüfe deinen Premium-Zugang.','Open your parking tracker and verify your Premium access first.'),
      load:async()=>(await import('../../tools/parking/route-card.mjs')).mountRouteCard}:null;
    if(ownerPreview&&config.downloads.includes(tool)&&typeof ownerPreview.snapshot==='function'){
     const previews=[ownerPreview];
     if(tool==='pet-health')previews.push({...ownerPreview,title:t('Betreuung für den Urlaub','Prepare a pet sitter checklist'),
      load:async()=>(await import('../../tools/pet-health/care-handover.mjs')).mountCareHandover});
     if(tool==='housemates')previews.push({...ownerPreview,title:t('Rechnung nach Ein- und Auszug aufteilen','Split a bill when roommates move'),
      load:async()=>(await import('../../tools/housemates/month-share.mjs')).mountMonthShare});
     const local=create('div');
     local.dataset.premiumPreview='';
     let previewRequest=0;
     for(const preview of previews){
      const open=create('button',preview.title);
      open.type='button';
      if(preview===previews[0])open.dataset.premiumFeature='';
      panel.append(open);
      open.onclick=async()=>{
       const request=++previewRequest;
       const pending=()=>currentGeneration()&&request===previewRequest&&local.isConnected;
       const current=()=>pending()&&preview.snapshot(user.id);
       setPending(open,true);
       local.replaceChildren();
       try{
        const {data:latest,error}=await client.rpc('toolya_my_pass');
        if(error||latest?.active!==true||!current())throw Error();
        const mount=await preview.load();
        const live=current();
        if(!live)return;
        mount(local,live,en,current);
       }catch{if(pending())local.textContent=preview.unavailable;}
       finally{setPending(open,false);}
      };
     }
     panel.append(local);
    }
    for(const id of files){
     const download=create('button',names[id][Number(en)]+' · ZIP');download.type='button';
     const feedback=create('p');feedback.setAttribute('role','status');
     const report=text=>{feedback.textContent=names[id][Number(en)]+': '+text;};
     download.onclick=async()=>{
       if(download.disabled)return;
       setPending(download,true);report(t('Lade Datei …','Fetching file…'));
       try{
         const pin=config.zipIntegrity?.[id];
         if(!validArchivePin(pin))throw Error();
         const {data,error}=await client.functions.invoke('premium-download',{body:{tool:id}});
         if(!currentGeneration())return;
         if(error || !await matchesArchive(data,pin))throw Error();
         if(!currentGeneration())return;
         const a=create('a');a.download='Toolya-'+id+'.zip';a.href=URL.createObjectURL(data);
         a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
         report(t('Downloadordner prüfen.','Check your Downloads folder.'));
       }catch{if(currentGeneration())report(t('Download nicht verfügbar. Bitte erneut versuchen.','Download unavailable. Please try again.'))}
       finally{setPending(download,false)}
     };
     if(id===tool)panel.append(download,feedback);
     else{
      const entry=create('section');
      entry.append(download,feedback,create('p',benefitCopy[id][Number(en)]));
      library.append(entry);
     }
    }
    if(others.length)panel.append(library);
   }
   if(tool==='estate'&&config.downloads.includes(tool)){
    const practice=create('details'),body=create('div');
    practice.className='ty-pass-practice';
    practice.append(create('summary',t('Kostenlose Übergabeprobe zu zweit','Free two-person handover rehearsal')),body);
    practice.ontoggle=async()=>{
     if(!practice.open||body.childElementCount)return;
     try{
      const {mountPractice}=await import('../../tools/estate/folder-practice.mjs');
      if(currentGeneration()&&practice.open&&practice.isConnected)mountPractice(body,en);
     }catch{body.textContent=t('Probe nicht verfügbar.','Rehearsal unavailable.')}
    };
    panel.append(practice);
   }
   if(!pass.lifetime){
    const renderOffers=async target=>{
     const result=await client.functions.invoke('premium-claim',{body:{action:'status'}});
     if(!currentGeneration())return;
     const state=result.data?.state;
     if(result.error || !['none','pending','sent','delivery_failed','review'].includes(state)){
      target.append(create('p',t('Kaufstatus unklar. Bitte nicht erneut bezahlen.','Purchase status unavailable. Please do not pay again.')));
     }else if(state==='delivery_failed'){
      target.append(create('p',t('Der Code konnte nicht zugestellt werden. Fordere 10 Minuten nach der letzten Anfrage einen neuen an. Bitte nicht erneut bezahlen.','Code delivery failed. Request a new code 10 minutes after your last request. Please do not pay again.')));
     }else if(state==='review'){
      target.append(create('p',t('Ein Kauf muss geprüft werden. Bitte kontaktiere den Support und kaufe nicht erneut.','A purchase needs review. Contact support and do not purchase again.')));
     }else if(state!=='none'){
      target.append(create('p',state==='sent'?
       t('Code angefordert. Prüfe deinen Posteingang.','Code requested. Check your inbox.'):
       t('Kauf gefunden. Fordere deinen Code an.','Purchase found. Request your code.')));
     }else if(Array.isArray(result.data.products)){
      const offers=create('div');
      offers.className='ty-pass-offers';
      const seen=new Set();
      let leaving=false;
      for(const {url,months,price} of result.data.products){
       if(!/^https:\/\/ko-fi\.com\/s\/[a-zA-Z0-9_-]{1,80}$/.test(url) ||
          !tariffs.has(months)||tariffs.get(months)!==price||seen.has(months))continue;
       seen.add(months);
       const duration=months===0?t('Dauerzugang','Lifetime access'):
        months===1?t('1 Monat','1 month'):months+t(' Monate',' months');
       const a=create('a',duration+' · '+price+' €');
       a.href=url;a.target='_blank';a.rel='noopener noreferrer';
       a.onclick=event=>{
        if(leaving){event.preventDefault();return;}
        leaving=true;
        setTimeout(()=>offers.replaceChildren(create('p',t('Ko-fi geöffnet. Nach dem Kauf hier den Code anfordern.','Ko-fi opened. Return here for your code after purchase.'))),0);
       };
       const row=create('p');row.append(a);offers.append(row);
      }
      if(offers.childElementCount){
       target.append(create('strong',t('Laufzeit bei Ko-fi wählen','Choose a term on Ko-fi')),
        create('p',t('Einmalzahlung ohne automatische Verlängerung. Verwende bei Ko-fi dieselbe E-Mail-Adresse wie hier.','One payment, no automatic renewal. Use the same email address at Ko-fi as here.')),offers);
       const terms=create('a',t('Kaufbedingungen und Widerruf','Terms and right of withdrawal'));
       terms.href=t('/premium-terms.html','/en/premium-terms.html');terms.target='_blank';terms.rel='noopener';
       const termsRow=create('p');termsRow.append(terms);target.append(termsRow);
      }
     }
     if(!target.childElementCount&&pass.active)
      target.append(create('p',t('Aktuell ist keine Verlängerung verfügbar.','Renewal is not available right now.')));
    };
    if(!pass.active){
     await renderOffers(panel);
     if(!currentGeneration())return;
    }else{
     const renew=create('button',t('Laufzeit verlängern','Extend access'));renew.type='button';
     const renewal=create('div');
     renewal.setAttribute('aria-live','polite');
     panel.append(renew,renewal);
     renew.onclick=async()=>{
      setPending(renew,true);
      renewal.replaceChildren();
      try{await renderOffers(renewal);}
      catch{if(currentGeneration())renewal.textContent=t('Kaufstatus unklar. Bitte nicht erneut bezahlen.','Purchase status unavailable. Please do not pay again.');}
      finally{setPending(renew,false);}
     };
    }
    const help=create('details');
    help.className='ty-pass-help';
    help.append(create('summary',t('Andere Kaufadresse oder kein Code?','Different email or missing code?')),
      create('p',t('Prüfe den Spamordner. Nutze das Konto mit deiner Kaufadresse. Bei einer anderen Adresse oder nach sieben Tagen kontaktiere Toolya über info@toolya.app. Teile keinen Code und kaufe nicht erneut.','Check spam. Use the account matching your purchase email. For a different address or after seven days, contact Toolya at info@toolya.app. Never share a code or pay again.')));
    const info=create('p',t('Schon gekauft? Verwende das bestätigte Toolya-Konto mit deiner Kaufadresse. Ein Code gilt 10 Minuten.','Already purchased? Use the verified Toolya account matching your purchase email. Codes expire in 10 minutes.'));
    const request=create('button',t('Code per E-Mail anfordern','Email me a code'));request.type='button';
    request.onclick=async()=>{
      setPending(request,true);
      try{
        const {error}=await client.functions.invoke('premium-claim',{body:{action:'request'}});
        if(!currentGeneration())return;
        if(error)throw Error();
        message.textContent=t('Bei passendem Kauf erhältst du einen Code. Prüfe auch den Spamordner. Nach 10 Minuten kannst du erneut anfordern.','If the purchase matches, a code will arrive by email. Check spam too. Retry after 10 minutes.');
        input.focus();
      }catch{if(currentGeneration())message.textContent=t('Versand unklar. Versuche es in 10 Minuten erneut. Bitte nicht erneut bezahlen.','Delivery uncertain. Retry in 10 minutes. Please do not pay again.')}
      finally{setPending(request,false)}
    };
    const label=create('label',t('Einmalcode aus der E-Mail','One-time code from email'));
    const input=create('input');input.type='text';input.maxLength=12;input.autocomplete='one-time-code';input.spellcheck=false;input.autocapitalize='none';label.append(input);
    // The server refuses to link a purchase without this explicit choice.
    const agreement=create('label'),agree=create('input');agree.type='checkbox';
    agreement.className='ty-pass-consent';
    agreement.append(agree,create('span',t('Ich stimme ausdrücklich zu, dass Toolya sofort mit der Freischaltung beginnt. Mir ist bekannt: Damit erlischt mein Widerrufsrecht, soweit das Gesetz dies vorsieht.','I expressly agree that Toolya starts my access right away. I understand that I then lose my right of withdrawal where the law provides for this.')));
    const claim=create('button',t('Kauf diesem Konto zuordnen','Link purchase to this account'));claim.type='button';
    claim.onclick=async()=>{
      if(!agree.checked){message.textContent=t('Bitte stimme zuerst der sofortigen Freischaltung zu.','Please agree to immediate access first.');agree.focus();return;}
      setPending(claim,true);
      try{
        const code=input.value.trim();input.value='';
        if(!/^[a-f0-9]{12}$/i.test(code))throw Error();
        const {data,error}=await client.functions.invoke('premium-claim',{body:{action:'confirm',code,consent:true}});
        if(!currentGeneration())return;
        if(error||data?.claimed!==true)throw Error();
        await group.ontoggle();
      }catch{if(currentGeneration())message.textContent=t('Noch nicht zugeordnet. Prüfe Code und Kaufadresse. Bei Problemen bitte den Support kontaktieren. Bitte nicht erneut kaufen.','Not linked yet. Check your code and purchase email. Contact support if needed. Do not buy again.')}
      finally{setPending(claim,false)}
    };
    panel.append(info,request,label,agreement,claim,help);
   }
   panel.append(message);
  }catch{if(currentGeneration())status.textContent=unavailable}
 };
}
