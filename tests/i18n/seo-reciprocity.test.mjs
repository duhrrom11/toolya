import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseHTML} from 'linkedom';
import {verifiedPublicPair} from '../../scripts/i18n-public-pairs.mjs';

const root=resolve(import.meta.dirname,'../..');
const config=JSON.parse(readFileSync(resolve(root,'docs/i18n/quality-config.json'),'utf8'));
const expectedUrl=path=>'https://toolya.app/'+(path.endsWith('index.html')?path.slice(0,-10):path);
const sourcePage=path=>parseHTML(readFileSync(resolve(root,path),'utf8')).document;

test('all 16 public DE/EN marketing pages have reciprocal hreflang and self-canonical links',()=>{
 assert.equal(config.marketingPages.length,16);
 for(const pair of config.marketingPages){
  const expected={de:expectedUrl(pair.de),en:expectedUrl(pair.en)};
  for(const locale of ['de','en']){
   const path=pair[locale],document=sourcePage(path);
   assert.equal(document.documentElement.getAttribute('lang'),locale,path+' language');
   const canonical=document.head.querySelector('link[rel="canonical"]');
   assert.ok(canonical,path+' missing canonical');
   assert.equal(canonical.getAttribute('href'),expected[locale],path+' canonical');
   for(const lang of ['de','en']){
    const matching=[...document.head.querySelectorAll('link[rel="alternate"][hreflang]')]
      .filter(el=>el.getAttribute('hreflang')===lang);
    assert.equal(matching.length,1,path+' missing or duplicate '+lang+' hreflang');
    assert.equal(matching[0].getAttribute('href'),expected[lang],path+' wrong '+lang+' URL');
   }
   assert.ok(document.head.querySelector('meta[property="og:title"]'),path+' OG title');
   assert.ok(document.head.querySelector('meta[property="og:description"]'),path+' OG description');
   if(locale==='en'){
    const robots=document.head.querySelector('meta[name="robots"]')?.getAttribute('content')||'';
    assert.doesNotMatch(robots,/\bnoindex\b/i,path+' must be indexable after release approval');
    assert.match(robots,/\bindex\b/i,path+' explicit indexing directive');
   }
  }
 }
});

test('Labs pairs count only with correct reciprocal language metadata and both files',()=>{
 const pairs=[['labs/index.html','en/labs/index.html'],['labs/erste-nacht/index.html','en/labs/first-night/index.html']];
 const read=path=>readFileSync(resolve(root,path),'utf8');
 for(const [de,en] of pairs){
  const has=path=>[de,en].includes(path);
  assert.equal(verifiedPublicPair(de,en,{has,read}),true,de);
  assert.equal(verifiedPublicPair(de,en,{has:path=>path===de,read}),false,'missing English counterpart');
  const corrupt=(before,after)=>path=>path===en?read(path).replace(before,after):read(path);
  assert.equal(verifiedPublicPair(de,en,{has,read:corrupt('lang="en"','lang="de"')}),false,'wrong document language');
  assert.equal(verifiedPublicPair(de,en,{has,read:corrupt('rel="canonical"','rel="invalid"')}),false,'missing canonical');
  assert.equal(verifiedPublicPair(de,en,{has,read:corrupt('hreflang="de"','hreflang="fr"')}),false,'missing reciprocal alternate');
 }
});


test('Connect guides link to each other in the same language without changing tool entry routes',()=>{
 const groups=[
  {budget:'haushaltsbuch',sources:['autokosten','parkplatz-merker','tiergesundheit']},
  {budget:'en/household-budget',sources:['en/vehicle-costs','en/parking-spot','en/pet-health']}
 ];
 const sitemap=readFileSync(resolve(root,'sitemap.xml'),'utf8');
 for(const {budget,sources} of groups){
  const paths=[budget,...sources];
  for(const path of paths){
   const document=sourcePage(path+'/index.html');
   const targets=path===budget?sources:[budget];
   for(const target of targets){
    assert.ok(sitemap.includes('<loc>https://toolya.app/'+target+'/</loc>'),target);
    const links=[...document.querySelectorAll('main a[href]')].filter(a=>a.getAttribute('href')==='/'+target+'/');
    assert.ok(links.some(a=>a.textContent.trim()&&!a.hasAttribute('hidden')&&!a.hasAttribute('target')&&!/\bnofollow\b/i.test(a.getAttribute('rel')||'')),path+' missing contextual link to '+target);
   }
  }
 }
});
