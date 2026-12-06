const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const root=path.resolve(process.argv[2] || 'test-results/full-guide');
 const r=JSON.parse(fs.readFileSync(path.join(root,'report.json'),'utf8'));
 assert.equal(r.release_approved,false);
 const b=await chromium.launch();
 const checks=[];
 try{
 for(const width of [320,390,412]){
 const c=await b.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true});
 const external=[];await c.route('**/*',q=>/^(file:|data:)/.test(q.request().url())?q.continue():(external.push(q.request().url()),q.abort()));
 try{const p=await c.newPage();
 for(const lang of ['fr','es','de']){
 const started=Date.now();
 await p.goto(pathToFileURL(path.join(root,lang+'.html')).href);
 assert.equal(await p.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow');
 assert.equal(await p.locator('script,form,input,iframe').count(),0);
 assert.equal(await p.locator('a[href^="/"],a[href^="http"]').count(),0);
 assert(await p.locator('strong').count()>0);
 assert(await p.locator('meta[name=description]').getAttribute('content'));
 assert.equal(await p.locator('img').count(),r.image_count??2);
 assert(await p.evaluate(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(external.length,0);
 if(r.page&&r.page!=='moving-boxes'){
  assert.equal(await p.locator('[data-translation-review-only]').count(),r.review_only.length);
  assert(await p.locator('[data-translation-review-only]').evaluateAll(nodes=>nodes.every(n=>n.getAttribute('lang')==='de')));
  assert(await p.locator('a[href^="#"]').evaluateAll(nodes=>nodes.every(n=>document.getElementById(n.getAttribute('href').slice(1)))));
  assert.equal(await p.locator('html').getAttribute('lang'),'de');
 }
 assert.equal(await p.locator('nav[aria-label="Language / Sprache"] a').count(),3);
 await p.locator('nav[aria-label="Language / Sprache"] a').first().focus();
 assert(await p.locator('nav[aria-label="Language / Sprache"] a').first().evaluate(e=>e===document.activeElement));
 checks.push({width,lang,localMs:Date.now()-started});
 if(width===390)await p.screenshot({path:path.join(root,lang+'-390.png'),fullPage:true});
 }
 }finally{await c.close()}
 }
 }finally{await b.close()}
 fs.writeFileSync(path.join(root,'mobile.json'),JSON.stringify(checks,null,2));
 console.log(JSON.stringify({checks:checks.length}));
})().catch(e=>{console.error(e);process.exitCode=1});
