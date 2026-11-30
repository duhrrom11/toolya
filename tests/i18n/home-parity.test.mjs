import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {parseHTML} from 'linkedom';
const page=p=>parseHTML(readFileSync(new URL('../../'+p,import.meta.url),'utf8')).document;
test('English home preserves German tool IDs and existing English guide routes',()=>{
 const de=page('index.html'),en=page('en/index.html');
 const ids=d=>[...d.querySelectorAll('#toolsGrid .tool-card')].map(e=>e.dataset.id);
 assert.equal(ids(de).length,12);
 assert.deepEqual(ids(en),ids(de));
 for(const id of ['settingsModal','loginEmail','loginPassword','passwordRecoveryPanel','datensicherung','favoriteFeedback','toolDiscovery'])assert.ok(en.getElementById(id),id);
 const guides=[...en.querySelectorAll('#toolsGrid .ty-card-guide,.b3-dashboard-teaser .ty-dashboard-guide')];
 for(const d of [de,en])for(const card of d.querySelectorAll('#toolsGrid .tool-card')){assert.equal(card.querySelectorAll('.ty-card-guide').length,1);assert.equal(card.querySelector('.ty-tool-link .ty-card-guide'),null);}
 assert.equal(guides.length,13);
 for(const d of [de,en]){
  const cloud=[...d.querySelectorAll('.ty-question-cloud a')];
  assert.equal(cloud.length,24);
  assert.equal(d.querySelectorAll('header .ty-home-answers').length,0);
  assert.equal(d.querySelectorAll('main .ty-home-answers > .ty-question-cloud a').length,6);
  assert.equal(d.querySelectorAll('main .ty-question-more .ty-question-cloud a').length,18);
  assert.equal(d.querySelector('.ty-question-more').hasAttribute('open'),false);
  const routes=[...d.querySelectorAll('#toolsGrid .ty-card-guide')].map(a=>a.getAttribute('href'));
  for(const route of routes)assert.equal(cloud.filter(a=>a.getAttribute('href').split('#')[0]===route).length,2,route);
  for(const a of cloud){const [url,fragment]=a.getAttribute('href').split('#');const target=new URL('../..'+url+'index.html',import.meta.url);assert.ok(existsSync(target),url);if(fragment)assert.ok(parseHTML(readFileSync(target,'utf8')).document.getElementById(fragment),url+'#'+fragment);}
 }
 assert.ok(!existsSync(new URL('../../mascots.html',import.meta.url)));
 assert.ok(!existsSync(new URL('../../en/mascots.html',import.meta.url)));
 for(const a of guides){const url=a.getAttribute('href');assert.ok(url.startsWith('/en/'));assert.ok(existsSync(new URL('../..'+url+(url.endsWith('/')?'index.html':''),import.meta.url)),url);}
 assert.equal(en.querySelector('meta[name="robots"]').content,'index,follow');
 for(const a of en.querySelectorAll('.ty-tool-link'))assert.match(a.getAttribute('href'),/^\/tools\/.*\?lang=en$/);
});
