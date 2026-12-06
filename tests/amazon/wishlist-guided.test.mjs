import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {listLink, matchResult, normalizeSearch, searchPlan, sourceUrl} from '../../supabase/functions/wishlist-discovery/guided-model.mjs';
import {inspectList, inspectSource, websiteDetails} from '../../supabase/functions/wishlist-discovery/guided-source.mjs';

const doc=html=>parseHTML('<html lang="de"><head></head><body>'+html+'</body></html>').document;
const base='https://studio.example.com/support';
const empty=normalizeSearch();

test('selected countries, categories, localized searches and user keywords appear in a bounded plan',()=>{
 const filters=normalizeSearch({countries:['DE','AT','CH','CH','invalid'],categories:['creator','hobby','clubs'],
  terms:'Podcast, Kino',exact:'Studio Basel',exclusions:'Tierheim',alternatives:true});
 const plan=searchPlan(filters);
 for(const country of filters.countries){
  assert.deepEqual(new Set(plan.filter(x=>x.country===country&&!x.alternative).map(x=>x.category)),new Set(filters.categories));
 }
 assert.ok(plan.every(x=>x.query.includes('"Studio Basel"')&&x.query.includes('-"Tierheim"')));
 assert.ok(plan.some(x=>x.language==='fr'&&x.country==='CH'));
 assert.ok(plan.some(x=>x.query.includes('"Kino"')));
 assert.ok(plan.some(x=>x.alternative));
 const general=searchPlan(empty);
 assert.ok(general.find(x=>x.category===''));
 assert.ok(general.filter(x=>x.category!=='charity').length>general.filter(x=>x.category==='charity').length);
 assert.ok(searchPlan(normalizeSearch({source:base})).every(x=>x.query.includes('site:studio.example.com')));
});

test('one additional term accepts a full Amazon-style query without adding categories',()=>{
 const filters=normalizeSearch({terms:'Amazon "Wunschliste" "domina"'});
 assert.deepEqual(filters.terms,['domina']);
 const plan=searchPlan(filters);
 assert.equal(plan[0].query,'Amazon "Wunschliste" "domina"');
 assert.ok(plan.every(x=>x.category===''&&x.query.includes('"domina"')));
 assert.ok(searchPlan(normalizeSearch({countries:['DE']})).some(x=>x.query==='Amazon "Wunschliste" Deutschland'));
 assert.equal(matchResult({name:'Example',countryCode:'',categories:[],occasions:[],items:[]},filters,{fromSearch:true}),'match');
});

test('a country domain is a labelled hint and yields to address metadata',()=>{
 const page='https://studio.example.de/about';
 assert.deepEqual(websiteDetails(doc('<h1>Studio</h1>'),page).countryEvidence,{kind:'domain',value:'.de',source:page});
 assert.equal(websiteDetails(doc('<address>Studio, Österreich</address>'),page).countryEvidence.kind,'address');
 assert.equal(websiteDetails(doc('<address>Studio, Österreich</address>'),page).countryCode,'AT');
});

test('filtering requires actual country and item evidence and preserves exclusion reasons',()=>{
 const result={name:'Basel Podcast',evidence:'Unsere Wunschliste für Studio Zubehör',countryCode:'CH',categories:['creator'],occasions:['project'],items:['Mikrofon und Bastelmaterial']};
 const criteria=normalizeSearch({terms:'Podcast, Film',exact:'Studio Zubehör',countries:['CH','AT'],categories:['creator'],occasions:['project'],items:'Mikrofon'});
 assert.equal(matchResult(result,criteria),'match');
 assert.equal(matchResult({...result,countryCode:'DE'},criteria),'country');
 assert.equal(matchResult({...result,countryCode:''},criteria),'countryUnknown');
 assert.equal(matchResult({...result,countryCode:''},{...criteria,includeUnknown:true}),'match');
 assert.equal(matchResult({...result,items:[]},criteria),'itemsUnknown');
 assert.equal(matchResult(result,{...criteria,exclusions:['Studio Zubehör']}),'excluded');
 assert.equal(matchResult(result,{...criteria,terms:['Cast']}),'terms');
});

test('source parser finds direct links, plain text, buttons and bounded short links',async()=>{
 const {candidates,related}=await inspectSource({document:doc(`
   <script type="application/ld+json">{"@type":"Organization","name":"Basel Studio","url":"https://studio.example.com/","address":{"addressCountry":"Schweiz"},"logo":"/brand.png","sameAs":["https://linktr.ee/baselstudio"]}</script>
   <main><h1>Podcast Studio</h1>
   <p>Hier ist unsere Wunschliste <a href="https://www.amazon.de/hz/wishlist/ls/ALPHA123?ref_=wl_share">Wunschliste</a>.</p>
   <p>Weitere Wunschliste https://www.amazon.de/hz/wishlist/ls/BRAVO123.</p>
   <button data-href="/support/go">Wunschliste</button>
   <p>Wunschliste via <a href="https://amzn.to/demo">Kurzlink</a></p>
   <a href="/press">Presse</a>
   <a href="https://offsite.example.com/fake">Wunschliste</a>
   <a href="/donate">Spenden</a></main>
 `),base,filters:empty,resolveRedirect:async(url)=>{
  const alias=new URL(url);
  if(alias.pathname==='/support/go')return 'https://www.amazon.de/hz/wishlist/ls/CHARLIE123';
  if(alias.hostname==='amzn.to')return 'https://www.amazon.de/hz/wishlist/ls/DELTA123';
  throw Error('Unexpected alias');
 }});
 assert.deepEqual(candidates.map(x=>x.key),['ALPHA123','BRAVO123','CHARLIE123','DELTA123']);
 assert.ok(candidates.every(x=>x.countryCode==='CH'&&x.identity==='https://studio.example.com/'));
 assert.equal(candidates[0].imageOptions[0].url,'https://studio.example.com/brand.png');
 assert.match(candidates[0].evidence,/unsere Wunschliste/);
 assert.ok(related.includes('https://linktr.ee/baselstudio'));
 assert.ok(related.includes('https://studio.example.com/press'));
 assert.equal(related.some(x=>x.includes('offsite')),false);
});

test('unrelated list owners do not inherit the source website country or branding',async()=>{
 const document=doc(`<script type="application/ld+json">{"@type":"Organization","name":"Studio","url":"/","address":{"addressCountry":"DE"},"logo":"/logo.png"}</script>
  <a href="https://amazon.de/hz/wishlist/ls/ALPHA">Wunschliste von Beispielperson</a>`);
 const {candidates:[candidate]}=await inspectSource({document,base,filters:empty,resolveRedirect:async()=>null});
 assert.equal(candidate.name,'Beispielperson');
 assert.equal(candidate.identity,'');
 assert.equal(candidate.countryCode,'');
 assert.deepEqual(candidate.imageOptions,[]);
});

test('country and image metadata use explicit ownership and ignore generic preview banners',()=>{
 const {imageOptions,countryCode,identity}=websiteDetails(parseHTML(`<html lang="fr"><head>
  <meta property="og:image" content="/banner.jpg"><link rel="apple-touch-icon" href="/touch.png">
  </head><body><header><img src="/logo.svg" alt="Logo"></header><h1>Podcast</h1><p>France</p></body></html>`).document,base);
 assert.equal(countryCode,'');
 assert.equal(identity,'');
 assert.deepEqual(imageOptions.map(x=>x.url),['https://studio.example.com/logo.svg','https://studio.example.com/touch.png','https://studio.example.com/favicon.ico']);
});

test('list verification uses visible wishlist items and fails closed on private or unreadable lists',()=>{
 const publicList=inspectList(doc('<h1>Studio</h1><div id="g-items"><a id="itemName_A">Mikrofon</a></div><aside>Anzeige</aside>'),'Amazon');
 assert.deepEqual(publicList,{health:'public',items:['Mikrofon'],listTitle:'Studio'});
 assert.equal(inspectList(doc('<h1>Diese Liste ist privat</h1>'),'Amazon').health,'unavailable');
 assert.equal(inspectList(doc('<h1>Robot Check</h1>'),'Amazon').health,'unknown');
 assert.equal(inspectList(doc('<h1>Empty website</h1>'),'Amazon').health,'unknown');
 assert.equal(inspectList(doc('<h1>Christmas Wishlist</h1>'),'Giftster').health,'public');
});

test('alternate platforms are opt-in and accept only canonical public route shapes',()=>{
 assert.equal(listLink('https://www.giftster.com/gift/public/test1/?track=1'),null);
 assert.deepEqual(listLink('https://giftster.com/gift/public/test1/?track=1',true),
  {platform:'Giftster',key:'GIFTSTER:test1',market:'',url:'https://www.giftster.com/gift/public/test1/'});
 assert.equal(listLink('https://www.giftster.com/gift/private/test1/',true),null);
 assert.equal(listLink('https://throne.com/CreatorTest/wishlist',true)?.key,'THRONE:creatortest');
 assert.equal(listLink('https://throne.com/about',true),null);
 for(const url of ['http://example.org','https://localhost','https://127.0.0.1','https://user@site.org','https://example.org:9000','https://example.org.'])assert.equal(sourceUrl(url),'');
});
