import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync,lstatSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import {parseHTML} from 'linkedom';
import {generatedAppSourceEntries} from '../../shared/toolya/i18n/generated-app-contract.mjs';
import {GENERATED_APP_RELEASES} from '../../shared/toolya/i18n/generated-app-releases.mjs';
import {loadGeneratedAppResources,generatedAppExact,verifyGeneratedAppBytes} from '../../shared/toolya/i18n/generated-app-loader.mjs';
import {requestedGeneratedSurfaceLocale,applyGeneratedSurfaceLabels,restoreGeneratedSurfaceLabels} from '../../shared/toolya/i18n/generated-app-surfaces.mjs';
import {mountPublicHome,mountGeneratedPublicHome} from '../../shared/toolya/i18n/public-home.mjs';

const rows=generatedAppSourceEntries();
const hash=b=>createHash('sha256').update(b).digest('hex');
const sourceSha256=hash(JSON.stringify(rows));
const bundle={schema:1,locale:'fr',sourceSha256,complete:true,semanticReview:true,privacyReview:true,mobileReview:true,
 entries:rows.map((r,i)=>({...r,output:'Synthetic label '+i,model:'fixture',revision:'a'.repeat(40),structuralValid:true}))};
const bytes=new TextEncoder().encode(JSON.stringify(bundle));
const record={locale:'fr',sourceSha256,outputSha256:hash(bytes),approved:true,surfaceReviews:{marketing:true,dashboard:true}};
const opts={manifest:[record],crypto:webcrypto,fetcher:async()=>({ok:true,headers:new Headers(),arrayBuffer:async()=>bytes.buffer})};
function source(path){return parseHTML(readFileSync(new URL('../../'+path,import.meta.url),'utf8')).document;}
function instance(){const data=new Map();return {isInitialized:true,addResourceBundle(l,n,r){data.set(l+'|'+n,r)},getResource(l,n,k){return data.get(l+'|'+n)?.[k]}};}
test('actual dashboard markup: 25 explicit calendar and navigation bindings are reversible and do not touch controls or records',async()=>{
 const doc=source('dashboard/index.html'),i=instance();
 assert(await loadGeneratedAppResources(i,'fr',opts));
 const marked=[...doc.querySelectorAll('[data-i18n-generated-dashboard],[data-i18n-generated-dashboard-aria]')];
 assert.equal(marked.length,25);
 const sources=rows.filter(r=>r.namespace==='dashboard');
 assert.equal(sources.length,22);
 assert.deepEqual(new Set(marked.map(el=>el.getAttribute('data-i18n-generated-dashboard')||el.getAttribute('data-i18n-generated-dashboard-aria'))),new Set(sources.map(r=>r.key)));
 const originalLinks=[...doc.querySelectorAll('a[href]')].map(e=>e.getAttribute('href'));
 const original=marked.map(el=>[el.textContent,el.getAttribute('aria-label'),el.getAttribute('lang')]);
 const user=doc.querySelector('#calendar-grid');assert(user);user.innerHTML='<span data-i18n-generated-dashboard="Heute">Heute</span>';
 const input=doc.querySelector('#reminder-text');assert(input);input.value='Heute';
 const before=user.innerHTML;
 assert.equal(applyGeneratedSurfaceLabels(doc,'dashboard','fr',(...args)=>generatedAppExact(i,...args)),25);
 for(const el of marked)assert.equal(el.getAttribute('lang'),'fr');
 assert.equal(user.innerHTML,before);assert.equal(input.value,'Heute');
 assert.equal(doc.documentElement.lang,'de');
 assert.deepEqual([...doc.querySelectorAll('a[href]')].map(e=>e.getAttribute('href')),originalLinks);
 const button=doc.querySelector('[data-calendar-move="-1"]');
 assert.equal(button.textContent,'‹');
 assert.match(button.getAttribute('aria-label'),/^Synthetic label/);
 restoreGeneratedSurfaceLabels(doc,'dashboard');
 assert.deepEqual(marked.map(el=>[el.textContent,el.getAttribute('aria-label'),el.getAttribute('lang')]),original);
 assert.equal(user.innerHTML,before);assert.equal(input.value,'Heute');
});
test('real DE and EN home markup uses the same verified static catalogue, unknown keys and URLs remain unchanged',async()=>{
 for(const path of ['index.html','en/index.html']){
  const doc=source(path);
  const scope={location:new URL('https://toolya.app/'+(path==='index.html'?'':'en/')+'?lang=fr&private=example')};
  // Match the actual entrypoint: reviewed DE/EN static rendering runs first.
  mountPublicHome(doc,scope.location,null);
  const known=new Set(rows.filter(r=>r.namespace==='marketing').map(r=>r.key));
  const all=[...doc.querySelectorAll('[data-i18n-marketing]')];
  const expected=all.filter(el=>known.has(el.dataset.i18nMarketing));
  assert(expected.length>=5);
  const links=[...doc.querySelectorAll('a[href]')].map(e=>e.getAttribute('href'));
  const other=all.filter(e=>!known.has(e.dataset.i18nMarketing)).map(e=>[e,e.textContent]);
  let requests=0;
  assert.equal(await mountGeneratedPublicHome(doc,scope,[],{fetcher:()=>{throw Error('Unexpected request')}}),0);
  assert.equal(await mountGeneratedPublicHome(doc,scope,[record],{...opts,fetcher:async(url,settings)=>{
   requests++;assert(!url.search&&!url.hash);assert.equal(settings.credentials,'omit');
   return opts.fetcher();
  }}),expected.length);
  assert.equal(requests,1);
  assert(expected.every(e=>e.getAttribute('lang')==='fr'&&e.textContent.startsWith('Synthetic label')));
  for(const [el,text] of other)assert.equal(el.textContent,text);
  assert.deepEqual([...doc.querySelectorAll('a[href]')].map(e=>e.getAttribute('href')),links);
 }
});
test('scope, unapproved locale, changed source, and incomplete lookup cannot activate generated UI',()=>{
 const scope={location:{search:'?lang=fr'}};
 assert.equal(requestedGeneratedSurfaceLocale(scope,'dashboard',[]),null);
 assert.equal(requestedGeneratedSurfaceLocale(scope,'dashboard',[{...record,surfaceReviews:{marketing:true}}]),null);
 assert.equal(requestedGeneratedSurfaceLocale(scope,'dashboard',[record]),'fr');
 const doc=parseHTML('<html lang="de"><body><p data-i18n-generated-dashboard="Heute">Heute</p><p data-i18n-generated-dashboard="Woche">Woche</p><div data-user-content><span data-i18n-generated-dashboard="Heute">Heute</span></div><p data-i18n-generated-dashboard="Tag">Other content</p></body></html>').document;
 const before=doc.toString();
 assert.equal(applyGeneratedSurfaceLabels(doc,'dashboard','fr',(_l,_n,k)=>k==='Heute'?'Fixture today':null),0);
 assert.equal(doc.toString(),before);
 assert.equal(applyGeneratedSurfaceLabels(doc,'dashboard','fr',()=>'<script>'),0);
 assert.equal(doc.toString(),before);
});
test('every released app catalogue file must be exactly registered and hash verified',async()=>{
 const dir=new URL('../../shared/toolya/i18n/generated-app/',import.meta.url);
 const expected=new Map(GENERATED_APP_RELEASES.map(r=>[r.locale+'.json',r]));
 const names=existsSync(dir)?readdirSync(dir).sort():[];
 assert.deepEqual(names,[...expected.keys()].sort());
 for(const name of names){
  const file=new URL(name,dir);assert(lstatSync(file).isFile()&&!lstatSync(file).isSymbolicLink());
  assert(await verifyGeneratedAppBytes(new Uint8Array(readFileSync(file)),expected.get(name),webcrypto));
 }
});
