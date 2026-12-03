'use strict';

// Diagnostic only. Runs against the isolated fixtures, not a live account.
async function scanEnglishShell(page,selector='body'){
 return page.evaluate(selector=>{
  const german=/(?:[äöüß]|\b(?:bitte|keine|speichern|löschen|abbrechen|schließen|auswählen|zurück|anmelden|abmelden|einstellungen|wunschlisten|tierarzt|hinzufügen|weiterlesen|nicht verfügbar|noch nicht|nicht verifiziert|beantragt|wird geladen|dein(?:e|en)?|deutsch|wochentag)\b)/i;
  const skip='[lang="de"],[hidden],[aria-hidden="true"],[inert],[data-user-content],[data-private],[contenteditable],.ty-wishes-language,.ty-estate-locale,.ty-admin-locale,.ty-dashboard-locale,#events article,#finder-results,#results,.profile-card,.gift-card,.wishlist-result,script,style,template,code,pre,select option';
  const output=[], seen=new Set();
  const root=document.querySelector(selector);
  if(!root)return {count:0,examples:[]};
  for(const node of [root,...root.querySelectorAll('*')]){
   if(node.closest(skip)||!node.getClientRects().length||getComputedStyle(node).visibility!=='visible')continue;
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
