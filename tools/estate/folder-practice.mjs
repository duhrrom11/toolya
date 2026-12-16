// No vault access, account data, free-text fields, persistence or network calls.
export function mountPractice(root,en){
 const t=(de,english)=>en?english:de;
 const make=(tag,text='')=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
 };
 const steps=[
  t('Die Karte nennt den richtigen Raum.','The card identifies the right room.'),
  t('Die Beschreibung führt zum richtigen Ordner.','The directions lead to the right folder.'),
  t('Der Testbrief ist ohne Rückfrage zu finden.','The test letter can be found without asking for help.'),
  t('Die Karte enthält keine privaten Angaben.','There are no private details on the card.')
 ];
 const hints=[
  t('Schreibt den Raum auf die Karte.','Write the room on the card.'),
  t('Ergänzt Regal, Fach und Ordnerfarbe.','Add the shelf, compartment and folder colour.'),
  t('Kennzeichnet den Umschlag deutlich mit „Test“.','Clearly mark the envelope “Test”.'),
  t('Entfernt persönliche Daten und Zugangscodes.','Remove personal information and access codes.')
 ];
 const all=steps.map((_,i)=>i);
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
  draw(t('Testbrief vorbereiten','Prepare a test letter'));
  root.append(make('p',t('Person A legt einen leeren Umschlag mit der Aufschrift „Test“ in einen Ordner. Auf eine Karte kommen nur Raum, Ordner und Fundstelle. Keine echten Unterlagen verwenden.','Person A puts an empty envelope marked “Test” in a folder. On a card, write only the room, folder and location. Use no real documents.')),
   make('p',t('Ihr antwortet nacheinander am selben Gerät. Beim Schließen der Premium-Ansicht wird die Probe gelöscht.','Take turns on one device. Closing the Premium panel clears the rehearsal.')));
  action(t('Karte prüfen','Check the card'),()=>round(all));
 }
 function round(ids,first){
  draw(first?t('Person B · Testbrief suchen','Person B · Find the test letter'):t('Person A · Was erwartest du?','Person A · What do you expect?'));
  root.append(make('p',first?t('Nutze nur die Karte. Was ist ohne Hilfe gelungen?','Use only the card. What worked without help?'):t('Was gelingt der anderen Person mit der Karte allein?','What will the other person manage with just the card?')));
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
   const retry=ids.filter((_,index)=>!first[index]||!selected[index]);
   draw(retry.length?t('Noch einmal gemeinsam prüfen','Check again together'):t('Beide bestätigen alle Schritte','Both confirm every step'));
   for(const i of retry){
    const j=ids.indexOf(i);
    const answer=value=>value?t('Ja','Yes'):t('Offen','Open');
    root.append(make('p',steps[i]+' · A: '+answer(first[j])+' · B: '+answer(selected[j])),make('p',hints[i]));
   }
   if(retry.length)action(t('Nur offene Schritte wiederholen','Retry open steps only'),()=>round(retry));
   else root.append(make('p',t('Das gilt nur für den Testbrief. Echte Zugriffsrechte wurden nicht geprüft.','This covers only the test letter. Actual access permissions were not tested.')));
   action(t('Neu starten','Restart'),start);
  });
 }
 start();
}
