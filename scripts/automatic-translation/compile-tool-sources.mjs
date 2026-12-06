/** Deterministic offline source compiler. Never reads a running app or executes HTML. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {generatedToolExplicitBindings,generatedToolDynamicEntries,GENERATED_TOOL_SLUGS} from '../../shared/toolya/i18n/generated-tool-sources.mjs';
function discover(tool,raw,reserved){
 const entities={"&amp;":"&","&quot;":'"',"&apos;":"'","&#39;":"'","&lt;":"<","&gt;":">","&nbsp;":" "};
 const decode=v=>v.replace(/&amp;|&quot;|&apos;|&#39;|&lt;|&gt;|&nbsp;/g,c=>entities[c]);
 // Only the existing literal, double-quoted app-owned template marker.
 const html=raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace(/<!--[\s\S]*?-->/g,"").replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi,"").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,"");
 const found=[...html.matchAll(/<(h[1-4]|p|span|label|summary|small|strong)\b([^<>]*\bdata-tool-en="([^"]*)"[^<>]*)>([^<>]+)<\/\1>/gi)].map(m=>({tag:m[1].toLowerCase(),de:decode(m[4].trim()),en:decode(m[3]),attrs:m[2]}));
 const openings=[...html.matchAll(/<([a-z][a-z0-9]*)\b[^<>]*\bdata-tool-en="([^"]*)"[^<>]*>/gi)].map(m=>[m[1].toLowerCase(),decode(m[2])]);
 const risk=/passwor|auth|sign.in|sign.out|anmeld|abmeld|registrier|account|konto|cloud|backup|sicher|encrypt|decrypt|verschlüss|schlüssel|key\b|löschen|delete|remove|discard|verwerfen|overwrite|ersetzen|verlust|lost|damage|defekt|unwiderruf|recht|privacy|datenschutz|legal|haftung|warn|alert|alarm|notfall|emergency|medik|medicin|vaccin|impf|diagnos|allerg|dosis|dosage|cost|kosten|preis|price|deposit|kaution|steuer|tax|income|einnahm|ausgab|expense|budget|credit|debt|schuld|payment|zahlung|finance|finanz|betrag|amount|warranty|garantie|timer|zeit abgelaufen|expired|danger|gefahr|strom|gas\b|kwh|volt|temperature|temperatur|frost|affiliate|partnerlink|werbelink|amazon|personal|private|passcode|email|e-mail|telefon|phone|adresse|address|gps|location tracking|share|freigabe|import|export|download|upload|übertrag|gespeicher|speichern|save|berechn|calculat|geld|money|€|%|https?:|@|restore|wiederherstell|gesundheit|health|gewinn|profit|saldo|balance|wert|value|vertrag|contract|gebühr|fee|payer|zahler|notiz.*eingeb|name.*eingeb|nutri|nährwert|tipps?|tipp|advice|zulassung|approval|tüv|maintenance|wartung|reparatur|repair|abgelauf|überfällig|overdue|über 30 tage|over 30 days|leasing|leih|borrow|lent|loan|verlieh|verleih|ausleih|ausleiher/i;
 const neutralSensitive=/^(?:Entries \(filtered\)|Vehicle for this entry|Entry date|Description:?|Category:?|Date:?|Vehicle for this tyre set|Tyre type|Storage location|Filter history by vehicle|OCR language|Filter transactions by type|Filter by category|Active sticky notes|New sticky note|✏️ New sticky note|Active water meters|Meter name \/ number:|Meter photo evidence:|Species \/ breed|Pet for this entry|Filter history by pet)$/i;
 const sensitive=["budget","car","estate","housemates","meters","pet-health"].includes(tool);
 const rows=[];
 for(const v of found){
  if(/Füge Kisten hinzu und erfasse bei Bedarf feine|Anker Prime MagSafe|So voll wird die Form:/i.test(v.de)||v.de.length<3||v.de.length>85||v.en.length<2||v.en.length>110||v.de===v.en||reserved.includes(v.de))continue;
  if(!/[\p{L}]/u.test(v.de)||/[\r\n\t<>{}]/.test(v.de+v.en)||/&(?:#|[a-z]+;)/i.test(v.de+v.en)||risk.test(v.de+" "+v.en))continue;
  if(/[\d!?]|\.(?!$)/.test(v.de.replace(/^\d+\.\s*/,""))||/[!?]/.test(v.en))continue;
  if(v.de.endsWith(".")||v.en.endsWith(".")||v.de.split(/\s+/).length>9||v.en.split(/\s+/).length>11)continue;
  if(sensitive&&!neutralSensitive.test(v.en))continue;
  if(found.filter(y=>y.de===v.de).length!==1||openings.filter(([tag,en])=>tag===v.tag&&en===v.en).length!==1)continue;
  if(/\b(?:data-i18n-generated-tool|data-private|data-user-content|data-secret|data-key|contenteditable|aria-live|hidden|translate)\b/i.test(v.attrs))continue;
  rows.push([v.tag,v.de,v.en]);
 }
 return {rows,found:found.length,reviewOnly:found.length-rows.length};
}
const root=new URL('../../',import.meta.url);
const target=new URL('shared/toolya/i18n/generated-tool-auto-sources.mjs',root);
const result={},stats=[];
const exclusion='[data-user-content],[data-private],[data-secret],[data-key],[contenteditable],input,textarea,select,option,script,style,template,[role="status"],[role="alert"],[aria-live],.estate-entry,.vault-record,.entry,.person,[data-profile-card],.wishlist-result,.profile-card,.gift-card,#read-entries,#estate-history,#userInfo,#cloudStatus,#loginMessage';
for(const tool of GENERATED_TOOL_SLUGS){
 const path='tools/'+tool+'/'+(tool==='wishes'?'public.html':'index.html');
 const raw=readFileSync(new URL(path,root),'utf8');
 const reserved=[...generatedToolExplicitBindings(tool).map(r=>r.source),...generatedToolDynamicEntries(tool).map(r=>r.source)];
 const {rows:rawRows,found}=discover(tool,raw,reserved);
 // The HTML parser independently verifies every emitted binding. A failed
 // match, protected subtree or mixed content is an error, not a heuristic fix.
 const doc=parseHTML(raw).document;
 const rows=[],blocked=[];
 for(const [tag,de,en] of rawRows){
  const matched=[...doc.querySelectorAll(tag+'[data-tool-en]')].filter(e=>e.getAttribute('data-tool-en')===en);
  if(matched.length!==1||matched[0].children.length||matched[0].textContent.trim()!==de||matched[0].closest(exclusion)){
   blocked.push({source:de,reason:'protected or non-unique parsed binding'});continue;
  }
  rows.push([tag,de,en]);
 }
 result[tool]=rows;stats.push({tool,found,added:rows.length,reviewOnly:found-rows.length,blocked});
}
const generated='// Generated from checked-in app-owned DE/EN template markers. Do not edit by hand.\n// Regenerate: node scripts/automatic-translation/compile-tool-sources.mjs --write\nexport const AUTO_TOOL_ROWS='+JSON.stringify(result,null,1)+';\n';
if(process.argv[2]==='--write')writeFileSync(target,generated);
else if(process.argv[2]==='--check'){if(readFileSync(target,'utf8')!==generated)throw Error('Generated source registry stale; regenerate before review');}
else throw Error('Use --check or --write');
const dest=new URL('test-results/generated-tool-coverage/',root);mkdirSync(dest,{recursive:true});
writeFileSync(new URL('discovery.json',dest),JSON.stringify({schema:1,releaseApproved:false,tools:stats},null,2)+'\n');
console.log(JSON.stringify({added:stats.reduce((n,r)=>n+r.added,0),tools:stats}));
