import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveStaticAlertLine,resolveStaticMessageLine} from '../browser/runtime-alert-source.mjs';
import {attachRuntimeEvidence} from '../../scripts/i18n-runtime-evidence.mjs';

const file='tools/moving/index.html',handler='saveBox';
const de='Bitte Standort und Kisten-Name angeben!',en='Please enter a location and box name!';
const claim={file,handler,de,en};
const direct='alert("'+de+'");';
const branch="alert(window.__toolyaUILocale === 'en' ? '"+en+"' : '"+de+"');";
const wrap=code=>'function saveBox(){\n'+code+'\n}';
test('exact static source annotation follows inserted lines, keeps separate handlers distinct',()=>{
 for(const [alert,expected] of [[direct,{...claim,en:'Enter a location and box name.'}],[branch,claim]]){
  const source='// extra lines\n\nfunction other(){\n'+alert+'\n}\n'+wrap(alert);
  assert.equal(resolveStaticAlertLine(source,expected),7);
  assert.equal(resolveStaticAlertLine('\n\n'+source,expected),9);
 }
});
test('source annotation rejects wrong handler, duplicate, dynamic and mismatched message pair',()=>{
 for(const source of [
  wrap(direct+'\n'+branch),
  wrap('alert("'+de+'" + details);'),
  'function other(){\n'+direct+'\n}',
  wrap(branch.replace(en,'Different English message.')),
  wrap('confirm("'+de+'");')
 ])assert.throws(()=>resolveStaticAlertLine(source,claim),/one source-exact static alert/);
 assert.throws(()=>resolveStaticAlertLine(wrap(direct),{...claim,en:'Unexpected English'}));

});

test('current-source annotation does not bypass independent passing-browser evidence gate',()=>{
 const source='// source has shifted\n'+wrap(branch);
 const line=resolveStaticAlertLine(source,claim);
 const make=()=>[{kind:'alert',line,literal:de,english:en,catalogueState:'explicit-branch-runtime-unverified'}];
 const report=status=>({suites:[{specs:[{title:'i18n runtime catalogue: moving validation',ok:true,tests:[{status:'expected',results:[{status}],annotations:[{type:'toolya-runtime-message',description:JSON.stringify({...claim,line})}]}]}]}]});
 assert.equal(attachRuntimeEvidence([{file,sightings:make()}],report('passed'),()=>source),1);
 assert.equal(attachRuntimeEvidence([{file,sightings:make()}],report('failed'),()=>source),0);
});

const budget='tools/budget/index.html',photo='loadPhotosToCanvas';
const failed={file:budget,handler:photo,de:'Bild fehlt nicht.',en:'Image is not missing.'};
const notice="alert(window.__toolyaUILocale==='en'?'"+failed.en+"':'"+failed.de+"');";
// Same text on two fault paths of one handler, with braces in text and comments.
const twoPaths='function '+photo+"(){\n img.onerror = function() {\n  // }\n  log('}');\n  "+notice+'\n };\n try {\n  img.src = value;\n } catch (error) {\n  '+notice+'\n }\n}\n';
const onError='img.onerror = function() {',onThrow='img.src = value; } catch (error) {';
test('confirm messages resolve by exact pair and handler, including line-break escapes',()=>{
 const ask={file:budget,handler:'saveReceiptInternal',kind:'confirm',de:'Eine Buchung mit gleichem Datum, Titel, Betrag und Typ existiert bereits.\n\nTrotzdem erneut speichern?',en:'A transaction with the same date, title, amount and type already exists.\n\nSave another copy anyway?'};
 const source="function saveReceiptInternal(){\n if(!confirm('"+ask.de.replaceAll('\n','\\n')+"')) return;\n}";
 assert.equal(resolveStaticMessageLine(source,ask),2);
 assert.equal(resolveStaticMessageLine('\n\n\n'+source,ask),5);
 for(const wrong of [{kind:'alert'},{kind:'prompt'},{kind:'textContent'},{handler:'other'},{de:ask.de+' '},{en:ask.de},{en:ask.en+' '}])
  assert.throws(()=>resolveStaticMessageLine(source,{...ask,...wrong}),/one source-exact static/);
 assert.throws(()=>resolveStaticMessageLine(source.replace("?')","?'+title)"),ask),/one source-exact static/);
 assert.throws(()=>resolveStaticMessageLine(source.replace('\\n\\n','\\t'),ask),/one source-exact static/);
});
test('identical text needs its own unique fault path and is never picked by position',()=>{
 assert.equal(resolveStaticMessageLine(twoPaths,{...failed,within:onError}),5);
 assert.equal(resolveStaticMessageLine(twoPaths,{...failed,within:onThrow}),10);
 assert.equal(resolveStaticMessageLine('// shifted\n'+twoPaths,{...failed,within:onThrow}),11);
 for(const within of [undefined,'','img.onerror','img.onload = function() {','{'])
  assert.throws(()=>resolveStaticMessageLine(twoPaths,{...failed,within}),/one source-exact static/);
 // Anchor in another handler, repeated anchor, two hits in one path, needless context, open block.
 assert.throws(()=>resolveStaticMessageLine(twoPaths+'function other(){\n'+onError+'\n}\n}',{...failed,within:onError}),/one source-exact static/);
 assert.throws(()=>resolveStaticMessageLine(twoPaths.replace("log('}');",notice),{...failed,within:onError}),/one source-exact static/);
 assert.throws(()=>resolveStaticMessageLine('function '+photo+'(){\n'+onError+'\n'+notice+'\n}}',{...failed,within:onError}),/one source-exact static/);
 assert.throws(()=>resolveStaticMessageLine(twoPaths.slice(0,twoPaths.lastIndexOf(notice)+notice.length),{...failed,within:onThrow}),/Unbalanced source block/);
});
test('the independent gate still rejects stale lines, failed, missing or doubly annotated tests and shared faults',()=>{
 const line=within=>resolveStaticMessageLine(twoPaths,{...failed,within});
 const spec=(fault,at,{status='passed',copies=1}={})=>({title:'i18n runtime catalogue: '+fault,ok:status==='passed',tests:[{status:'expected',results:[{status}],annotations:Array(copies).fill({type:'toolya-runtime-message',description:JSON.stringify({...failed,kind:'alert',fault,line:at})})}]});
 const verified=(...specs)=>attachRuntimeEvidence([{file:budget,sightings:[onError,onThrow].map(within=>({kind:'alert',line:line(within),literal:failed.de,english:failed.en,catalogueState:'explicit-branch-runtime-unverified'}))}],{suites:[{specs}]},()=>twoPaths);
 assert.equal(verified(spec('event',line(onError)),spec('throw',line(onThrow))),2);
 assert.equal(verified(spec('event',line(onError))),1);
 assert.equal(verified(),0);
 assert.equal(verified(spec('event',line(onError)-1)),0);
 assert.equal(verified(spec('event',line(onError),{status:'failed'})),0);
 assert.equal(verified(spec('event',line(onError),{copies:2})),0);
 assert.equal(verified(spec('same',line(onError)),spec('same',line(onThrow))),0);
});
