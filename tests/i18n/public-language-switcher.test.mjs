import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {parseHTML} from 'linkedom';
import {PUBLIC_LANGUAGE_RELEASES} from '../../shared/toolya/i18n/public-language-releases.mjs';
import {publicLanguageChoices,mountPublicLanguageSwitcher} from '../../shared/toolya/i18n/public-language-switcher.mjs';

const config=JSON.parse(readFileSync(new URL('../../docs/i18n/quality-config.json',import.meta.url)));
const excluded=new Set(['digital-estate','pet-health','legal','privacy']);
const pathFor=file=>'/'+file.replace(/index\.html$/,'');
const hash='a'.repeat(64);
const approved={locale:'fr',path:'/translated/fr/parking-spot/',approved:true,complete:true,semanticReview:true,mobileReview:true,privacyReview:true,sourceSha256:hash,outputSha256:hash};
const fixture=[{key:'parking-spot',de:'/parkplatz-merker/',en:'/en/parking-spot/',variants:[approved]}];
test('registry covers only explicitly eligible existing public guide routes',()=>{
 assert.deepEqual(PUBLIC_LANGUAGE_RELEASES.map(x=>({key:x.key,de:x.de,en:x.en})),config.marketingPages.filter(x=>!excluded.has(x.key)).map(x=>({key:x.key,de:pathFor(x.de),en:pathFor(x.en)})));
});
test('release manifest verifies source/output bytes and complete reviewed locale',()=>{
 for(const r of PUBLIC_LANGUAGE_RELEASES){
  const source=config.marketingPages.find(p=>p.key===r.key);
  for(const v of r.variants){
   assert.equal(v.approved,true);assert.equal(v.complete,true);assert.equal(v.semanticReview,true);assert.equal(v.mobileReview,true);assert.equal(v.privacyReview,true);
   assert.match(v.locale,/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/);
   assert.equal(v.path,`/translated/${v.locale}/${r.key}/`);
   assert.equal(createHash('sha256').update(readFileSync(new URL('../../'+source.de,import.meta.url))).digest('hex'),v.sourceSha256);
   const html=readFileSync(new URL('../..'+v.path+'index.html',import.meta.url));
   assert.equal(createHash('sha256').update(html).digest('hex'),v.outputSha256);
   const {document}=parseHTML(html.toString('utf8'));
   assert.equal(document.documentElement.lang,v.locale);
   assert.equal(document.querySelectorAll('script[src^="http"],form,iframe').length,0);
   assert.equal(document.querySelectorAll('main [lang="de"]').length,0);
  }
 }
});
test('no unapproved languages or changes to existing app routes',()=>{
 for(const r of PUBLIC_LANGUAGE_RELEASES){if(!r.variants.length){assert.deepEqual(publicLanguageChoices(r.de),[]);assert.deepEqual(publicLanguageChoices(r.en),[])}}
 for(const path of ['/tools/parking/index.html','/dashboard/','/admin/','/privacy.html','/digitaler-nachlass/','/translated/fr/parking-spot/','//evil.test/','/parkplatz-merker/?token=private'])assert.deepEqual(publicLanguageChoices(path),[]);
});
test('synthetic approved locale route and fail-closed review flags',()=>{
 assert.deepEqual(publicLanguageChoices('/parkplatz-merker/index.html',fixture).map(x=>x.locale),['de','en','fr']);
 assert.equal(publicLanguageChoices('/translated/fr/parking-spot/',fixture).find(x=>x.current).locale,'fr');
 for(const field of ['approved','complete','semanticReview','mobileReview','privacyReview','sourceSha256','outputSha256','path']){
  const broken=[{...fixture[0],variants:[{...approved,[field]:null}]}];
  assert.deepEqual(publicLanguageChoices('/parkplatz-merker/',broken),[]);
 }
 assert.deepEqual(publicLanguageChoices('/parkplatz-merker/',[{...fixture[0],variants:[{...approved,path:'https://evil.test/'}]}]),[]);
});
test('shared switcher mounts once; explicit navigation only, no private text or query',()=>{
 const {document}=parseHTML('<html><body><header><span class="ty-language-switcher"><a href="/parkplatz-merker/">DE</a></span></header><main><input value="private"><p>private note</p></main></body></html>');
 const calls=[],writes=[];
 const scope={location:{pathname:'/parkplatz-merker/',assign:p=>calls.push(p)},localStorage:{setItem:(k,v)=>writes.push([k,v])}};
 const ui=mountPublicLanguageSwitcher({doc:document,scope,manifest:fixture});
 assert(ui);assert.equal(mountPublicLanguageSwitcher({doc:document,scope,manifest:fixture}),null);
 assert.equal(calls.length,0);assert.equal(document.querySelector('input').value,'private');
 const select=ui.querySelector('select');select.querySelector('option[value="de"]').selected=false;select.querySelector('option[value="fr"]').selected=true;
 ui.querySelector('button').click();
 assert.deepEqual(calls,['/translated/fr/parking-spot/']);assert.deepEqual(writes,[]);
 assert.equal(document.querySelector('main p').textContent,'private note');
});


// GitHub Pages serves checked-in files even if the UI does not link to them.
// Keep every new public translation file behind the exact reviewed manifest.
function assertPublishedInventory(root, manifest){
 const expected=new Set();
 for(const record of manifest){
  for(const variant of record.variants){
   assert.equal(variant.approved,true,'unapproved variant in manifest');
   const path='translated/'+variant.locale+'/'+record.key+'/index.html';
   assert.equal(variant.path,'/'+path.slice(0,-10));
   assert(!expected.has(path),'duplicate translation release path: '+path);
   expected.add(path);
  }
 }
 const actual=new Set();
 const walk=dir=>{
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const file=join(dir,entry.name);
   assert(!entry.isSymbolicLink(),'symlink in translated public tree: '+file);
   if(entry.isDirectory())walk(file);
   else {
    assert(entry.isFile(),'non-regular file in translated public tree: '+file);
    actual.add(relative(root,file).split(sep).join('/'));
   }
  }
 };
 if(existsSync(join(root,'translated')))walk(join(root,'translated'));
 assert.deepEqual([...actual].sort(),[...expected].sort(),'published translation tree must exactly match approved manifest; keep drafts in test-results');
}
test('no directly reachable unapproved translation files on static hosting',()=>{
 assertPublishedInventory(fileURLToPath(new URL('../..',import.meta.url)),PUBLIC_LANGUAGE_RELEASES);
});

test('release inventory gate rejects orphan drafts and missing approved files',()=>{
 const root=mkdtempSync(join(tmpdir(),'toolya-public-language-'));
 try{
  assert.doesNotThrow(()=>assertPublishedInventory(root,[]));
  const folder=join(root,'translated','fr','parking-spot');
  mkdirSync(folder,{recursive:true});
  assert.throws(()=>assertPublishedInventory(root,fixture),/published translation tree/);
  writeFileSync(join(folder,'index.html'),'synthetic fixture');
  assert.throws(()=>assertPublishedInventory(root,[]),/published translation tree/);
  assert.doesNotThrow(()=>assertPublishedInventory(root,fixture));
  writeFileSync(join(folder,'draft.html'),'unapproved candidate');
  assert.throws(()=>assertPublishedInventory(root,fixture),/published translation tree/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
