import {reviewedComposite} from './i18n-runtime-triage.mjs';
// Only same-run browser assertions with exact source occurrence and catalogue match count.
// The only messages accepted from modules instead of a tool page. Everything
// else in modules, including textContent, stays open until it is reviewed on its own.
const wishes='tools/wishes/app.mjs';
const moduleMessages=[
 {file:wishes,kind:'confirm',handler:'feed',de:'Diesen Wunsch wirklich entfernen?',en:'Remove this wish?'},
 {file:wishes,kind:'textContent',handler:'searchPeople',de:'Suche fehlgeschlagen.',en:'Search failed.'},
 {file:wishes,kind:'textContent',handler:'searchPeople',de:'Wünsche ansehen',en:'View wishes'},
 {file:'tools/wishes/wish-worlds.mjs',kind:'textContent',handler:'render',de:'Öffentlicher Wunsch aus der Community · Preis nicht verfügbar',en:'Public community wish · Price unavailable'}
];
const isModuleMessage=claim=>moduleMessages.some(message=>Object.entries(message).every(([key,value])=>claim[key]===value));
// Line of the one complete static use of the text. Any second use of the quoted text,
// a comment or a dynamic continuation is ambiguous and yields null.
function moduleMessageLine(source,{kind,de}){
 const quoted=['\'','"','`'].flatMap(quote=>{
  const found=[];for(let at=source.indexOf(quote+de+quote);at>=0;at=source.indexOf(quote+de+quote,at+1))found.push(at);return found;
 });
 if(quoted.length!==1)return null;
 const start=quoted[0],after=source.slice(start+de.length+2);
 const opening=source.slice(0,start).match(kind==='confirm'?/\bconfirm\s*\(\s*$/:/\.textContent\s*=\s*$/);
 if(!opening||!(kind==='confirm'?/^\s*\)/:/^\s*[;}]/).test(after))return null;
 const before=source.slice(0,opening.index);
 if(before.lastIndexOf('/*')>before.lastIndexOf('*/')||/(?:^|[^:'"`\\/])\/\//.test(before.slice(before.lastIndexOf('\n')+1)))return null;
 return before.split('\n').length;
}
export function attachRuntimeEvidence(dynamic,report,read){
 const specs=[];
 function walk(s){for(const spec of s.specs||[])specs.push(spec);for(const child of s.suites||[])walk(child)}
 for(const suite of report?.suites||[])walk(suite);
 const claims=[];
 for(const spec of specs){
  if(!spec.title.startsWith('i18n runtime catalogue: ')||spec.ok!==true||spec.tests?.length!==1)continue;
  const t=spec.tests[0],result=t.results?.at(-1);
  if(t.status!=='expected'||result?.status!=='passed')continue;
  const notes=(t.annotations||[]).filter(a=>a.type==='toolya-runtime-message');
  if(notes.length!==1)continue;
  let claim;try{claim=JSON.parse(notes[0].description)}catch{continue}
  if(!(/^tools\/[a-z-]+\/index\.html$/.test(claim.file)||isModuleMessage(claim))||!/^\w+$/.test(claim.handler)||typeof claim.de!=='string'||typeof claim.en!=='string')continue;
  const kind=claim.kind??'alert';
  if(!['alert','confirm'].includes(kind)&&!isModuleMessage(claim))continue;
  if((kind==='confirm'||isModuleMessage(claim))&&(!Number.isInteger(claim.line)||claim.line<1))continue;
  claims.push({...claim,kind,test:spec.title});
 }
 let verified=0;
 for(const item of dynamic){
  const text=read(item.file),source=text.split('\n');
  for(const occurrence of item.sightings){
   // A composite message can prove a specific tested variant, never the entire dynamic message.
   if(item.file===reviewedComposite.file&&occurrence.kind===reviewedComposite.kind&&occurrence.catalogueState==='composite-source-review'&&occurrence.literal===reviewedComposite.literal){
    const line=source[occurrence.line-1]||'';
    const variant=claims.filter(c=>c.file===item.file&&c.handler==='importBackup'&&c.kind==='alert'&&c.line===occurrence.line&&c.de==='Cloud-Import fehlgeschlagen: Dies ist kein Haushaltsbuch-Backup.'&&c.en==='Cloud import failed: This is not a household budget backup.');
    // The tested detail must still be one of the texts this line passes through.
    if(variant.length===1&&text.split(reviewedComposite.source).length===2&&line.includes(reviewedComposite.source)&&line.includes("known=['This is not a household budget backup.','Dies ist kein Haushaltsbuch-Backup.',")&&[...source.slice(0,occurrence.line).join('\n').matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].at(-1)?.[1]==='importBackup'){
     occurrence.variantEvidence={test:variant[0].test,handler:'importBackup',de:variant[0].de,en:variant[0].en,revision:process.env.GITHUB_SHA||null,run:process.env.GITHUB_RUN_ID||null};
    }
    continue;
   }
   if(!['catalogue-match-runtime-unverified','explicit-branch-runtime-unverified'].includes(occurrence.catalogueState)||!['alert','confirm','textContent'].includes(occurrence.kind))continue;
   const matches=claims.filter(c=>c.file===item.file&&c.kind===occurrence.kind&&c.de===(occurrence.decodedLiteral??occurrence.literal)&&c.en===occurrence.english&&(!c.line||c.line===occurrence.line));
   if(matches.length!==1)continue;
   const claim=matches[0];
   // Restrict to the nearest named function and reject duplicate matching literals in that function.
   const before=source.slice(0,occurrence.line).join('\n');
   const declarations=[...before.matchAll(/\bfunction\s+([\w$]+)\s*\(/g)];
   if(declarations.at(-1)?.[1]!==claim.handler)continue;
   const duplicates=item.sightings.filter(o=>(o.decodedLiteral??o.literal)===claim.de&&o.kind===occurrence.kind&&[...source.slice(0,o.line).join('\n').matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].at(-1)?.[1]===claim.handler);
   // A module message must be the only such use in the file, on the claimed line; a fault label never settles ambiguity here.
   if(isModuleMessage(claim)&&(duplicates.length!==1||moduleMessageLine(text,claim)!==claim.line))continue;
   if(duplicates.length!==1){
    // Identical text requires a distinct exact line and a distinct fault-path label.
    if(!Number.isInteger(claim.line)||claim.line!==occurrence.line||typeof claim.fault!=='string'||!claim.fault.trim())continue;
    if(duplicates.filter(o=>o.line===claim.line).length!==1)continue;
    if(claims.some(c=>c!==claim&&c.file===claim.file&&c.handler===claim.handler&&c.kind===claim.kind&&c.de===claim.de&&c.fault===claim.fault))continue;
   }
   occurrence.catalogueState='runtime-browser-verified';
   occurrence.evidence={test:claim.test,handler:claim.handler,de:claim.de,en:claim.en,revision:process.env.GITHUB_SHA||null,run:process.env.GITHUB_RUN_ID||null};
   verified++;
  }
 }
 return verified;
}
