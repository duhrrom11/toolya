import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const read=path=>readFileSync(resolve(import.meta.dirname,'../../'+path),'utf8');
const trialTools=['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants'];

test('every tool can be tried without an account and says how to save',()=>{
 for(const slug of trialTools){
  const html=read('tools/'+slug+'/index.html');
  const trial=html.indexOf('/shared/toolya/trial-mode.js'),gate=html.search(/auth-page-gate\.js\?v=[^"]+" data-trial="1"/),client=html.indexOf('shared/toolya/supabase-client.js');
  assert.ok(client>0&&trial>client&&gate>trial,slug+' loads client, trial mode and gate in this order');
  assert.match(html,/ohne Anmeldung ausprobieren\. Zum dauerhaften Speichern brauchst du ein kostenloses Toolya-Konto/,slug);
  assert.match(html,/You can try this tool without signing in\. To save permanently you need a free Toolya account/,slug);
 }
 const estate=read('tools/estate/index.html');
 assert.match(estate,/id="login-panel"/);assert.match(estate,/id="estate-trial"/);
 const wishes=read('tools/wishes/public.html');
 assert.match(wishes,/auth-page-gate\.js\?v=[^"]+" data-scope="selected" data-public="1"/);
 assert.doesNotMatch(wishes,/data-toolya-auth-required/);
 for(const [page,copy] of [['index.html',/Alle zwölf Tools kannst du ohne Anmeldung ausprobieren/],['en/index.html',/You can try all twelve tools without signing in/]]){
  const html=read(page);assert.match(html,copy);
  assert.doesNotMatch(html,/openSettings\(\{ toolAccess: true \}\)/,'tool links open directly');
 }
});

test('both cake-pan calculators work without an account check',()=>{
 for(const page of ['backform-rechner/index.html','en/cake-pan-calculator/index.html'])
  assert.doesNotMatch(read(page),/data-toolya-auth-required|auth-page-gate\.js|toolya-auth-pending/,page);
});

test('every backup and export entry point is part of Premium',()=>{
 const gate=read('shared/toolya/premium-export.js');
 for(const slug of trialTools){
  const html=read('tools/'+slug+'/index.html');
  assert.match(html,/\/shared\/toolya\/premium-export\.js/,slug);
  // Jede Funktion, die eine Datei erzeugt und über window erreichbar ist, muss gesperrt sein.
  for(const [,name] of html.matchAll(/^ {8}(?:async )?function (export\w+|download\w+)\(/gm))
   assert.ok(gate.includes("'"+name+"'"),slug+': '+name+' is not gated');
 }
 for(const page of ['index.html','en/index.html','tools/wishes/public.html','tools/wishes/report.html','tools/wishes/gift-analytics.html'])
  assert.match(read(page),/premium-export\.js/,page);
 for(const [file,mark] of [['tools/budget/budget-capture-ui.mjs',/download\.dataset\.premiumExport/],['tools/budget/clever-ui.js',/downloadReminder\(item\),'cs-outline'\)\.dataset\.premiumExport/],['tools/baking/backstudio.js',/id="bs-shopping-export"[^>]*data-premium-export/],['tools/baking/backstudio-pro.js',/exportMemory\)\.dataset\.premiumExport/],['tools/wishes/directory-card-editor.mjs',/\[img,pdf,print\]\)output\.dataset\.premiumExport/]])
  assert.match(read(file),mark,file);
 assert.match(read('tools/moving/index.html'),/\(exportBackup\.safetyCopy\|\|exportBackup\)\(\)/,'the safety copy before a restore stays free');
 for(const [page,copy] of [['premium-terms.html',/Kopie deiner eigenen Daten bekommst du auf Anfrage/],['en/premium-terms.html',/request a free copy of your own data/]])assert.match(read(page),copy);
});
