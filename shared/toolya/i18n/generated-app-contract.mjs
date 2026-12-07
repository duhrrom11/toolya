/** Offline app-owned source contract for future generated i18next bundles.
 * Deliberately limited to reviewed low-risk presentation keys. No DOM, storage,
 * account data, server responses, prefixes, credentials or sensitive messages.
 * A source allowlist is not a target-language dictionary or release approval.
 */
import {LEGACY_I18NEXT_RESOURCES as legacy} from './i18next-legacy-resources.mjs';
import {generatedToolSourceEntries} from './generated-tool-sources.mjs';

const allowed=Object.freeze({
 marketing:Object.freeze(['Alle Tools','Mein Dashboard','Einstellungen','Direkt zum Inhalt springen','Anleitung zum Toolya-Dashboard','Parkplatz-Merker','Umzugskisten','Pflanzenpflege','Verliehene Dinge','Parkplatz finden und merken','Umzugskisten mit QR-Etiketten organisieren','Gießen und Pflanzenpflege im Blick behalten','Verliehene Dinge und Rückgabetermine verwalten']),
 dashboard:Object.freeze(['Mein Terminkalender','Deine datierten Aufgaben und Termine an einem Ort.','+ Termin hinzufügen','Vorheriger Zeitraum','Nächster Zeitraum','Heute','Tag','Woche','Monat','Ausgewählter Tag','Eigenen Termin hinzufügen','Bestehende Einträge verwalten','Undatierte Einträge','Gespeicherte Termine','Direkt zum Inhalt','Alle Tools','Mein Dashboard','Einstellungen','Anleitung zum Toolya-Dashboard','DEIN ALLTAG · DEIN ÜBERBLICK','Zuletzt verwendet','Tools entdecken'])
});
export const GENERATED_APP_LOCALES=Object.freeze(['fr','es']);
export function generatedAppSourceEntries(){
 const rows=[];
 for(const [namespace,keys] of Object.entries(allowed)){
  for(const key of keys){
   const de=legacy.de[namespace]?.[key],en=legacy.en[namespace]?.[key];
   if(de!==key||typeof en!=='string'||!en.trim())throw new Error('Generated app source contract changed: '+namespace+' / '+key);
   rows.push(Object.freeze({namespace,key,source:de,referenceEn:en}));
  }
 }
 return Object.freeze([...rows,...generatedToolSourceEntries()]);
}
const forbidden=/[<>{}\u0000-\u001f\u007f]/u;
function safeValue(value){
 return typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=500&&!forbidden.test(value);
}
/** Only complete explicitly reviewed resources may be registered. The caller
 * must verify a release manifest against the exact artifact/source hashes
 * before invoking this boundary. It does not activate a language.
 */
export function validateGeneratedAppBundle(bundle,expectedSourceSha256){
 if(!bundle||!GENERATED_APP_LOCALES.includes(bundle.locale)||bundle.schema!==1||
    !/^[a-f0-9]{64}$/.test(expectedSourceSha256||'')||
    bundle.sourceSha256!==expectedSourceSha256||
    bundle.complete!==true||bundle.semanticReview!==true||bundle.privacyReview!==true||
    bundle.mobileReview!==true||!Array.isArray(bundle.entries))return null;
 const expected=generatedAppSourceEntries();
 const lookup=new Map(expected.map(x=>[JSON.stringify([x.namespace,x.key]),x]));
 const seen=new Set(),resources=Object.create(null);
 for(const row of bundle.entries){
  const id=JSON.stringify([row?.namespace,row?.key]);
  const source=lookup.get(id);
  if(!source||seen.has(id)||row.source!==source.source||!safeValue(row.output)||
     row.output===source.source||typeof row.model!=='string'||!row.model||
     !/^[a-f0-9]{40,64}$/.test(row.revision||''))return null;
  seen.add(id);
  (resources[source.namespace]??=Object.create(null))[source.key]=row.output;
 }
 return seen.size===expected.length?resources:null;
}
