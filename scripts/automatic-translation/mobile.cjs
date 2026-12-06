const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
(async()=>{
 const root=path.resolve('test-results/m2m100-pilot');
 const report=[];const browser=await chromium.launch();
 try{
  for(const [name,settings] of [['320px',{viewport:{width:320,height:640},isMobile:true,hasTouch:true}],['iPhone Chromium emulation',devices['iPhone 13']],['Pixel Chromium emulation',devices['Pixel 7']]]){
   const ctx=await browser.newContext(settings);const external=[];
   await ctx.route('**/*',route=>{if(route.request().url().startsWith('file:'))return route.continue();external.push(route.request().url());return route.abort()});
   try{
    const page=await ctx.newPage();
    for(const lang of ['de','en','fr','es','pl','ar','ja']){
     const start=Date.now();await page.goto(pathToFileURL(path.join(root,lang+'.html')).href);await page.locator('article h1').waitFor();
     const metrics=await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir,viewport:innerWidth,scroll:document.documentElement.scrollWidth,resources:performance.getEntriesByType('resource').length,navMs:performance.getEntriesByType('navigation')[0]?.duration??null}));
     assert.equal(metrics.lang,lang);assert.equal(metrics.dir,lang==='ar'?'rtl':'ltr');assert(metrics.scroll<=metrics.viewport+1,JSON.stringify(metrics));assert.equal(await page.locator('script').count(),0);
     await page.locator('nav a[aria-current="page"]').focus();assert(await page.locator('nav a[aria-current="page"]').evaluate(el=>el===document.activeElement));
     assert.equal(external.length,0);
     report.push({name,lang,...metrics,localLoadMs:Date.now()-start,htmlBytes:fs.statSync(path.join(root,lang+'.html')).size});
     await page.screenshot({path:path.join(root,name.replace(/[^a-z0-9]/gi,'-')+'-'+lang+'.png'),fullPage:true});
    }
    await page.locator('nav a[lang="de"]').click();assert.equal(await page.locator('html').getAttribute('lang'),'de');
    for(const lang of ['de','en','fr','es','pl','ar','ja']){
     const start=Date.now();await page.goto(pathToFileURL(path.join(root,'integrated',lang+'.html')).href);await page.locator('main h1').waitFor();
     const metrics=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,resources:performance.getEntriesByType('resource').length}));
     assert(metrics.scroll<=metrics.viewport+1,JSON.stringify(metrics));assert.equal(await page.locator('main h1').getAttribute('lang'),lang);
     assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow');assert.equal(await page.locator('script,input,form,iframe').count(),0);
     assert.equal(external.length,0);assert.equal(await page.locator('a[href^="/"]').count(),0);
     report.push({name,lang,surface:'original-layout-partial-preview',...metrics,localLoadMs:Date.now()-start,htmlBytes:fs.statSync(path.join(root,'integrated',lang+'.html')).size});
     await page.screenshot({path:path.join(root,'integrated',name.replace(/[^a-z0-9]/gi,'-')+'-'+lang+'.png'),fullPage:true});
    }
    await page.locator('header nav a[lang="de"]').click();assert.equal(await page.locator('main h1').getAttribute('lang'),'de');
   }finally{await ctx.close()}
  }
 }finally{await browser.close();fs.writeFileSync(path.join(root,'mobile-report.json'),JSON.stringify(report,null,2))}
 console.log(JSON.stringify(report,null,2));
})().catch(err=>{console.error(err);process.exitCode=1});
