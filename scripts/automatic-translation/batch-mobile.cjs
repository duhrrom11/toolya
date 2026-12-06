const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const root=path.resolve('test-results/translation-batch');
 const report=JSON.parse(fs.readFileSync(path.join(root,'report.json'),'utf8'));
 assert.equal(report.release_approved,false);
 const browser=await chromium.launch();
 const checks=[];
 try{
  for(const width of [320,390,412]){
   const ctx=await browser.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true});
   const external=[];
   await ctx.route('**/*',r=>{if(r.request().url().startsWith('file:'))return r.continue();external.push(r.request().url());return r.abort()});
   try{
    const page=await ctx.newPage();
    for(const [key,entry] of Object.entries(report.pages)){
     for(const lang of Object.keys(report.languages)){
      const start=Date.now();await page.goto(pathToFileURL(path.join(root,key,lang+'.html')).href);await page.locator('main').waitFor();
      const m=await page.evaluate(l=>({width:innerWidth,scroll:document.documentElement.scrollWidth,translated:document.querySelectorAll('main [lang="'+l+'"]').length,resources:performance.getEntriesByType('resource').length}),lang);
      assert(m.scroll<=m.width+1,JSON.stringify({key,lang,...m}));
      assert.equal(m.translated,entry.translated_occurrences[lang]);
      assert.equal(await page.locator('script,input,form,iframe').count(),0);
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow');
      assert.equal(external.length,0);
      await page.locator('header nav[aria-label="Sprache"] a[aria-current="page"]').focus();
      assert(await page.locator('header nav[aria-label="Sprache"] a[aria-current="page"]').evaluate(el=>document.activeElement===el));
      checks.push({width,key,lang,...m,localLoadMs:Date.now()-start});
      if(width===390)await page.screenshot({path:path.join(root,key,lang+'-390.png'),fullPage:true});
      assert.equal(await page.locator('header nav[aria-label="Pilot-Seiten"] a').count(),Object.keys(report.pages).length);
      const next=Object.keys(report.pages).find(k=>k!==key);
      if(next){await page.locator('header nav[aria-label="Pilot-Seiten"] a').filter({hasText:next}).click();assert(page.url().endsWith('/'+next+'/'+lang+'.html'));}
      await page.locator('header nav[aria-label="Sprache"] a[lang="de"]').click();
      assert.equal(await page.locator('main [lang="'+lang+'"]').count(),0);
     }
    }
   }finally{await ctx.close()}
  }
 }finally{await browser.close();fs.writeFileSync(path.join(root,'mobile.json'),JSON.stringify(checks,null,2))}
 console.log(JSON.stringify({checks:checks.length,minMs:Math.min(...checks.map(x=>x.localLoadMs)),maxMs:Math.max(...checks.map(x=>x.localLoadMs))}));
})().catch(e=>{console.error(e);process.exitCode=1});
