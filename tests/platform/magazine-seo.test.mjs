import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {parseHTML} from 'linkedom';
const root=new URL('../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const m=JSON.parse(read('docs/magazine/routes.json'));
const sitemap=read('sitemap.xml');
const page=r=>parseHTML(read(r.slice(1)+'index.html')).document;
const attr=(d,s,a)=>d.querySelector(s)?.getAttribute(a);
test('magazine bilingual SEO contract',()=>{const urls=new Set(),titles=new Set(),descs=new Set();for(const lang of ['de','en']){const e=m.editions[lang],o=m.editions[lang==='de'?'en':'de'];const routes=[e.hub,e.author,...e.articles,...e.sections],others=[o.hub,o.author,...o.articles,...o.sections];assert.equal(e.articles.length,9);for(let i=0;i<routes.length;i++){const r=routes[i],d=page(r),url=m.origin+r;assert.ok(!urls.has(url));urls.add(url);assert.equal(d.documentElement.lang,lang);assert.equal(d.querySelectorAll('h1').length,1);assert.equal(attr(d,'link[rel=canonical]','href'),url);assert.equal(attr(d,'link[hreflang='+lang+']','href'),url);assert.equal(attr(d,'link[hreflang='+(lang==='de'?'en':'de')+']','href'),m.origin+others[i]);assert.ok(sitemap.includes('<loc>'+url+'</loc>'));assert.ok(!/noindex/.test(attr(d,'meta[name=robots]','content')));const title=d.querySelector('title').textContent,desc=attr(d,'meta[name=description]','content');assert.ok(title&&!titles.has(title));titles.add(title);assert.ok(desc&&!descs.has(desc));descs.add(desc);const schema=JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent);assert.equal(schema.url,url);assert.equal(schema['@type'],i===0?'Blog':i===1?'ProfilePage':i<11?'BlogPosting':'CollectionPage');if(i>1&&i<11){assert.equal(attr(d,'a[rel=author]','href'),e.author);assert.equal(schema.author.url,m.origin+e.author);assert.ok(d.querySelector('.mag-chapter-nav'));}for(const a of d.querySelectorAll('a[href],link[href],img[src]')){const v=a.getAttribute('href')||a.getAttribute('src');if(!v.startsWith('/')||v.startsWith('//'))continue;const p=v.split(/[?#]/)[0];assert.ok(existsSync(new URL(p.slice(1)+(p.endsWith('/')?'index.html':''),root)),r+' missing '+p);}}const full=page(e.reading);assert.match(attr(full,'meta[name=robots]','content'),/noindex/);assert.ok(!sitemap.includes('<loc>'+m.origin+e.reading+'</loc>'));assert.equal(full.querySelectorAll('article').length,9);const rss=read(e.hub.slice(1)+'feed.xml');for(const r of e.articles)assert.ok(rss.includes('<link>'+m.origin+r+'</link>'));}});

test('approved v4 header, original portraits and complete navigation',()=>{for(const lang of ['de','en']){const e=m.editions[lang],d=page(e.hub);assert.equal(d.querySelector('h1').textContent,'Toolya Inside');assert.equal(d.querySelectorAll('.overview-cards .tile').length,4);assert.equal(d.querySelectorAll('.nav a').length,5);assert.equal(attr(d,'.scene-home .scene-photo','src'),'/assets/toolya/inside/romi-toolya-toolina.webp');assert.equal(attr(d,'.scene-home .note','href'),e.author);assert.equal(attr(page(e.articles[0]),'.original-portrait','src'),'/assets/toolya/inside/romi-portrait.webp');assert.equal(attr(page(e.author),'.original-portrait','src'),'/assets/toolya/inside/romi-author.webp');assert.equal(page(e.sections[0]).querySelectorAll('.chapter-grid article').length,9);for(const route of [e.hub,e.author,e.reading,...e.articles,...e.sections]){const p=page(route);assert.ok(!p.querySelector('.preview'));assert.equal(attr(p,'main','tabindex'),'-1');for(const img of p.querySelectorAll('img[src]')){assert.ok(existsSync(new URL(img.getAttribute('src').slice(1),root)));}for(const link of p.querySelectorAll('a[href]')){const href=link.getAttribute('href');if(href.startsWith('/'))assert.ok(existsSync(new URL(href.split(/[?#]/)[0].slice(1)+(href.split(/[?#]/)[0].endsWith('/')?'index.html':''),root)),route+' broken '+href);}}}});

test('reading editions are reciprocal, intentional noindex and excluded from sitemap',()=>{
 for(const lang of ['de','en']){const other=lang==='de'?'en':'de',r=m.editions[lang].reading,d=page(r);assert.equal(d.documentElement.lang,lang);assert.equal(attr(d,'link[rel=canonical]','href'),m.origin+r);assert.equal(attr(d,'link[hreflang='+lang+']','href'),m.origin+r);assert.equal(attr(d,'link[hreflang='+other+']','href'),m.origin+m.editions[other].reading);assert.equal(attr(d,'meta[name=robots]','content'),'noindex,follow');assert.ok(!sitemap.includes('<loc>'+m.origin+r+'</loc>'));assert.equal(d.querySelectorAll('main article').length,9);}
});

test('approved magazine replay is idempotent, reversible and rejects incomplete patches',async()=>{
 const {mkdtempSync,mkdirSync,writeFileSync,rmSync,copyFileSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {fileURLToPath}=await import('node:url');const {spawnSync}=await import('node:child_process');
 const dir=mkdtempSync(join(tmpdir(),'toolya-magazine-replay-'));
 try{mkdirSync(join(dir,'en'));const names=['index.html','en/index.html'];const original=names.map(read);for(let i=0;i<names.length;i++)writeFileSync(join(dir,names[i]),original[i]);
 const run=(...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('scripts/replay-magazine-home.cjs',root)),dir,...args],{encoding:'utf8'});
 const adventure=(...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('scripts/replay-home-adventure.cjs',root)),dir,...args],{encoding:'utf8'});
 const manifest='assets/toolya/optimized/home-responsive.json', hasResponsive=existsSync(new URL(manifest,root));
 const responsive=(...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('scripts/replay-responsive-home.cjs',root)),dir,...args],{encoding:'utf8'});
 if(hasResponsive){
  const rows=JSON.parse(read(manifest));
  writeFileSync(join(dir,'.toolya-perf-candidate'),'');
  for(const p of new Set([manifest,...rows.flatMap(r=>[r.path,r.source])])){
   mkdirSync(join(dir,p.substring(0,p.lastIndexOf('/'))),{recursive:true});copyFileSync(new URL(p,root),join(dir,p));
  }
  writeFileSync(join(dir,'responsive.log'),'RESPONSIVE_MANIFEST '+JSON.stringify(rows.filter(r=>r.mode!=='original-copy'))+'\n');
  const reversed=responsive('--reverse');assert.equal(reversed.status,0,reversed.stderr);
 }
 const historical=adventure('--reverse');assert.equal(historical.status,0,historical.stderr);const editorial=names.map(n=>readFileSync(join(dir,n),'utf8'));
 assert.equal(run().status,0);for(let i=0;i<names.length;i++)assert.equal(readFileSync(join(dir,names[i]),'utf8'),editorial[i]);
 const reversed=run('--reverse');assert.equal(reversed.status,0,reversed.stderr);const replay=run();assert.equal(replay.status,0,replay.stderr);for(let i=0;i<names.length;i++)assert.equal(readFileSync(join(dir,names[i]),'utf8'),editorial[i]);
 const restored=adventure();assert.equal(restored.status,0,restored.stderr);if(hasResponsive){const promoted=responsive(join(dir,'responsive.log'));assert.equal(promoted.status,0,promoted.stderr);assert.equal(readFileSync(join(dir,manifest),'utf8'),read(manifest));}for(let i=0;i<names.length;i++)assert.equal(readFileSync(join(dir,names[i]),'utf8'),original[i]);
 if(hasResponsive)assert.equal(responsive('--reverse').status,0);
 assert.equal(adventure('--reverse').status,0);
 const patches=JSON.parse(read('docs/magazine/home-discovery-patch.json'));const [a,b]=patches['index.html'][3];writeFileSync(join(dir,'index.html'),editorial[0].replace(b,a));assert.notEqual(run().status,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('all four magazine section pairs have reciprocal canonical and language metadata',()=>{
 const de=m.editions.de.sections,en=m.editions.en.sections;assert.equal(de.length,4);assert.equal(en.length,4);
 for(let i=0;i<de.length;i++)for(const [lang,route,other] of [['de',de[i],en[i]],['en',en[i],de[i]]]){
  const d=page(route),otherLang=lang==='de'?'en':'de';assert.equal(d.documentElement.lang,lang);assert.equal(attr(d,'link[rel=canonical]','href'),m.origin+route);assert.equal(attr(d,'link[hreflang='+lang+']','href'),m.origin+route);assert.equal(attr(d,'link[hreflang='+otherLang+']','href'),m.origin+other);assert.doesNotMatch(attr(d,'meta[name=robots]','content')||'',/noindex/i);assert.ok(sitemap.includes('<loc>'+m.origin+route+'</loc>'));
 }
});

test('all magazine pages use the shared footer and link the top wordmark to Toolya home',()=>{for(const lang of ['de','en']){const e=m.editions[lang];for(const r of [e.hub,e.author,e.reading,...e.articles,...e.sections]){const d=page(r);assert.ok(d.documentElement.hasAttribute('data-toolya-magazine'),r);assert.equal(attr(d,'header .brand','href'),lang==='en'?'/en/':'/',r);assert.equal(d.querySelectorAll('footer').length,1,r);assert.ok(d.querySelector('footer.b3-footer'),r);assert.ok(d.querySelector('script[src^="/shared/toolya/platform.mjs"]'),r);assert.equal(d.querySelector('main .inside-social'),null,r);assert.ok(d.querySelector('footer a[data-toolya-footer-extra][href="'+e.hub+'feed.xml"]'),r);}}});


test('Inside RSS uses current public editorial metadata in both languages',()=>{
 for(const lang of ['de','en']){
  const e=m.editions[lang],rss=read(e.hub.slice(1)+'feed.xml');
  const xml=(s)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const channel=rss.slice(0,rss.indexOf('<item>'));
  assert.ok(channel.includes('<title>Toolya Inside</title>'));
  assert.ok(channel.includes('<description>'+xml(attr(page(e.hub),'meta[name=description]','content'))+'</description>'));
  assert.ok(channel.includes('<language>'+lang+'</language>'));
  assert.ok(channel.includes('<link>'+m.origin+e.hub+'</link>'));
  const items=[...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(x=>x[1]);
  assert.equal(items.length,e.articles.length);
  for(const [i,r] of e.articles.entries()){
   const d=page(r),item=items[i],url=m.origin+r;
   assert.ok(item.includes('<link>'+url+'</link>'),r);
   assert.ok(item.includes('<guid isPermaLink="true">'+url+'</guid>'),r);
   assert.ok(item.includes('<title>'+xml(d.querySelector('h1').textContent)+'</title>'),r);
   assert.ok(item.includes('<description>'+xml(attr(d,'meta[name=description]','content'))+'</description>'),r);
  }
 }
});
