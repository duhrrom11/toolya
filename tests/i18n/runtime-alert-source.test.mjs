import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveStaticAlertLine} from '../browser/runtime-alert-source.mjs';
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
