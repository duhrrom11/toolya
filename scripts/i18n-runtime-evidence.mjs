// Only same-run browser assertions with exact source occurrence and catalogue match count.
// The single message accepted from a module instead of a tool page. Everything
// else in modules, including textContent, stays open until it is reviewed on its own.
const moduleMessage={file:'tools/wishes/app.mjs',kind:'confirm',handler:'feed',de:'Diesen Wunsch wirklich entfernen?',en:'Remove this wish?'};
const isModuleMessage=claim=>Object.entries(moduleMessage).every(([key,value])=>claim[key]===value);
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
  if(!['alert','confirm'].includes(kind))continue;
  if(kind==='confirm'&&(!Number.isInteger(claim.line)||claim.line<1))continue;
  claims.push({...claim,kind,test:spec.title});
 }
 let verified=0;
 for(const item of dynamic){
  const source=read(item.file).split('\n');
  for(const occurrence of item.sightings){
   // A composite message can prove a specific tested variant, never the entire dynamic message.
   if(item.file==='tools/budget/index.html'&&occurrence.kind==='alert'&&occurrence.catalogueState==='composite-source-review'&&occurrence.literal==='Cloud-Import fehlgeschlagen: '){
    const line=source[occurrence.line-1]||'';
    const variant=claims.filter(c=>c.file===item.file&&c.handler==='importBackup'&&c.kind==='alert'&&c.line===occurrence.line&&c.de==='Cloud-Import fehlgeschlagen: Dies ist kein Haushaltsbuch-Backup.'&&c.en==='Cloud import failed: This is not a household budget backup.');
    if(variant.length===1&&line.includes("alert('Cloud-Import fehlgeschlagen: '+error.message)")&&[...source.slice(0,occurrence.line).join('\n').matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].at(-1)?.[1]==='importBackup'){
     occurrence.variantEvidence={test:variant[0].test,handler:'importBackup',de:variant[0].de,en:variant[0].en,revision:process.env.GITHUB_SHA||null,run:process.env.GITHUB_RUN_ID||null};
    }
    continue;
   }
   if(!['catalogue-match-runtime-unverified','explicit-branch-runtime-unverified'].includes(occurrence.catalogueState)||!['alert','confirm'].includes(occurrence.kind))continue;
   const matches=claims.filter(c=>c.file===item.file&&c.kind===occurrence.kind&&c.de===(occurrence.decodedLiteral??occurrence.literal)&&c.en===occurrence.english&&(!c.line||c.line===occurrence.line));
   if(matches.length!==1)continue;
   const claim=matches[0];
   // Restrict to the nearest named function and reject duplicate matching literals in that function.
   const before=source.slice(0,occurrence.line).join('\n');
   const declarations=[...before.matchAll(/\bfunction\s+([\w$]+)\s*\(/g)];
   if(declarations.at(-1)?.[1]!==claim.handler)continue;
   const duplicates=item.sightings.filter(o=>(o.decodedLiteral??o.literal)===claim.de&&o.kind===occurrence.kind&&[...source.slice(0,o.line).join('\n').matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].at(-1)?.[1]===claim.handler);
   // The module message must be the only such dialog in the file, on the claimed line; a fault label never settles ambiguity here.
   if(claim.file===moduleMessage.file){
    const calls=source.flatMap((text,index)=>[...text.matchAll(/\bconfirm\s*\(\s*(['"`])(.*?)\1/g)].filter(m=>m[2]===claim.de).map(()=>index+1));
    if(duplicates.length!==1||calls.length!==1||calls[0]!==claim.line)continue;
   }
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
