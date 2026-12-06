const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
(async()=>{
 const root=path.resolve('.');
 const base='/shared/toolya/i18n/';
 const sourceHash='a'.repeat(64);
 const valid={locale:'fr',path:'/translated/fr/parking-spot/',approved:true,complete:true,semanticReview:true,mobileReview:true,privacyReview:true,sourceSha256:sourceHash,outputSha256:sourceHash};
 const fixture=[{key:'parking-spot',de:'/parkplatz-merker/',en:'/en/parking-spot/',variants:[valid,{...valid,locale:'es',path:'/translated/es/parking-spot/',approved:false}]}];
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname.startsWith(base)&&/^\/shared\/toolya\/i18n\/[a-z0-9-]+\.mjs$/.test(u.pathname)){
   const f=path.join(root,u.pathname.slice(1));if(!fs.existsSync(f)){res.writeHead(404);res.end();return}
   res.setHeader('content-type','text/javascript; charset=utf-8');res.end(fs.readFileSync(f));return;
  }
  if(['/parkplatz-merker/','/en/parking-spot/','/translated/fr/parking-spot/','/tools/parking/index.html'].includes(u.pathname)){
   const lang=u.pathname.startsWith('/en/')?'en':u.pathname.startsWith('/translated/fr/')?'fr':'de';
   res.setHeader('content-type','text/html; charset=utf-8');
   res.end(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><style>body{margin:0;font:16px system-ui}header{padding:10px;display:flex;flex-wrap:wrap;gap:8px}main{padding:12px}.ty-language-switcher{display:flex;flex-wrap:wrap;gap:6px;max-width:100%}input{max-width:90%}</style></head><body><header><span>Toolya</span><span class="ty-language-switcher"><a href="/parkplatz-merker/">DE</a><a href="/en/parking-spot/">EN</a></span></header><main><input value="PRIVATE"><p>Private fixture</p></main><script type="module">import {mountPublicLanguageSwitcher} from '${base}public-language-switcher.mjs';mountPublicLanguageSwitcher({manifest:${JSON.stringify(fixture)}});</script></body></html>`);return;
  }
  res.writeHead(404);res.end();
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch();
 const out='test-results/public-language-switcher';fs.mkdirSync(out,{recursive:true});
 try{
  for(const width of [320,390,412]){
   const ctx=await browser.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true});
   const external=[];await ctx.route('**/*',r=>{if(r.request().url().startsWith(origin+'/'))return r.continue();external.push(r.request().url());return r.abort()});
   try{
    const p=await ctx.newPage();await p.goto(origin+'/parkplatz-merker/?private=fixture');
    const ui=p.locator('[data-toolya-public-language]');await ui.waitFor();
    assert.equal(await ui.locator('option').count(),3);
    await ui.locator('select').selectOption('fr');
    assert(p.url().includes('?private=fixture'));
    assert.equal(await p.locator('input').inputValue(),'PRIVATE');
    await ui.locator('button').focus();assert(await ui.locator('button').evaluate(e=>e===document.activeElement));
    await p.screenshot({path:out+'/switcher-'+width+'.png'});
    await ui.locator('button').click();await p.waitForURL(origin+'/translated/fr/parking-spot/');
    assert.equal(await p.locator('html').getAttribute('lang'),'fr');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.equal(await p.evaluate(()=>localStorage.getItem('toolya-locale-v1')),null);
    await p.locator('[data-toolya-public-language] select').selectOption('de');
    await p.locator('[data-toolya-public-language] button').click();await p.waitForURL(origin+'/parkplatz-merker/');
    assert.equal(await p.evaluate(()=>localStorage.getItem('toolya-locale-v1')),'de');
    await p.goto(origin+'/tools/parking/index.html');await p.waitForLoadState('load');
    assert.equal(await p.locator('[data-toolya-public-language]').count(),0);
    assert.deepEqual(external,[]);
   }finally{await ctx.close()}
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
 console.log('PASS 3 mobile switcher fixtures, explicit navigation, unapproved locale excluded, no private query forwarding or authenticated route changes');
})().catch(e=>{console.error(e);process.exitCode=1});
