// Full tracked HTML inventory. Candidate flags are deliberately not WCAG conformance claims.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..');
test('inventory all tracked non-fixture HTML pages and produce accessibility review candidates',()=>{
 const paths=execFileSync('git',['ls-files','-z','--','*.html'],{cwd:root,encoding:'utf8'}).split('\0').filter(p=>p&&!p.startsWith('tests/')).sort();
 const rows=[];
 for(const path of paths){
  const doc=parseHTML(readFileSync(resolve(root,path),'utf8')).document;
  const nodes=[...doc.querySelectorAll('[id]')],ids=new Map();
  for(const node of nodes)ids.set(node.id,(ids.get(node.id)||0)+1);
  const labelled=new Set([...doc.querySelectorAll('label[for]')].map(e=>e.getAttribute('for')));
  const fields=[...doc.querySelectorAll('input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]),select,textarea')];
  const noLabel=fields.filter(e=>!e.closest('label')&&!labelled.has(e.id)&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).map(e=>e.id||e.getAttribute('name')||e.tagName);
  const noAlt=[...doc.querySelectorAll('img:not([alt])')].map(e=>e.id||e.getAttribute('src')||'img');
  const emptyButtons=[...doc.querySelectorAll('button')].filter(e=>!e.textContent.trim()&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')&&!e.getAttribute('title')).map(e=>e.id||'button');
  rows.push({path,language:doc.documentElement?.lang||doc.documentElement?.getAttribute('lang')||null,title:doc.title||null,h1:doc.querySelectorAll('h1').length,main:doc.querySelectorAll('main').length,viewport:!!doc.querySelector('meta[name=viewport]'),redirect:!!doc.querySelector('meta[http-equiv=refresh]'),fields:fields.length,unlabelledCandidates:noLabel,imagesWithoutAlt:noAlt,unnamedButtonCandidates:emptyButtons,duplicateIds:[...ids].filter(([,n])=>n>1).map(([id])=>id)});
 }
 assert.ok(paths.length>=100,'complete tracked HTML inventory expected');
 assert.equal(rows.length,paths.length);
 assert.deepEqual(rows.flatMap(r=>r.unlabelledCandidates.map(id=>r.path+'#'+id)),[],'all static form fields have explicit names');
 mkdirSync(resolve(root,'test-results/i18n-quality'),{recursive:true});
 writeFileSync(resolve(root,'test-results/i18n-quality/sitewide-accessibility-inventory.json'),JSON.stringify({scope:'static markup only; runtime, visibility, accessible name computation and manual WCAG review remain separate',total:rows.length,pages:rows},null,2));
 console.log('Sitewide accessibility inventory: '+JSON.stringify({pages:rows.length,unlabelledCandidates:rows.reduce((n,r)=>n+r.unlabelledCandidates.length,0),imagesWithoutAlt:rows.reduce((n,r)=>n+r.imagesWithoutAlt.length,0),duplicateIdPages:rows.filter(r=>r.duplicateIds.length).length}));
});
