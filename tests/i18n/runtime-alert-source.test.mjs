import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

// The only message accepted outside a tool page: the wish removal question in the wishes module.
const wish={file:'tools/wishes/app.mjs',kind:'confirm',handler:'feed',de:'Diesen Wunsch wirklich entfernen?',en:'Remove this wish?'};
const askWish="if(!confirm('"+wish.de+"'))return;";
const wishSource='async function other(){}\nasync function feed(){\n '+askWish+'\n}\n';
const wishNote=change=>({type:'toolya-runtime-message',description:JSON.stringify({...wish,line:3,...change})});
const wishSpec=(change={},{status='passed',ok=status==='passed',title='i18n runtime catalogue: wish removal',notes=[wishNote(change)]}={})=>({title,ok,tests:[{status:'expected',results:[{status}],annotations:notes}]});
const wishVerified=(specs,{source=wishSource,item=wish.file,sightings=[{}]}={})=>attachRuntimeEvidence([{file:item,sightings:sightings.map(change=>({kind:'confirm',line:3,literal:wish.de,english:wish.en,catalogueState:'catalogue-match-runtime-unverified',...change}))}],{suites:[{specs}]},()=>source);
test('the wish removal question counts with its current source line, exact pair and one passing test',()=>{
 const source=readFileSync(new URL('../../'+wish.file,import.meta.url),'utf8'),line=resolveStaticMessageLine(source,wish);
 assert.equal(wishVerified([wishSpec()]),1);
 assert.equal(wishVerified([wishSpec({line})],{source,sightings:[{line}]}),1);
 assert.equal(wishVerified([wishSpec({line:line-1})],{source,sightings:[{line}]}),0);
});
test('the wish removal exception rejects any other path, kind, handler, text or line',()=>{
 for(const file of ['tools/wishes/other.mjs','tools/wishes/app.js','tools/wishes/sub/app.mjs','tools/budget/app.mjs','./tools/wishes/app.mjs','shared/toolya/app.mjs'])
  assert.equal(wishVerified([wishSpec({file})],{item:file}),0,file);
 for(const kind of ['alert','textContent','prompt',undefined])
  assert.equal(wishVerified([wishSpec({kind})],{sightings:[{kind:kind??'alert'}]}),0,String(kind));
 assert.equal(wishVerified([wishSpec({handler:'other'})]),0);
 assert.equal(wishVerified([wishSpec({handler:'searchPeople'})],{source:wishSource.replace('function feed','function searchPeople')}),0);
 assert.equal(wishVerified([wishSpec()],{source:wishSource.replace('function feed','function searchPeople')}),0);
 for(const change of [{de:wish.de+' '},{en:wish.en+' '},{de:'Dieses Profil wirklich entfernen?'},{en:'Delete this wish?'}])
  assert.equal(wishVerified([wishSpec(change)],{sightings:[{literal:change.de??wish.de,english:change.en??wish.en}]}),0,JSON.stringify(change));
 for(const line of [2,4,0,'3',null,undefined])assert.equal(wishVerified([wishSpec({line})]),0,String(line));
});
test('the wish removal exception rejects ambiguity, missing or failed tests and unclear annotations',()=>{
 // A second identical question, on the same or another line, even with a fault label.
 assert.equal(wishVerified([wishSpec()],{source:wishSource.replace(askWish,askWish+askWish)}),0);
 assert.equal(wishVerified([wishSpec()],{source:wishSource+'function later(){\n confirm("'+wish.de+'");\n}\n'}),0);
 const twice=wishSource.replace(askWish,askWish+'\n '+askWish);
 for(const fault of [undefined,'second path'])assert.equal(wishVerified([wishSpec({fault})],{source:twice,sightings:[{},{line:4}]}),0);
 // The inventory line must really hold the question.
 assert.equal(wishVerified([wishSpec()],{source:wishSource.replace(askWish,'')}),0);
 assert.equal(wishVerified([wishSpec()],{source:wishSource.replace(askWish,'\n '+askWish)}),0);
 // Nor may the inventory itself list the question twice.
 assert.equal(wishVerified([wishSpec({fault:'only path'})],{sightings:[{},{line:4}]}),0);
 assert.equal(wishVerified([wishSpec(),wishSpec({},{title:'i18n runtime catalogue: second claim'})]),0);
 assert.equal(wishVerified([]),0);
 for(const status of ['failed','timedOut','skipped','interrupted'])assert.equal(wishVerified([wishSpec({},{status})]),0,status);
 assert.equal(wishVerified([wishSpec({},{status:'failed',ok:true})]),0);
 assert.equal(wishVerified([wishSpec({},{ok:false})]),0);
 assert.equal(wishVerified([wishSpec({},{title:'wish removal'})]),0);
 assert.equal(wishVerified([wishSpec({},{notes:[]})]),0);
 assert.equal(wishVerified([wishSpec({},{notes:[wishNote(),wishNote()]})]),0);
 assert.equal(wishVerified([wishSpec()],{sightings:[{catalogueState:'composite-source-review'}]}),0);
});

// The three reviewed assignments in the wishes modules follow the same strict rules.
const assignments=[
 {file:'tools/wishes/app.mjs',handler:'searchPeople',de:'Suche fehlgeschlagen.',en:'Search failed.'},
 {file:'tools/wishes/app.mjs',handler:'searchPeople',de:'Wünsche ansehen',en:'View wishes'},
 {file:'tools/wishes/wish-worlds.mjs',handler:'render',de:'Öffentlicher Wunsch aus der Community · Preis nicht verfügbar',en:'Public community wish · Price unavailable'}
];
const everyModuleMessage=[wish,...assignments.map(item=>({...item,kind:'textContent'}))];
const use=(message,tail='')=>message.kind==='confirm'?"if(!confirm('"+message.de+"'"+tail+"))return;":"node.textContent='"+message.de+"'"+tail+';';
const moduleSource=message=>'function other(){}\nasync function '+message.handler+'(){\n '+use(message)+'\n}\n';
const moduleVerified=(message,source,change={},line=3)=>attachRuntimeEvidence([{file:message.file,sightings:[{kind:message.kind,line,literal:message.de,english:message.en,catalogueState:'catalogue-match-runtime-unverified'}]}],
 {suites:[{specs:[{title:'i18n runtime catalogue: module',ok:true,tests:[{status:'expected',results:[{status:'passed'}],annotations:[{type:'toolya-runtime-message',description:JSON.stringify({...message,line,...change})}]}]}]}]},()=>source);
for(const message of everyModuleMessage)test('module evidence for "'+message.de+'" needs one complete static use',()=>{
 const source=moduleSource(message),call=use(message);
 assert.equal(moduleVerified(message,source),1);
 const current=readFileSync(new URL('../../'+message.file,import.meta.url),'utf8'),line=resolveStaticMessageLine(current,message);
 assert.equal(moduleVerified(message,current,{},line),1);
 assert.equal(moduleVerified(message,current,{line:line+1},line),0);
 for(const change of [{file:'tools/wishes/other.mjs'},{kind:'alert'},{kind:'innerHTML'},{handler:'other'},{de:message.de+' '},{en:message.en+' '},{line:2},{line:undefined}])assert.equal(moduleVerified(message,source,change),0,JSON.stringify(change));
 const quoted="'"+message.de+"'";
 const rejected={
  'second use on the same line':source.replace(call,call+call),
  'second use later':source+'function later(){\n '+call+'\n}\n',
  'second use split over lines':source+'function later(){\n '+(message.kind==='confirm'?'confirm(\n  '+quoted+'\n )':'node.textContent=\n  '+quoted)+';\n}\n',
  'second use with other quotes':source+'const label="'+message.de+'";\n',
  'second use in a template':source+'const label=`'+message.de+'`;\n',
  'only a line comment':source.replace(call,'// '+call),
  'line comment after code':source.replace(call,'step(); // '+call),
  'only a block comment':source.replace(call,'/* '+call+' */'),
  'block comment over lines':source.replace(call,'/* old:'+call+'\n*/'),
  'additional comment copy':source+'// '+call+'\n',
  'dynamic suffix':source.replace(call,use(message,'+name')),
  'dynamic prefix':source.replace(quoted,'name+'+quoted),
  'method on the text':source.replace(call,use(message,'.concat(name)')),
  'choice between texts':source.replace(quoted,'other?name:'+quoted),
  'moved line':source.replace(call,'\n '+call),
  'other handler':source.replace('function '+message.handler,'function elsewhere')
 };
 for(const [name,code] of Object.entries(rejected)){assert.notEqual(code,source,name);assert.equal(moduleVerified(message,code),0,name);}
});
test('other module assignments stay unverified even with a passing exact test',()=>{
 for(const other of [{...assignments[0],kind:'textContent',de:'Wunsch entfernen',en:'Remove wish'},{...assignments[0],kind:'textContent',file:'tools/wishes/gift-start.mjs'},{...wish,file:'tools/wishes/wish-worlds.mjs',handler:'render'},{file:'tools/budget/index.html',handler:'render',kind:'textContent',de:'Speichern',en:'Save'}])
  assert.equal(moduleVerified(other,moduleSource(other)),0,other.file+' '+other.de);
});
