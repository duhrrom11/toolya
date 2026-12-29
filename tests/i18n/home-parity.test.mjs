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
  assert.equal(d.querySelectorAll('main #qMore .ty-question-cloud a').length,18);
  assert.equal(d.querySelector('#qMore').hasAttribute('hidden'),true);
  const routes=[...d.querySelectorAll('#toolsGrid .ty-card-guide')].map(a=>a.getAttribute('href'));
  for(const route of routes)assert.equal(cloud.filter(a=>a.getAttribute('href').split('#')[0]===route).length,2,route);
  for(const a of cloud){const [url,fragment]=a.getAttribute('href').split('#');const target=new URL('../..'+url+'index.html',import.meta.url);assert.ok(existsSync(target),url);if(fragment)assert.ok(parseHTML(readFileSync(target,'utf8')).document.getElementById(fragment),url+'#'+fragment);}
 }
 for(const d of [de,en]){
  const faq=[...d.querySelectorAll('.ty-home-faq details')];
  assert.equal(faq.length,20);
  assert.equal(d.querySelectorAll('.ty-home-faq details[open]').length,1);
  const graph=JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
  const structured=graph.find(n=>n['@type']==='FAQPage').mainEntity;
  assert.equal(structured.length,faq.length);
  for(let i=0;i<faq.length;i++){
   assert.equal(structured[i].name,faq[i].querySelector('summary').textContent);
   assert.equal(structured[i].acceptedAnswer.text,faq[i].querySelector('p').textContent);
  }
  assert.equal(d.querySelector('.ty-inside-header'),null);
 }
 for(const d of [de,en]){
  assert.ok(d.querySelector('#schiff a[href="'+(d===en?'/dashboard/?lang=en':'/dashboard/')+'"]'),'dashboard entry');
  for(const id of ['tools','how-it-works','anleitungen','toolDiscovery','toolsGrid','faq-title','ueber-toolya'])assert.ok(d.getElementById(id),'jump target '+id);
 }
 assert.ok(!existsSync(new URL('../../mascots.html',import.meta.url)));
 assert.ok(!existsSync(new URL('../../en/mascots.html',import.meta.url)));
 for(const a of guides){const url=a.getAttribute('href');assert.ok(url.startsWith('/en/'));assert.ok(existsSync(new URL('../..'+url+(url.endsWith('/')?'index.html':''),import.meta.url)),url);}
 assert.equal(en.querySelector('meta[name="robots"]').content,'index,follow');
 for(const a of en.querySelectorAll('.ty-tool-link'))assert.match(a.getAttribute('href'),/^\/tools\/.*\?lang=en$/);
});

test('home discovery precedes explainers in both locales and account labels match accessibility names',()=>{
 for(const path of ['index.html','en/index.html']){
  const d=page(path),english=path.startsWith('en/');
  const source=readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  const order=(a,b)=>Boolean(d.getElementById(a).compareDocumentPosition(d.querySelector(b))&4);
  assert.ok(order('toolDiscovery','#schiff'),'tool discovery follows the hero and precedes explanation panels');
  assert.ok(source.indexOf('id="toolsGrid"')<source.indexOf('id="schiff"'),'all tool cards precede the secondary panels');
  assert.equal(d.querySelector('#ty-connection'),null,'no technical connection badge in the public header');
  assert.match(source,english?/error \|\| user \? "Check account" : "Sign in"/:/error \|\| user \? "Konto prüfen" : "Anmelden"/);
  assert.match(source,english?/const action\s*=.*Sign in/:/const action\s*=.*Anmelden oder registrieren/);
 }
});


test('Luftschiff homepage: one page per language, two colour schemes, tool-first entry',()=>{
 for(const [name,lang] of [['index.html','de'],['en/index.html','en']]){
  const d=page(name);assert.ok(d.body.classList.contains('ty-luftschiff'));assert.ok(!d.body.classList.contains('ty-cyber-home'));
  // Light and dark are stylesheets of the same URL, never separate documents.
  for(const id of ['ty-farbe-hell','ty-farbe-dunkel'])assert.ok(existsSync(new URL('../..'+d.getElementById(id).getAttribute('href').split('?')[0],import.meta.url)),id);
  assert.equal(d.querySelector('link[rel=canonical]').getAttribute('href'),'https://toolya.app/'+(lang==='en'?'en/':''));
  const description=d.querySelector('meta[name=description]').getAttribute('content');assert.ok(description.length>=100&&description.length<=160,name+' '+description.length);
  const starts=[...d.querySelectorAll('[data-cta-location]')];assert.equal(starts.length,3);
  assert.ok(starts.every(a=>a.getAttribute('href')==='#toolDiscovery'),'start leads to the tools, not to sign-in');
  const panels=[...d.querySelectorAll('#toolsGrid > .tool-card')];assert.equal(panels.length,12);
  assert.equal(panels.filter(p=>!p.hasAttribute('hidden')).length,1);
  for(const p of panels){assert.equal(p.querySelectorAll('.ty-tool-link').length,1);assert.ok(p.querySelector('.about').textContent.length>150);assert.ok(existsSync(new URL('../../assets/toolya/luftschiff/'+p.dataset.clip+'.mp4',import.meta.url)));}
  for(const m of ['toolya','toolina'])assert.ok(d.querySelector('.ty-hero-stage img[src$="/'+m+'-640.webp"]'),m);
  assert.doesNotMatch(d.documentElement.outerHTML,/fonts\.googleapis|fonts\.gstatic/);
 }
 assert.match(page('index.html').body.textContent,/Amazon Wish List \(Wunschliste\)/);
});
