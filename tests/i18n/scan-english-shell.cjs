'use strict';

// Diagnostic only. Runs against the isolated fixtures, not a live account.
async function scanEnglishShell(page,selector='body'){
 return page.evaluate(selector=>{
  const german=/(?:[äöüß]|\b(?:bitte|keine|speichern|löschen|abbrechen|schließen|auswählen|zurück|anmelden|abmelden|einstellungen|wunschlisten|tierarzt|hinzufügen|weiterlesen|nicht verfügbar|noch nicht|nicht verifiziert|beantragt|wird geladen|dein(?:e|en)?|deutsch|wochentag|bearbeiten|entfernen|kopieren|freigeben|ausblenden|anzeigen|öffnen|herunterladen|hochladen|wiederherstellen|exportieren|importieren|übertragen|sichern|abgeschlossen|entwurf|noch offen|schritt|konto|eintrag|einträge|meldung|übersicht|jahr|monat|woche|heute|morgen|kategorie|bezeichnung|beschreibung|zuordnung|einnahmen|ausgaben|betrag|buchung|buchungen|rezept|zutaten|größe|berechnung|kostenlos|hilfe|anleitung|benutzerkonto|passwort|sprache|allgemein|ansicht|prüfung|datum|menge|alle auswählen|auswahl aufheben|drucken|absteigend|aufsteigend|nach name|sortieren|benachrichtigungen|vollständig|unvollständig|vorschau|bericht|anmelden oder|bereit|erfolgreich|fehlgeschlagen|ungültig|nicht gefunden|nicht gespeichert|abgelaufen|wird geprüft|ausgewählt|eingeben|neuer|neues|weiter|verbindung|trennen|neu laden|versuchen|erforderlich|ergebnis|keiner|kein|anfang|ende|seite|häufig|angaben|einheiten|standort|zeitpunkt|ziel|quelle|vorlage|sortierung|verlauf)\b)/i;
  const skip='[lang="de"],[hidden],[aria-hidden="true"],[inert],[data-user-content],[data-private],[contenteditable],.ty-wishes-language,.ty-estate-locale,.ty-admin-locale,.ty-dashboard-locale,#events article,#finder-results,#results,.profile-card,.gift-card,.wishlist-result,script,style,template,code,pre';
  const output=[], seen=new Set();
  const root=document.querySelector(selector);
  if(!root)return {count:0,examples:[]};
  for(const node of [root,...root.querySelectorAll('*')]){
   const visibleNode=node.tagName==='OPTION'?node.closest('select'):node;
   if(node.closest(skip)||!visibleNode?.getClientRects().length||getComputedStyle(visibleNode).visibility!=='visible')continue;
   const sources=[['text',Array.from(node.childNodes).filter(child=>child.nodeType===3).map(child=>child.nodeValue).join(' ')]];
   for(const name of ['aria-label','placeholder','title','alt'])if(node.hasAttribute(name))sources.push([name,node.getAttribute(name)]);
   // Never collect input values, stored data, URLs or browser/OS-provided widget strings.
   for(const [kind,value] of sources){
    const sample=value.replace(/\s+/g,' ').trim().slice(0,125);
    if(!sample||!german.test(sample)||seen.has(kind+':'+sample))continue;
    seen.add(kind+':'+sample);
    if(output.length<18)output.push({element:node.tagName.toLowerCase()+(node.id?'#'+node.id:''),kind,sample});
   }
  }
  return {count:seen.size,examples:output};
 },selector);
}

module.exports={scanEnglishShell};
