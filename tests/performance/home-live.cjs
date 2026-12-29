// Read-only production acceptance. The checkout must match the served release.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto'),{chromium}=require('playwright');
const origin='https://toolya.app';
const report=path.resolve(process.argv[2]||'test-results/home-live');
fs.mkdirSync(report,{recursive:true});
const rows=JSON.parse(fs.readFileSync('assets/toolya/optimized/home-responsive.json','utf8'));
const cyberRows=JSON.parse(fs.readFileSync('assets/toolya/optimized/home-cyber-responsive.json','utf8'));
const sw=fs.readFileSync('sw.js','utf8');
const allow=JSON.parse(sw.match(/const PERF_ASSETS = (\{[^\n]+\});/)[1]);
const version=sw.match(/const PERF_CACHE = '([^']+)';/)[1];
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
// Seit dem Luftschiff-Design hat die Startseite eigene Bilder und kein Inside-Foto mehr.
const ship=fs.readFileSync('index.html','utf8').includes('ty-luftschiff');
const shipDir='/assets/toolya/luftschiff/',shipHeroes=['hochkant','960','1920'].map(n=>shipDir+'luftschiff-'+n+'.webp');
const shipFiles=ship?[...shipHeroes,'/assets/toolya-luftschiff.css','/assets/toolya-luftschiff-hell.css','/assets/toolya-luftschiff-dunkel.css','/assets/toolya-luftschiff.js'].map(p=>[p,p.slice(1)]):[];
const targets=[['/','index.html'],['/en/','en/index.html'],['/sw.js','sw.js'],...Object.keys(allow).map(p=>[p,p.slice(1)]),['/assets/toolya-cyber-home.css','assets/toolya-cyber-home.css'],['/assets/toolya/home/cyber-city.svg','assets/toolya/home/cyber-city.svg'],...shipFiles];
async function verify([url,file]){
 const local=fs.readFileSync(file),expected=hash(local);
 if(Object.hasOwn(allow,url))assert.equal(expected,allow[url]);
 const r=await fetch(origin+url,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'cache-control':'no-cache'}});
 assert.equal(r.status,200,url+' status');
 assert.equal(r.url,origin+url);
 const actual=Buffer.from(await r.arrayBuffer());
 assert.equal(hash(actual),expected,url+' served bytes must match release');
 const type=r.headers.get('content-type')||'',cacheControl=r.headers.get('cache-control')||'';
 if(url.endsWith('.webp'))assert.match(type,/^image\/webp\b/i);
 if(url.endsWith('.css'))assert.match(type,/^text\/css\b/i);
 if(url.endsWith('.js'))assert.match(type,/^(application|text)\/(javascript|ecmascript)\b/i);
 if(Object.hasOwn(allow,url))assert.doesNotMatch(cacheControl,/private|no-store/i);
 return {url,status:r.status,sha256:expected,bytes:actual.length,type,cacheControl,etag:r.headers.get('etag')};
}
(async()=>{
 // Pages and production-health are triggered independently by main. Poll only
 // the three public release files, then verify every allowlisted asset.
 let ready=false;
 for(let attempt=1;attempt<=24;attempt++){
  try{await Promise.all(targets.slice(0,3).map(verify));ready=true;break;}
  catch(error){console.log('LIVE_RELEASE_WAIT',attempt,error.message);if(attempt<24)await new Promise(r=>setTimeout(r,15000));}
 }
 assert.ok(ready,'Production HTML and SW did not converge to checkout');
 const assets=[];
 for(const t of targets){const v=await verify(t);assets.push(v);console.log('LIVE_RELEASE_ASSET',JSON.stringify(v));}
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE toolya.app']});
 const views=[],warm=[];
 try{
  for(const locale of ['de','en'])for(const width of [320,390,1440]){
   const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:width===390?2:1,serviceWorkers:'block',reducedMotion:'reduce'});
   try{
    await context.route('**/*',route=>{const r=route.request();return new URL(r.url()).origin===origin&&['GET','HEAD'].includes(r.method())?route.continue():route.abort();});
    const p=await context.newPage(),images=[];
    p.on('request',r=>{if(r.resourceType()==='image')images.push(new URL(r.url()).pathname);});
    await p.addInitScript(()=>{window.shifts=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.shifts.push(e.value);}).observe({type:'layout-shift',buffered:true});});
    const response=await p.goto(origin+(locale==='de'?'/':'/en/'),{waitUntil:'load'});
    assert.equal(response.status(),200);
    await p.evaluate(async()=>{await document.fonts.ready;await document.querySelector('.ty-hero-art').decode();});
    if(!ship){
    await p.locator('.ty-inside-feature-photo').scrollIntoViewIfNeeded();
    await p.waitForFunction(()=>{const img=document.querySelector('.ty-inside-feature-photo');return Boolean(img?.currentSrc&&img.complete&&img.naturalWidth>0);});
     await p.locator('.ty-inside-feature-photo').evaluate(e=>e.decode());
    }
    const data=await p.evaluate(()=>{
     const hero=document.querySelector('.ty-hero-art'),mag=document.querySelector('.ty-inside-feature-photo'),pre=[...document.querySelectorAll('link[rel="preload"]')].find(l=>l.getAttribute('imagesrcset')?.includes('cyber-hero-'));
     return {lang:document.documentElement.lang,hero:new URL(hero.currentSrc).pathname,magazine:mag&&new URL(mag.currentSrc).pathname,preload:pre?.getAttribute('imagesrcset')===hero.getAttribute('srcset')&&pre?.getAttribute('imagesizes')===hero.getAttribute('sizes'),priority:hero.fetchPriority,heroLoading:hero.loading,lazy:mag?.loading,decoding:mag?.decoding,heroPreloads:document.querySelectorAll('link[rel="preload"][as="image"][fetchpriority="high"]').length,cards:document.querySelectorAll('.ty-tool-card').length,overflow:document.documentElement.scrollWidth>innerWidth+1,shifts:window.shifts};
    });
    assert.equal(data.lang,locale);assert.equal(data.cards,12);assert.equal(data.overflow,false);
    assert.equal(data.priority,'high');assert.notEqual(data.heroLoading,'lazy');
    if(ship){
     assert.equal(data.heroPreloads,2,'one preload per hero format');
     assert.equal(data.hero===shipHeroes[0],width<=700,'phone and wide hero format');
     assert.deepEqual([...new Set(images.filter(x=>shipHeroes.includes(x)))],[data.hero],'only the matching hero is loaded');
    }else{
    assert.ok(data.preload);
    assert.equal(data.lazy,'lazy');assert.equal(data.decoding,'async');
    assert.ok(cyberRows.some(x=>x.name==='cyber-hero'&&'/'+x.path===data.hero));assert.ok(rows.some(x=>x.name==='inside'&&'/'+x.path===data.magazine));
    assert.deepEqual(images.filter(x=>x.includes('/home-hero-')||x.includes('/hero-adventure-')||x.includes('/cyber-hero-')),[data.hero]);
    }
    await p.screenshot({path:path.join(report,locale+'-'+width+'.png'),fullPage:false,animations:'disabled'});
    views.push({locale,width,...data});console.log('LIVE_RESPONSIVE',JSON.stringify({locale,width,...data}));
   }finally{await context.close();}
  }
  for(const locale of ['de','en']){
   const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,serviceWorkers:'allow'});
   try{
    // Fresh profile, no account, normal public GET navigation. Chrome resolves
    // only toolya.app; no Supabase, analytics or other external network.
    for(const phase of ['cold','controlled-fill','warm']){
     const p=await context.newPage(),swResponses=[];
     p.on('response',r=>{if(r.fromServiceWorker())swResponses.push(new URL(r.url()).pathname);});
     await p.goto(origin+(locale==='de'?'/':'/en/'),{waitUntil:'load'});
     await p.evaluate(async()=>{await document.fonts.ready;await document.querySelector('.ty-hero-art').decode();});
     if(!ship){
     await p.locator('.ty-inside-feature-photo').scrollIntoViewIfNeeded();
     await p.waitForFunction(()=>{const img=document.querySelector('.ty-inside-feature-photo');return Boolean(img?.currentSrc&&img.complete&&img.naturalWidth>0);});
     await p.locator('.ty-inside-feature-photo').evaluate(e=>e.decode());
     }
     await p.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('/outfits-q85.')));
     await p.evaluate(async()=>{
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{
       const timer=setTimeout(()=>reject(Error('controller timeout')),12000);
       navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve();},{once:true});
       if(navigator.serviceWorker.controller){clearTimeout(timer);resolve();}
      });
     });
     const controller=await p.evaluate(()=>navigator.serviceWorker.controller?.scriptURL);
     assert.equal(controller,origin+'/sw.js','production service worker must control page');
     const chosen=await p.evaluate(()=>[...document.querySelectorAll('.ty-hero-art,.ty-inside-feature-photo')].map(e=>new URL(e.currentSrc).pathname));
     const atlas=Object.keys(allow).find(x=>x.includes('/outfits-q85.'));
     assert.ok(atlas,'atlas in exact public allowlist');
     // Der Service Worker speichert nur die freigegebene Liste; die Luftschiff-Bilder nutzen den normalen Browser-Cache.
     const required=[...(ship?[]:chosen),atlas];
     // The first page may finish its image downloads before SW control starts.
     // The SW lazily opens the public cache on the first eligible fetch.
     // Never create/fill the cache ourselves or require it before that fetch.
     if(phase!=='cold'){
      await p.waitForFunction(async ({version,required})=>{
       if(!await caches.has(version))return false;
       const cache=await caches.open(version);
       return (await Promise.all(required.map(url=>cache.match(new URL(url,location.origin).href)))).every(Boolean);
      },{version,required},{timeout:15000});
     }
     const data=await p.evaluate(async ({version,allow})=>{
      const chosen=[...document.querySelectorAll('.ty-hero-art,.ty-inside-feature-photo')].map(e=>new URL(e.currentSrc).pathname);
      const cacheNames=await caches.keys(),entries=[];
      const cache=cacheNames.includes(version)?await caches.open(version):null;
      for(const request of cache?await cache.keys():[]){
       const url=new URL(request.url),hit=await cache.match(request);
       if(url.origin!==location.origin||url.search||!Object.hasOwn(allow,url.pathname))throw Error('unexpected public cache entry '+url.pathname);
       const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await hit.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
       if(digest!==allow[url.pathname])throw Error('invalid cached bytes '+url.pathname);
       entries.push(url.pathname);
      }
      return {chosen,cacheNames,entries,transferBytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0),resources:performance.getEntriesByType('resource').length};
     },{version,allow});
     const result={locale,phase,controller,required,swResponses:[...new Set(swResponses)],...data};
     console.log('LIVE_HOME_CACHE',JSON.stringify(result));
     if(phase!=='cold'){
      assert.ok(data.cacheNames.includes(version),'controlled navigation must create public asset cache');
      for(const image of required)assert.ok(data.entries.includes(image),'selected image missing in cache '+image);
     }
     if(phase==='warm')for(const image of required)assert.ok(swResponses.includes(image),'warm image not served via SW '+image);
     warm.push(result);await p.close();
    }
   }finally{await context.close();}
  }
 }finally{await browser.close();}
 fs.writeFileSync(path.join(report,'evidence.json'),JSON.stringify({assets,views,warm,version},null,2));
 console.log('LIVE_HOME_ACCEPTANCE_PASS',JSON.stringify({assets:assets.length,views:views.length,warmSamples:warm.length,version}));
})().catch(error=>{console.error(error);process.exitCode=1;});
