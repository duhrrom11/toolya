import test from 'node:test';
import assert from 'node:assert/strict';
import {isReviewedBranch,reviewedComposite,reviewRuntimeLiteral} from '../../scripts/i18n-runtime-triage.mjs';
test('runtime triage distinguishes family catalogue evidence from unresolved source',()=>{
 const found=reviewRuntimeLiteral('tools/wishes/occasions.mjs','Diesen Anlass dauerhaft löschen?',"confirm('Diesen Anlass dauerhaft löschen?'",')');
 assert.equal(found.catalogueState,'catalogue-match-runtime-unverified');
 assert.equal(found.english,'Permanently delete this occasion?');
 assert.equal(reviewRuntimeLiteral('tools/wishes/occasions.mjs','Bitte unbekannter Text','textContent=').catalogueState,'no-catalogue-match-review');
 assert.equal(reviewRuntimeLiteral('tools/wishes/occasions.mjs','Bitte ','textContent=','+userName').catalogueState,'composite-source-review');
 assert.equal(reviewRuntimeLiteral('shared/toolya/cloud-backup.mjs','Bitte prüfen','confirm(').catalogueState,'shared-context-review');
});

import {attachRuntimeEvidence} from '../../scripts/i18n-runtime-evidence.mjs';
test('confirm evidence requires passing exact-kind, exact-line, unique handler claims',()=>{
 const file='tools/budget/index.html',de='Sparziel löschen?',en='Delete this savings goal?';
 const source='function deleteSavingsGoal(id) {\n if (!confirm("Sparziel löschen?")) return;\n}';
 const claim={file,handler:'deleteSavingsGoal',kind:'confirm',line:2,de,en};
 const occurrence={kind:'confirm',line:2,literal:de,english:en,catalogueState:'catalogue-match-runtime-unverified'};
 function verify(overrides={},status='passed',extra=[]){
  const sightings=[{...occurrence},...extra];
  const report={suites:[{specs:[{title:'i18n runtime catalogue: budget cancellation',ok:true,tests:[{status:'expected',results:[{status}],annotations:[{type:'toolya-runtime-message',description:JSON.stringify({...claim,...overrides})}]}]}]}]};
  const count=attachRuntimeEvidence([{file,sightings}],report,()=>source);
  return {count,state:sightings[0].catalogueState};
 }
 assert.deepEqual(verify(),{count:1,state:'runtime-browser-verified'});
 for(const bad of [{kind:'alert'},{kind:undefined},{line:null},{line:3},{handler:'other'},{en:de}]){
  assert.deepEqual(verify(bad),{count:0,state:'catalogue-match-runtime-unverified'});
 }
 assert.equal(verify({},'failed').count,0);
 assert.equal(verify({},'passed',[{...occurrence}]).count,0);
});

test('static escaped newlines decode without evaluating arbitrary source',()=>{
 const de='Eine Buchung mit gleichem Datum, Titel, Betrag und Typ existiert bereits.\n\nTrotzdem erneut speichern?';
 const result=reviewRuntimeLiteral('tools/budget/index.html',de.replace(/\n/g,'\\n'),'confirm(');
 assert.equal(result.catalogueState,'catalogue-match-runtime-unverified');
 assert.equal(result.decodedLiteral,de);
 assert.equal(reviewRuntimeLiteral('tools/budget/index.html','Bitte \\u0041','alert(').catalogueState,'composite-source-review');
});
test('distinct fault labels and exact lines separate repeated dialog text',()=>{
 const file='tools/budget/index.html',de='Bitte prüfen',en='Please check';
 const source='function handle(){\n alert("Bitte prüfen");\n alert("Bitte prüfen");\n}';
 const make=()=>[2,3].map(line=>({kind:'alert',line,literal:de,english:en,catalogueState:'catalogue-match-runtime-unverified'}));
 const report=(faults)=>({suites:[{specs:faults.map((fault,i)=>({title:'i18n runtime catalogue: fault '+i,ok:true,tests:[{status:'expected',results:[{status:'passed'}],annotations:[{type:'toolya-runtime-message',description:JSON.stringify({file,handler:'handle',kind:'alert',line:i+2,de,en,fault})}]}]}))}]});
 assert.equal(attachRuntimeEvidence([{file,sightings:make()}],report(['event','throw']),()=>source),2);
 assert.equal(attachRuntimeEvidence([{file,sightings:make()}],report(['same','same']),()=>source),0);
 assert.equal(attachRuntimeEvidence([{file,sightings:make()}],report([null,null]),()=>source),0);
});

test('backup composite evidence proves only the exact tested variant',()=>{
 const file='tools/budget/index.html',de='Cloud-Import fehlgeschlagen: Dies ist kein Haushaltsbuch-Backup.',en='Cloud import failed: This is not a household budget backup.';
 const known="const known=['This is not a household budget backup.','Dies ist kein Haushaltsbuch-Backup.','x'].includes(detail);";
 const source='function importBackup(event){\n '+known+reviewedComposite.source+"'other');\n}";
 function verify(overrides={},status='passed',code=source){
  const occurrence={line:2,kind:'alert',literal:'Cloud-Import fehlgeschlagen: ',catalogueState:'composite-source-review'};
  const claim={file,handler:'importBackup',kind:'alert',line:2,de,en,...overrides};
  const report={suites:[{specs:[{title:'i18n runtime catalogue: budget backup import invalid format',ok:true,tests:[{status:'expected',results:[{status}],annotations:[{type:'toolya-runtime-message',description:JSON.stringify(claim)}]}]}]}]};
  assert.equal(attachRuntimeEvidence([{file,sightings:[occurrence]}],report,()=>code),0);
  assert.equal(occurrence.catalogueState,'composite-source-review');
  return occurrence.variantEvidence;
 }
 assert.equal(verify()?.en,en);
 for(const bad of [{line:3},{handler:'other'},{kind:'confirm'},{de:'Cloud-Import fehlgeschlagen: anderer Fehler'},{en:de}])assert.equal(verify(bad),undefined);
 assert.equal(verify({},'failed'),undefined);
 assert.equal(verify({},'passed',source.replace(')+detail:',')+other:')),undefined);
 // A second use, a message that is no longer passed through, or another handler proves nothing.
 assert.equal(verify({},'passed',source+'\n'+reviewedComposite.source),undefined);
 assert.equal(verify({},'passed',source.replace("'Dies ist kein Haushaltsbuch-Backup.',",'')),undefined);
 assert.equal(verify({},'passed',source.replace('importBackup','exportBackup')),undefined);
});

test('nine admin and wishes interface candidates have exact catalogue translations',()=>{
 const cases=[
  [
    "admin-stats-dashboard/wishlist-finder.mjs",
    "Gespeichert.",
    "Saved."
  ],
  [
    "admin-stats-dashboard/wishlist-finder.mjs",
    "Diese Liste endgültig löschen?",
    "Permanently delete this list?"
  ],
  [
    "admin-stats-dashboard/wishlist-finder.mjs",
    "Profil samt Listen endgültig löschen?",
    "Permanently delete the profile and all its lists?"
  ],
  [
    "tools/wishes/app.mjs",
    "Diesen Wunsch wirklich entfernen?",
    "Remove this wish?"
  ],
  [
    "tools/wishes/app.mjs",
    "Suche fehlgeschlagen.",
    "Search failed."
  ],
  [
    "tools/wishes/app.mjs",
    "Wünsche ansehen",
    "View wishes"
  ],
  [
    "tools/wishes/gift-start.mjs",
    "Geprüfte Dashboard-Sicherung dauerhaft wiederherstellen? Aktuelle Anzeigeeinstellungen und alle gespeicherten Layout-Vorlagen werden ersetzt. Ein neuer Verlaufseintrag dokumentiert die Änderung.",
    "Permanently restore the verified dashboard backup? Current display settings and all saved layout templates will be replaced. A new history entry will record the change."
  ],
  [
    "tools/wishes/lists-dashboard.mjs",
    "Sammlung öffentlich freigeben? Jeder mit dem Link kann Titel, Beschreibung und alle zugeordneten Wünsche einschließlich Notizen sehen.",
    "Make this collection public? Anyone with the link can see its title, description and all assigned wishes, including notes."
  ],
  [
    "tools/wishes/wish-worlds.mjs",
    "Öffentlicher Wunsch aus der Community · Preis nicht verfügbar",
    "Public community wish · Price unavailable"
  ]
];
 for(const [file,de,en] of cases){
  const result=reviewRuntimeLiteral(file,de,'alert(');
  assert.equal(result.catalogueState,'catalogue-match-runtime-unverified',file+': '+de);
  assert.equal(result.english,en);
 }
});
test('reviewed budget branches cover four exact pairs and nothing similar',()=>{
 const file='tools/budget/index.html',de='Backup zu groß (maximal 20 MB).',en='Backup too large (maximum 20 MB).';
 assert.equal(isReviewedBranch(file,'alert',de,en),true);
 for(const args of [['tools/car/index.html','alert',de,en],[file,'confirm',de,en],[file,'alert',de+' ',en],[file,'alert',de,en+' '],[file,'alert',en,de],[file,'alert','Backup zu groß (maximal 30 MB).','Backup too large (maximum 30 MB).'],
  [file,'alert',de,'The backup file could not be read.']])assert.equal(isReviewedBranch(...args),false,JSON.stringify(args));
});
