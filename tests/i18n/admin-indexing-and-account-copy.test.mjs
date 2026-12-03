import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {dashboardText} from '../../shared/toolya/i18n/dashboard-copy.mjs';

const read = path => readFile(new URL('../../'+path,import.meta.url),'utf8');

test('administrator indexing presentation is reversible without changing links or claiming verification',async()=>{
 const source=await read('admin-stats-dashboard/stats.js');
 const start=source.indexOf('const indexingPages=');
 const end=source.indexOf('async function load()',start);
 assert.ok(start>=0&&end>start);
 const {document}=parseHTML('<html><body><div id="indexing-summary"></div><table><tbody id="indexing-rows"></tbody></table></body></html>');
 const $=id=>document.getElementById(id);
 const seen=[];
 const display=(node,render)=>{seen.push(render);render('en')};
 const tile=(title,value,detail)=>{
  const card=document.createElement('article');
  for(const [tag,text] of [['h3',title],['strong',value],['p',detail]]){
   const el=document.createElement(tag);el.textContent=text;card.append(el);
  }
  return card;
 };
 runInNewContext(source.slice(start,end)+'\nrenderIndexing()', {document,$,tile,display});
 const row=$('indexing-rows').firstElementChild,link=row.querySelector('a');
 assert.equal($('indexing-rows').children.length,11);
 assert.equal($('indexing-summary').querySelector('h3').textContent,'Google · requested');
 assert.equal(link.textContent,'Vehicle cost tracker');
 assert.equal(row.lastElementChild.textContent,'Not verified');
 assert.equal(link.href,'https://toolya.app/tools/car/index.html');
 for(const render of seen)render('de');
 assert.equal($('indexing-summary').querySelector('h3').textContent,'Google · beantragt');
 assert.equal(link.textContent,'Autokosten-Rechner');
 assert.equal(row.lastElementChild.textContent,'Nicht verifiziert');
 assert.equal(row.querySelector('a'),link);
 assert.equal(link.href,'https://toolya.app/tools/car/index.html');
});

test('dashboard signed-out guidance translates only the owned status',async()=>{
 const de='Melde dich an, um Aufgaben und Erinnerungen zu nutzen.';
 assert.match(await read('dashboard/dashboard.js'),/sync-detail[^\n]+Melde dich an, um Aufgaben und Erinnerungen zu nutzen/);
 assert.equal(dashboardText(de,'en'),'Sign in to use tasks and reminders.');
 assert.equal(dashboardText(de,'de'),de);
 assert.equal(dashboardText('Unabhängige Nutzereingabe','en'),'Unabhängige Nutzereingabe');
});

test('migration lockout sign-in label is bound to the existing reversible copy handler',async()=>{
 const source=await read('shared/helferlein-cloud-migration.js');
 const key='Mit dem ursprünglich zugeordneten Konto anmelden';
 assert.ok(source.includes("copy(loginButton,'"+key+"','aria-label')"));
 const dictionary=source.match(/const migrationCopy=Object\.freeze\((\{[^\n]+\})\);/)?.[1];
 assert.ok(dictionary);
 assert.equal(JSON.parse(dictionary)[key],'Sign in to the originally linked account');
});
