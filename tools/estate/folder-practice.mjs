// No vault access, account data, free-text fields, automatic persistence or network calls.
function practiceCopy(en){
 const t=(de,english)=>en?english:de;
 return {steps:[
  t('Die Karte nennt den richtigen Raum.','The card identifies the right room.'),
  t('Die Beschreibung führt zum richtigen Ordner.','The directions lead to the right folder.'),
  t('Der Testbrief ist ohne Rückfrage zu finden.','The test letter can be found without asking for help.'),
  t('Die Karte enthält keine privaten Angaben.','There are no private details on the card.')
 ],hints:[
  t('Schreibt den Raum auf die Karte.','Write the room on the card.'),
  t('Ergänzt Regal, Fach und Ordnerfarbe.','Add the shelf, compartment and folder colour.'),
  t('Kennzeichnet den Umschlag deutlich mit „Test“.','Clearly mark the envelope “Test”.'),
  t('Entfernt persönliche Daten und Zugangscodes.','Remove personal information and access codes.')
 ]};
}
 
// Explicit, offline snapshot of fixed rehearsal statements and shared answers
// only. No account, vault, physical location, timestamp or free text.
export function practiceReportHtml(indices,en=false){
 if(!Array.isArray(indices)||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>3))throw Error('invalid-practice-result');
 const t=(de,english)=>en?english:de;
 const {steps,hints}=practiceCopy(en),confirmed=new Set(indices);
 const title=t('Ergebnis der Zweierprobe','Two-person rehearsal result');
 return '<!doctype html><html lang="'+(en?'en':'de')+'"><meta charset="utf-8">'+
 '<meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">'+
 '<title>'+title+'</title><style>body{margin:1rem auto;padding:0 1rem;max-width:40rem;font:1rem/1.5 system-ui;color:#17233a}ul{padding:0;list-style:none}li{padding:.5rem;border-bottom:1px solid #8a9db7;break-inside:avoid}li strong{display:block}@media print{body{padding:0}li{padding:.35rem}}</style>'+
 '<body><strong>Toolya</strong><h1>'+title+'</h1><p>'+
 t('Nur die gemeinsame Probe mit einem leeren Testbrief. Keine echten Zugriffsrechte geprüft. Kein Nachweis einer rechtlichen Vollmacht.','Only the joint rehearsal with an empty test letter. Actual access permissions were not tested. Not proof of legal authority.')+
 '</p><p>'+t('Gemeinsam bestätigt: ','Confirmed together: ')+confirmed.size+' / '+steps.length+'</p><ul>'+
 steps.map((step,i)=>'<li><strong>'+t(confirmed.has(i)?'Bestätigt':'Offen',confirmed.has(i)?'Confirmed':'Open')+'</strong>'+step+
 (confirmed.has(i)?'':'<p>'+hints[i]+'</p>')+'</li>').join('')+
 '</ul><p>'+t('Wiederholt die Probe, wenn sich Raum, Ordner oder Fundstelle ändern. Bewahrt nur dieses Ergebnis auf, keine echten Unterlagen.','Repeat the rehearsal if the room, folder or location changes. Keep only this result, not real documents.')+
 '</p></body></html>';
}

export function mountPractice(root,en){
 const t=(de,english)=>en?english:de;
 const make=(tag,text='')=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
 };
 const {steps,hints}=practiceCopy(en);
 const all=steps.map((_,i)=>i);
 const confirmed=new Set();
 const progress=()=>make('p',t('Gemeinsam bestätigt: ','Confirmed together: ')+confirmed.size+' / '+steps.length);
 function draw(title){
  const heading=make('strong',title);
  heading.tabIndex=-1;
  root.replaceChildren(heading);
  heading.focus();
 }
 function action(label,fn){
  const button=make('button',label);
  button.type='button';
  button.onclick=fn;
  root.append(button);
 }
 function start(){
  confirmed.clear();
  draw(t('Testbrief vorbereiten','Prepare a test letter'));
  root.append(make('p',t('Person A legt einen leeren Umschlag mit der Aufschrift „Test“ in einen Ordner. Auf eine Karte kommen nur Raum, Ordner und Fundstelle. Keine echten Unterlagen verwenden.','Person A puts an empty envelope marked “Test” in a folder. On a card, write only the room, folder and location. Use no real documents.')),
   make('p',t('Ihr antwortet nacheinander am selben Gerät. Beim Schließen der Premium-Ansicht wird die Probe im Werkzeug gelöscht. Heruntergeladene Ergebnisse bleiben auf deinem Gerät.','Take turns on one device. Closing the Premium panel clears the rehearsal in the tool. Downloaded results stay on your device.')));
  action(t('Karte prüfen','Check the card'),()=>round(all));
 }
 function round(ids,first){
  draw(first?t('Person B · Testbrief suchen','Person B · Find the test letter'):t('Person A · Was erwartest du?','Person A · What do you expect?'));
  root.append(progress(),make('p',first?t('Nutze nur die Karte. Was ist ohne Hilfe gelungen?','Use only the card. What worked without help?'):t('Was gelingt der anderen Person mit der Karte allein?','What will the other person manage with just the card?')));
  const answers=ids.map(i=>{
   const label=make('label'),box=make('input');
   box.type='checkbox';
   label.append(box,document.createTextNode(' '+steps[i]));
   root.append(label);
   return box;
  });
  action(first?t('Gemeinsam vergleichen','Compare together'):t('Antworten ausblenden','Hide answers'),()=>{
   const selected=answers.map(a=>a.checked);
   if(!first){
    draw(t('Gerät und Karte an Person B geben','Hand device and card to person B'));
    action(t('Ich übernehme jetzt','I’ll take over now'),()=>round(ids,selected));
    return;
   }
   ids.forEach((id,index)=>{if(first[index]&&selected[index])confirmed.add(id)});
   const retry=ids.filter((_,index)=>!first[index]||!selected[index]);
   draw(retry.length?t('Noch einmal gemeinsam prüfen','Check again together'):t('Beide bestätigen alle Schritte','Both confirm every step'));
   root.append(progress());
   for(const i of retry){
    const j=ids.indexOf(i);
    const answer=value=>value?t('Ja','Yes'):t('Offen','Open');
    root.append(make('p',steps[i]+' · A: '+answer(first[j])+' · B: '+answer(selected[j])),make('p',hints[i]));
   }
   if(retry.length)action(t('Nur offene Schritte wiederholen','Retry open steps only'),()=>round(retry));
   else root.append(make('p',t('Wiederholt die Probe, wenn sich Raum, Ordner oder Fundstelle ändern.','Repeat the rehearsal if the room, folder or location changes.')),
    make('p',t('Das gilt nur für den Testbrief. Echte Zugriffsrechte wurden nicht geprüft.','This covers only the test letter. Actual access permissions were not tested.')));
   action(t('Ergebnis herunterladen','Download result'),()=>{
    if(!root.isConnected)return;
    const url=URL.createObjectURL(new Blob([practiceReportHtml([...confirmed],en)],{type:'text/html;charset=utf-8'}));
    const a=make('a');a.href=url;a.download=en?'Toolya-Rehearsal-Result.html':'Toolya-Probeergebnis.html';
    a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
   });
   action(t('Neu starten','Restart'),start);
  });
 }
 start();
}
