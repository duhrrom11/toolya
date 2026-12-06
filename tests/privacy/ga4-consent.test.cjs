const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');
const consent = fs.readFileSync(path.join(root, 'assets/toolya-consent.js'), 'utf8');
const GA = /google-analytics\.com|googletagmanager\.com|doubleclick\.net/;
test('GA4 opt-in lifecycle: reject, accept, withdraw, reload, cross-tab', { timeout: 120000 }, async () => {
  const server = http.createServer((req, res) => {
    if (new URL(req.url,'http://localhost').pathname==='/shared/toolya/clarity-public.mjs') { res.setHeader('content-type','text/javascript; charset=utf-8'); res.end(fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8')); return; }
    if (req.url === '/assets/toolya-consent.js') { res.setHeader('content-type','text/javascript; charset=utf-8'); res.end(consent); return; }
    res.setHeader('content-type','text/html; charset=utf-8');
    res.end('<!doctype html><html><head><title>Toolya Test</title><script src="/assets/toolya-consent.js" defer></script></head><body><main>Test</main><footer></footer></body></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const requests = [];
  await context.route(/google-analytics\.com|googletagmanager\.com|doubleclick\.net/, route => {
    requests.push(route.request().url());
    // Fake Google script to avoid external network while verifying the real request initiation.
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
  });
  const metricool = [];
  await context.route('https://tracker.metricool.com/**', route => { metricool.push(route.request().url()); return route.fulfill({status:200,contentType:'application/javascript',body:''}); });
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  try {
    const page = await context.newPage();
    await page.goto(url+'umzugskisten/');
    await assert.equal(await page.locator('#toolya-consent-panel').isVisible(), true);
    assert.equal(metricool.length, 0, 'Metricool blocked before consent');
    assert.equal(requests.length, 0, 'Google must not be requested before consent');
    await page.getByRole('button', { name: 'Ablehnen' }).click();
    assert.equal(requests.length, 0, 'Reject must not request Google');
    assert.equal(metricool.length, 0, 'Reject must not request Metricool');
    await page.reload();
    assert.equal(requests.length, 0, 'Rejected consent must persist');
    await page.locator('#toolya-consent-settings').click();
    await page.getByRole('button', { name: 'Akzeptieren' }).click();
    await page.waitForFunction(() => !!document.getElementById('toolya-metricool-tracker'));
    await page.waitForTimeout(200);
    assert.ok(metricool.length > 0, 'Accept must request Metricool');
    assert.ok(requests.some(x => x.includes('gtag/js?id=G-11L9Y8YK7B')), 'Accept must request GA tag');
    await page.evaluate(() => { document.cookie = '_ga=GA1.1.test; path=/'; document.cookie = '_ga_TEST=test; path=/'; });
    await page.locator('#toolya-consent-settings').click();
    await Promise.all([page.waitForNavigation(), page.getByRole('button', { name: 'Ablehnen' }).click()]);
    assert.equal(await page.evaluate(() => document.cookie.includes('_ga=')), false, 'Withdrawal removes GA cookies');
    assert.equal(await page.evaluate(() => document.cookie.includes('_ga_TEST=')), false, 'Withdrawal removes GA property cookies');
    const before = requests.length;
    await page.reload();
    assert.equal(requests.length, before, 'Withdrawal must prevent further Google requests');
    const second = await context.newPage();
    await second.goto(url+'umzugskisten/');
    await second.locator('#toolya-consent-settings').click();
    await second.getByRole('button', { name: 'Akzeptieren' }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('toolya.analytics.consent.v5')||'null')?.statistics?.decision==='granted');
    assert.deepEqual(await page.evaluate(() => {const v=JSON.parse(localStorage.getItem('toolya.analytics.consent.v5'));return [v.statistics?.decision==='granted',v.clarity?.decision==='granted'];}), [true,true], 'Cross-tab consent must sync');
    await second.waitForFunction(()=>!!window.gtag);
    await page.waitForFunction(()=>!!window.gtag);
    // Current production policy permits consent-gated, data-minimized page
    // statistics on estate pages too. No keys, queries, fragments or form data.
    const sensitive = await context.newPage();
    for (const route of ['tools/estate/index.html','tools/estate']) {
      const beforeSensitive = requests.length;
      await sensitive.goto(url + route);
      await sensitive.waitForFunction(() => window.dataLayer?.some(entry => entry[0] === 'event' && entry[1] === 'page_view'));
      assert.equal(requests.length, beforeSensitive + 1, 'Opt-in requests one analytics script on estate routes');
      const view = await sensitive.evaluate(() => Array.from(window.dataLayer).find(entry => entry[0] === 'event' && entry[1] === 'page_view')[2]);
      assert.equal(view.page_location, new URL(route, url).origin + new URL(route, url).pathname);
      assert.equal(view.page_referrer, '', 'Referrers must not carry sensitive links');
      assert.equal(JSON.stringify(view).includes('synthetic-private'), false, 'Private query values excluded');
      assert.equal(JSON.stringify(view).includes('synthetic-secret'), false, 'Private key fragments excluded');
      await sensitive.reload();
      assert.equal(requests.length, beforeSensitive + 2, 'Consent remains effective after reload');
    }
    for (const route of ['tools/estate/handover.html', 'tools/estate/print-key.html','tools/estate/index.html?key=synthetic-private#synthetic-secret']) {
      const beforeLocal = requests.length;
      await sensitive.goto(url + route);
      await sensitive.reload();
      assert.equal(requests.length, beforeLocal, 'Local handover/print must not request Google with stored opt-in');
      assert.equal(await sensitive.evaluate(() => typeof window.dataLayer), 'undefined', 'No analytics events on local-only pages');
      assert.equal(await sensitive.locator('script[src*="googletagmanager"]').count(), 0);
    }
    await sensitive.close();
    await second.close();
    await page.close();
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
});


test('English consent copy follows UI language and preserves opt-in, privacy links and private state', {timeout:60000}, async()=>{
  const server=http.createServer((req,res)=>{
    if(new URL(req.url,'http://localhost').pathname==='/assets/toolya-consent.js'){
      res.setHeader('content-type','text/javascript; charset=utf-8');res.end(consent);return;
    }
    res.setHeader('content-type','text/html; charset=utf-8');
    res.end('<!doctype html><html lang="de"><head><title>Toolya test</title><script src="/assets/toolya-consent.js" defer></script></head><body><main>Private synthetic fixture</main><footer></footer></body></html>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({headless:true});
  const context=await browser.newContext();
  const google=[];
  await context.route('**/*',route=>{
    const url=route.request().url();
    if(url.startsWith(base))return route.continue();
    google.push(url);
    return route.abort();
  });
  try{
    const page=await context.newPage();
    // Public English routes stay English even with an old German query.
    await page.goto(base+'en/?lang=de');
    assert.equal(await page.locator('#toolya-consent-panel').getAttribute('lang'),'en');
    assert.equal(await page.locator('#toolya-consent-panel a').getAttribute('href'),'/en/privacy.html');
    // Shared admin views honor saved language before their locale switch mounts.
    await page.evaluate(()=>localStorage.setItem('toolya-locale-v1','en'));
    await page.goto(base+'admin-stats-dashboard/');
    assert.equal(await page.locator('#toolya-consent-panel').getAttribute('lang'),'en');
    // Live app language takes precedence over a stale query.
    await page.goto(base+'admin-stats-dashboard/?lang=de');
    assert.equal(await page.locator('#toolya-consent-panel').getAttribute('lang'),'de');
    await page.evaluate(()=>{
      window.__toolyaAdminLocale='en';
      document.dispatchEvent(new Event('toolya:admin-locale-change'));
    });
    assert.equal(await page.locator('#toolya-consent-panel').getAttribute('lang'),'en');
    assert.equal(await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('toolya.analytics.consent.v5')||'null');return v===null?null:v.statistics?.decision==='granted'&&v.clarity?.decision==='granted'?'yes':v.statistics?.decision==='denied'&&v.clarity?.decision==='denied'?'no':'partial';}),null);
    assert.equal(google.length,0);
    await page.goto(base+'?lang=en');
    await page.evaluate(()=>localStorage.setItem('synthetic-private-note','Nicht übersetzen: <Meins>'));
    const panel=page.locator('#toolya-consent-panel');
    await assert.equal(await panel.isVisible(),true);
    assert.equal(await panel.getAttribute('lang'),'en');
    assert.equal(await panel.getAttribute('aria-label'),'Analytics settings');
    assert.equal(await panel.locator('strong').textContent(),'Analytics at Toolya');
    assert.match(await panel.locator('p').textContent(),/Without consent, these services are not loaded/);
    assert.equal(await panel.locator('a').getAttribute('href'),'/en/privacy.html');
    assert.equal(await page.locator('#toolya-consent-settings').textContent(),'Cookie settings');
    assert.equal(await page.locator('#toolya-consent-settings').getAttribute('lang'),'en');
    assert.equal(google.length,0,'No Google request before an explicit choice');
    assert.equal(await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('toolya.analytics.consent.v5')||'null');return v===null?null:v.statistics?.decision==='granted'&&v.clarity?.decision==='granted'?'yes':v.statistics?.decision==='denied'&&v.clarity?.decision==='denied'?'no':'partial';}),null);

    // A page-level language switch must update copy only, not change consent,
    // the current user input, the panel's button handlers or the privacy URL.
    await page.evaluate(()=>{
      window.__toolyaUILocale='de';
      history.replaceState(null,'','/?lang=de');
      document.dispatchEvent(new Event('toolya:locale-change'));
    });
    assert.equal(await panel.getAttribute('lang'),'de');
    assert.equal(await panel.getAttribute('aria-label'),'Statistik-Einstellungen');
    assert.equal(await panel.locator('a').getAttribute('href'),'/privacy.html');
    assert.equal(await page.locator('#toolya-consent-settings').textContent(),'Cookie-Einstellungen');
    assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-private-note')),
      'Nicht übersetzen: <Meins>');
    assert.equal(await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('toolya.analytics.consent.v5')||'null');return v===null?null:v.statistics?.decision==='granted'&&v.clarity?.decision==='granted'?'yes':v.statistics?.decision==='denied'&&v.clarity?.decision==='denied'?'no':'partial';}),null);
    assert.equal(google.length,0);

    await page.evaluate(()=>{
      window.__toolyaUILocale='en';
      history.replaceState(null,'','/?lang=en');
      document.dispatchEvent(new Event('toolya:locale-change'));
    });
    assert.equal(await panel.locator('.reject').textContent(),'Reject');
    await panel.getByRole('button',{name:'Reject'}).click();
    assert.equal(await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('toolya.analytics.consent.v5')||'null');return v===null?null:v.statistics?.decision==='granted'&&v.clarity?.decision==='granted'?'yes':v.statistics?.decision==='denied'&&v.clarity?.decision==='denied'?'no':'partial';}),'no');
    assert.equal(google.length,0,'Reject must still block Google requests');
    await page.locator('#toolya-consent-settings').click();
    await panel.getByRole('button',{name:'Accept'}).click();
    assert.equal(await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('toolya.analytics.consent.v5')||'null');return v===null?null:v.statistics?.decision==='granted'&&v.clarity?.decision==='granted'?'yes':v.statistics?.decision==='denied'&&v.clarity?.decision==='denied'?'no':'partial';}),'yes');
    await page.waitForFunction(()=>Array.from(document.scripts).some(s=>s.src.includes('googletagmanager.com/gtag/js')));
    assert.equal(google.filter(url=>url.includes('googletagmanager.com/gtag/js')).length,1,
      'Analytics should only load after English acceptance');
    assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-private-note')),
      'Nicht übersetzen: <Meins>');
    await page.close();
  }finally{
    await context.close();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test('Unified consent: Clarity on public pages only, no vendor network in test', {timeout:90000}, async()=>{
  const browser=await chromium.launch({headless:true});
  const context=await browser.newContext();
  const vendor=[];
  const base='https://toolya.app';
  const moduleSource=fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8');
  // Fulfill every request locally, including the production hostname, to exercise
  // the real origin gate without ever contacting Toolya or analytics vendors.
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===base){
      if(url.pathname==='/assets/toolya-consent.js')return route.fulfill({contentType:'text/javascript',body:consent});
      if(url.pathname==='/shared/toolya/clarity-public.mjs')return route.fulfill({contentType:'text/javascript',body:moduleSource});
      if(url.pathname==='/assets/toolya-consent.css')return route.fulfill({contentType:'text/css',body:''});
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><head><title>Isolated fixture</title><script src="/assets/toolya-consent.js" defer></script></head><body><main>Fixture</main><footer></footer></body></html>'});
    }
    vendor.push(url.href);
    return route.fulfill({status:200,contentType:'text/javascript',body:''});
  });
  const clarityRequests=()=>vendor.filter(url=>url.includes('clarity.ms'));
  const key='toolya.analytics.consent.v5';
  try {
    const page=await context.newPage();
    await page.goto(base+'/umzugskisten/');
    await page.evaluate(()=>localStorage.setItem('toolya.analytics.consent.v2','yes'));
    await page.reload();
    await page.locator('#toolya-consent-panel').waitFor({state:'visible'});
    assert.equal(vendor.length,0,'Old approval must not authorize any tracker');
    assert.equal(await page.evaluate(k=>{const v=JSON.parse(localStorage.getItem(k)||'null');return v===null?null:v.statistics?.decision==='granted'&&v.clarity?.decision==='granted'?'yes':v.statistics?.decision==='denied'&&v.clarity?.decision==='denied'?'no':'partial';},key),null);
    await page.locator('#toolya-consent-panel .reject').click();
    await page.reload();
    assert.equal(vendor.length,0,'Rejection must not request any tracker');
    await page.locator('#toolya-consent-settings').click();
    await page.locator('#toolya-consent-panel .accept').click();
    await page.waitForFunction(()=>!!document.getElementById('toolya-clarity-tag'));
    await page.waitForFunction(()=>window.clarity?.q?.length===1);
    assert.deepEqual(await page.evaluate(()=>Array.from(window.clarity.q[0])),['consentv2',{ad_Storage:'denied',analytics_Storage:'granted'}]);
    assert.equal(await page.locator('html').getAttribute('data-clarity-mask'),'True');
    assert.equal(await page.locator('body').getAttribute('data-clarity-mask'),'True');
    assert.equal(await page.locator('#toolya-consent-panel').count(),1);
    assert.equal(await page.locator('#toolya-clarity-panel').count(),0);
    await page.waitForFunction(()=>performance.getEntriesByName('https://www.clarity.ms/tag/zg3qhq036h').length>0);
    assert.equal(clarityRequests().length,1);
    const privatePage=await context.newPage();
    await privatePage.goto(base+'/tools/budget/');
    await privatePage.waitForFunction(()=>!!window.gtag);
    assert.equal(await privatePage.locator('#toolya-clarity-tag').count(),0);
    for(const url of ['/dashboard/','/tools/estate/','/tools/wishes/public.html','/backform-rechner/','/en/cake-pan-calculator/','/haushaltsbuch/','/digitaler-nachlass/']){
      await privatePage.goto(base+url);
      await privatePage.waitForFunction(()=>!!window.gtag);
      assert.equal(await privatePage.locator('#toolya-clarity-tag').count(),0,url);
    }
    for(const url of ['/umzugskisten/?token=synthetic','/umzugskisten/#synthetic']){
      await privatePage.goto(base+url);
      assert.equal(await privatePage.evaluate(()=>typeof window.gtag),'undefined');
      assert.equal(await privatePage.locator('#toolya-clarity-tag').count(),0);
    }
    assert.equal(clarityRequests().length,1,'Private, excluded and token-bearing routes never request Clarity');
    await page.evaluate(()=>{document.cookie='_clck=synthetic; path=/; Secure';document.cookie='_clsk=synthetic; path=/; Secure';});
    await page.locator('#toolya-consent-settings').click();
    await Promise.all([page.waitForNavigation(),page.locator('#toolya-consent-panel .reject').click()]);
    assert.equal(await page.evaluate(k=>{const v=JSON.parse(localStorage.getItem(k)||'null');return v===null?null:v.statistics?.decision==='granted'&&v.clarity?.decision==='granted'?'yes':v.statistics?.decision==='denied'&&v.clarity?.decision==='denied'?'no':'partial';},key),'no');
    assert.equal(await page.evaluate(()=>document.cookie.includes('_clck=')||document.cookie.includes('_clsk=')),false);
    await page.reload();
    assert.equal(clarityRequests().length,1,'No further vendor requests after withdrawal');
    assert.equal(await page.locator('#toolya-clarity-tag').count(),0);
  }finally{await context.close();await browser.close();}
});

test('Baking success signal comes only after a confirmed nonempty recipe save', async()=>{
  const {runInNewContext}=require('node:vm');
  const html=fs.readFileSync(path.join(root,'tools/baking/index.html'),'utf8');
  const start=html.indexOf('async function saveRecipeToStorage(name,text,factor){');
  const end=html.indexOf('function escapeRecipeHtml(value)',start);
  assert.ok(start>=0&&end>start,'Actual production save handler present');
  const source=html.slice(start,end);
  const events=[];
  let confirmed=false, renders=0;
  let resolveSave;
  const sandbox={getRecipes:()=>[],persistRecipes:()=>new Promise(resolve=>{resolveSave=resolve}),renderSavedRecipes:()=>{renders++},
    document:{dispatchEvent:event=>events.push({type:event.type,detail:event.detail})},Event};
  runInNewContext(source,sandbox);
  async function save(text,factor,ok){
    const before=events.length;
    const pending=sandbox.saveRecipeToStorage('private-name-sentinel',text,factor);
    assert.equal(events.length,before,'No event while save is unconfirmed');
    confirmed=ok;
    resolveSave(confirmed);
    await pending;
  }
  await save('private-recipe-sentinel',2,false);
  assert.equal(events.length,0);
  assert.equal(renders,0);
  await save('  ',2,true);
  await save('private-recipe-sentinel',NaN,true);
  await save('private-recipe-sentinel',0,true);
  assert.equal(events.length,0,'Empty/invalid result is not a success');
  await save('private-recipe-sentinel',2,true);
  assert.deepEqual(events,[{type:'toolya:baking-save-confirmed',detail:undefined}]);
  assert.equal(renders,4);
});

test('Baking outcome is consent-gated, deduplicated and limited to the exact route and fixed payload', {timeout:60000}, async()=>{
  const server=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://localhost');
    if(u.pathname==='/assets/toolya-consent.js'){res.setHeader('content-type','text/javascript; charset=utf-8');res.end(consent);return;}
    res.setHeader('content-type','text/html; charset=utf-8');
    res.end('<!doctype html><html lang="de"><head><title>private-title-sentinel</title><script src="/assets/toolya-consent.js" defer></script></head><body><main>private-content-sentinel</main><footer></footer></body></html>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true});
  const context=await browser.newContext({serviceWorkers:'block'});
  const external=[];
  await context.route('**/*',route=>{
    const url=route.request().url();
    if(new URL(url).origin===origin)return route.continue();
    external.push(url);
    return route.fulfill({status:200,contentType:'application/javascript',body:''});
  });
  try{
    const page=await context.newPage();
    const outcome=()=>page.evaluate(()=>Array.from(window.dataLayer||[]).filter(e=>e[0]==='event'&&e[1]==='tool_success').map(e=>e[2]));
    const signal=()=>page.evaluate(()=>document.dispatchEvent(new CustomEvent('toolya:baking-save-confirmed',{detail:{recipe:'private-recipe-sentinel',user_id:'private-user-sentinel'}})));
    await page.goto(origin+'/tools/baking/index.html?lang=de');
    await page.evaluate(()=>localStorage.setItem('toolya.analytics.consent.v2','yes'));
    await page.reload();
    await signal();
    assert.deepEqual(await outcome(),[]);
    assert.deepEqual(external,[]);
    await page.locator('#toolya-consent-panel .reject').click();
    await signal();
    assert.deepEqual(await outcome(),[]);
    assert.deepEqual(external,[]);
    await page.locator('#toolya-consent-settings').click();
    await page.locator('#toolya-consent-panel .accept').click();
    assert.deepEqual(await outcome(),[],'Acceptance does not replay earlier outcomes');
    await signal();await signal();
    assert.deepEqual(await outcome(),[{tool_name:'baking',page_location:origin+'/tools/baking/index.html',page_referrer:'',page_title:'Toolya Baking'}]);
    assert.ok(!JSON.stringify(await outcome()).includes('sentinel'));
    const config=await page.evaluate(()=>Array.from(window.dataLayer).find(e=>e[0]==='config')[2]);
    assert.equal(config.page_location,origin+'/tools/baking/index.html');
    assert.equal(config.page_referrer,'');
    assert.equal(config.page_title,'Toolya · baking');
    assert.equal(config.allow_google_signals,false);
    assert.equal(config.allow_ad_personalization_signals,false);
    assert.equal(await page.locator('#toolya-clarity-tag').count(),0);
    await page.reload();
    await page.evaluate(()=>localStorage.setItem('toolya.analytics.consent.v5',JSON.stringify({schemaVersion:5,statistics:{decision:'denied'},clarity:{decision:'denied'}})));
    await signal();
    assert.deepEqual(await outcome(),[],'Stored refusal blocks even before a storage event');
    await page.reload();
    await signal();
    assert.deepEqual(await outcome(),[]);
    await page.locator('#toolya-consent-settings').click();
    await page.locator('#toolya-consent-panel .accept').click();
    for(const route of ['/tools/budget/index.html','/tools/estate/handover.html','/backform-rechner/','/en/cake-pan-calculator/','/tools/baking/index.html?token=private-token-sentinel','/tools/baking/index.html#private-fragment-sentinel']){
      await page.goto(origin+route);
      await signal();
      assert.deepEqual(await outcome(),[],'No success outside allowed context: '+route);
    }
    await page.goto(origin+'/tools/baking/?lang=en&utm_source=fixture');
    await signal();
    assert.deepEqual(await outcome(),[{tool_name:'baking',page_location:origin+'/tools/baking/',page_referrer:'',page_title:'Toolya Baking'}]);
    await page.locator('#toolya-consent-settings').click();
    await page.locator('#toolya-consent-panel .reject').click();
    await page.waitForFunction(()=>window['ga-disable-G-11L9Y8YK7B']===true);
    const countBefore= (await outcome()).length;
    await signal();
    assert.equal((await outcome()).length,countBefore,'Withdrawal blocks subsequent outcomes without a reload');
    console.log('BAKING_SUCCESS_CONSENT_PASS');
  }finally{await context.close();await browser.close();await new Promise(resolve=>server.close(resolve));}
});


test('Independent purpose matrix, keyboard and selective cross-tab withdrawal', {timeout:90000}, async()=>{
  const browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:640}});
  const base='https://toolya.app', key='toolya.analytics.consent.v5';
  const moduleSource=fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8');
  const css=fs.readFileSync(path.join(root,'assets/toolya-consent.css'),'utf8');
  const vendor=[];
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===base){
      if(url.pathname==='/assets/toolya-consent.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:consent});
      if(url.pathname==='/shared/toolya/clarity-public.mjs')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:moduleSource});
      if(url.pathname==='/assets/toolya-consent.css')return route.fulfill({contentType:'text/css; charset=utf-8',body:css});
      return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="de"><head><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/assets/toolya-consent.js" defer></script></head><body><main>Public fixture</main>'+ (url.pathname==='/parkplatz-merker/'?'<input aria-label="Private fixture">':'')+'<footer></footer></body></html>'});
    }
    vendor.push(url.href);
    return route.fulfill({contentType:'text/javascript',body:''});
  });
  const state=page=>page.evaluate(k=>{const v=JSON.parse(localStorage.getItem(k)||'null');return v&&[v.statistics?.decision==='granted',v.clarity?.decision==='granted'];},key);
  const panel=page=>page.locator('#toolya-consent-panel');
  const stats=page=>page.locator('#toolya-consent-statistics');
  const clarity=page=>page.locator('#toolya-consent-clarity');
  async function assertVendors(page,stat,recordings){
    if(stat)await page.waitForFunction(()=>!!window.gtag&&!!document.getElementById('toolya-metricool-tracker'));
    if(recordings)await page.waitForFunction(()=>!!document.getElementById('toolya-clarity-tag'));
    // Observe asynchronous dynamic import / delayed script initiation without real vendor requests.
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(()=>typeof window.gtag==='function'),stat);
    assert.equal(await page.locator('#toolya-metricool-tracker').count(),stat?1:0);
    assert.equal(await page.locator('#toolya-clarity-tag').count(),recordings?1:0);
    assert.equal(await page.evaluate(()=>window['ga-disable-G-11L9Y8YK7B']),!stat);
  }
  async function setSelection(page,stat,recordings,waitReload=false){
    if(!await panel(page).isVisible())await page.locator('#toolya-consent-settings').click();
    await stats(page).setChecked(stat);
    await clarity(page).setChecked(recordings);
    const save=panel(page).locator('.save');
    if(waitReload)await Promise.all([page.waitForNavigation(),save.click()]);
    else await save.click();
    await panel(page).waitFor({state:'hidden'});
    assert.deepEqual(await state(page),[stat,recordings]);
  }
  try{
    const page=await ctx.newPage();
    await page.goto(base+'/umzugskisten/');
    await page.evaluate(()=>localStorage.setItem('toolya.analytics.consent.v3','yes'));
    await page.reload();
    await panel(page).waitFor({state:'visible'});
    assert.equal(await stats(page).isChecked(),false);
    assert.equal(await clarity(page).isChecked(),false);
    assert.equal(await page.locator('[role="dialog"]#toolya-consent-panel').count(),1);
    assert.equal(await page.locator('#toolya-clarity-panel').count(),0);
    const box=await panel(page).boundingBox();
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=320&&box.y+box.height<=640,'Dialog fits 320 px viewport');
    assert.equal(await panel(page).locator('.reject').evaluate(el=>getComputedStyle(el).backgroundColor),await panel(page).locator('.accept').evaluate(el=>getComputedStyle(el).backgroundColor),'Equal visual weight for allow/refuse');
    await stats(page).focus();
    await stats(page).press('Space');
    assert.equal(await stats(page).isChecked(),true);
    assert.equal(await clarity(page).isChecked(),false);
    assert.equal(await state(page),null,'No persisted consent before save');
    assert.deepEqual(vendor,[]);
    await setSelection(page,true,false);
    await assertVendors(page,true,false);
    assert.equal(vendor.some(u=>u.includes('clarity.ms')),false);
    await setSelection(page,true,true);
    await assertVendors(page,true,true);
    await page.evaluate(()=>{document.cookie='_ga=fixture; path=/; Secure';document.cookie='_clck=fixture; path=/; Secure';});
    // A second tab revokes only recordings. Statistics remains authorized and its cookie survives.
    const second=await ctx.newPage();
    await second.goto(base+'/umzugskisten/');
    await assertVendors(second,true,true);
    await Promise.all([page.waitForNavigation(),setSelection(second,true,false,true)]);
    assert.deepEqual(await state(page),[true,false]);
    await assertVendors(page,true,false);
    assert.match(await page.evaluate(()=>document.cookie),/_ga=fixture/);
    assert.doesNotMatch(await page.evaluate(()=>document.cookie),/_clck=/);
    // Regrant recordings, then withdraw only statistics.
    await setSelection(page,true,true);
    await assertVendors(page,true,true);
    await page.evaluate(()=>document.cookie='_clck=fixture; path=/; Secure');
    await setSelection(page,false,true,true);
    await assertVendors(page,false,true);
    assert.doesNotMatch(await page.evaluate(()=>document.cookie),/_ga=/);
    assert.match(await page.evaluate(()=>document.cookie),/_clck=fixture/);
    await page.reload();
    await assertVendors(page,false,true);
    assert.deepEqual(await state(page),[false,true]);
    // No GA or success event for a Clarity-only grant on account tools.
    const privatePage=await ctx.newPage();
    await privatePage.goto(base+'/tools/baking/');
    await privatePage.evaluate(()=>document.dispatchEvent(new Event('toolya:baking-save-confirmed')));
    await assertVendors(privatePage,false,false);
    await privatePage.close();
    const inputPage=await ctx.newPage();
    await inputPage.goto(base+'/parkplatz-merker/');
    await assertVendors(inputPage,false,false);
    await inputPage.close();
    // Simulate restoration of a cached page after the browser-level decision changed.
    // The local storage update is same-document, so only pageshow can observe it here.
    await Promise.all([page.waitForNavigation(),page.evaluate(k=>{
      localStorage.setItem(k,JSON.stringify({schemaVersion:5,statistics:{decision:'denied'},clarity:{decision:'denied'}}));
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    },key)]);
    await assertVendors(page,false,false);
    await setSelection(page,true,false);
    await assertVendors(page,true,false);
    // A cached legacy tab may withdraw statistics but may never upgrade v5.
    await second.evaluate(()=>localStorage.setItem('toolya.analytics.consent.v2','yes'));
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('toolya.analytics.consent.v5')).statistics.decision==='granted');
    await Promise.all([page.waitForNavigation(),second.evaluate(()=>localStorage.setItem('toolya.analytics.consent.v2','no'))]);
    await assertVendors(page,false,false);
    assert.deepEqual(await state(page),[false,false]);
    const count=vendor.length;
    await page.reload();
    await assertVendors(page,false,false);
    assert.equal(vendor.length,count);
    // Malformed stored values must never become approval.
    await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({schemaVersion:5,statistics:{decision:'yes'},clarity:{decision:'granted'}})),key);
    await page.reload();
    await assertVendors(page,false,false);
    // A prior renewal notice may already have been shown in this tab. The
    // settings link must still expose unchecked, fail-closed choices.
    if(!await panel(page).isVisible())await page.locator('#toolya-consent-settings').click();
    await panel(page).waitFor({state:'visible'});
    assert.equal(await stats(page).isChecked(),false);
    assert.equal(await clarity(page).isChecked(),false);
    // Failure to store a new choice is fail-closed, not a transient opt-in.
    await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='toolya.analytics.consent.v5')throw Error('fixture storage disabled');return original.call(this,k,v);};});
    await panel(page).locator('.accept').click();
    await panel(page).locator('.consent-error').waitFor({state:'visible'});
    await assertVendors(page,false,false);
    console.log('TOOLYA_PURPOSE_CONSENT_MATRIX_PASS');
  }finally{await ctx.close();await browser.close();}
});


test('Metricool rejects sensitive destinations and referrers and rechecks delayed start', {timeout:60000}, async()=>{
  const browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({serviceWorkers:'block'});
  const base='https://toolya.app';
  let hold=false, release, requested;
  let count=0;
  let invocations=0;
  ctx.on('request',request=>{if(new URL(request.url()).hostname==='fixture.invalid')invocations++;});
  const mock='window.beTracker={t(){window.metricoolFixtureCalls=(window.metricoolFixtureCalls||0)+1;const img=new Image();img.src="https://fixture.invalid/metricool-invoked";}};';
  const moduleSource=fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8');
  await ctx.addInitScript(()=>{
    const now=Date.now();
    localStorage.setItem('toolya.analytics.consent.v5',JSON.stringify({schemaVersion:5,statistics:{decision:'granted',noticeVersion:'statistics-2026-12-06-v5',language:'de',decidedAt:new Date(now).toISOString(),expiresAt:new Date(now+180*86400000).toISOString()},clarity:{decision:'denied'}}));
  });
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin===base){
      if(u.pathname==='/assets/toolya-consent.js')return route.fulfill({contentType:'text/javascript',body:consent});
      if(u.pathname==='/assets/toolya-consent.css')return route.fulfill({contentType:'text/css',body:''});
      if(u.pathname==='/shared/toolya/clarity-public.mjs')return route.fulfill({contentType:'text/javascript',body:moduleSource});
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><script src="/assets/toolya-consent.js" defer></script></head><body><main>Fixture</main><footer></footer></body></html>'});
    }
    if(u.origin==='https://tracker.metricool.com'){
      count++;
      if(hold){requested();await new Promise(resolve=>{release=resolve;});}
      return route.fulfill({contentType:'text/javascript',body:mock});
    }
    // Every other external request is intercepted too.
    return route.fulfill({contentType:'text/javascript',body:''});
  });
  try {
    async function check(pathname,referrer,expected){
      const page=await ctx.newPage();
      // Inject a synthetic DOM referrer to cover values browsers may otherwise trim.
      await page.addInitScript(value=>Object.defineProperty(document,'referrer',{value,configurable:true}),referrer);
      const before=count;
      const marker=expected?page.waitForRequest(request=>new URL(request.url()).hostname==='fixture.invalid'):null;
      await page.goto(base+pathname);
      assert.equal(await page.evaluate(()=>document.referrer),referrer);
      await page.waitForFunction(()=>typeof window.gtag==='function');
      if(expected){await page.waitForFunction(()=>window.metricoolFixtureCalls===1);await marker;}
      else {await page.waitForTimeout(150);assert.equal(await page.locator('#toolya-metricool-tracker').count(),0);}
      assert.equal(count-before,expected?1:0,pathname+' / '+referrer);
      await page.close();
    }
    await check('/','',false); // home contains account and backup editors
    await check('/umzugskisten/','',true);
    await check('/umzugskisten/','https://toolya.app/',true);
    await check('/umzugskisten/','https://example.test/',true);
    for(const pathname of ['/admin-stats-dashboard/','/admin/','/dashboard/','/auth/','/tools/estate/','/tools/baking/','/unknown/','/umzugskisten/?lang=de']){
      await check(pathname,'',false);
    }
    for(const referrer of ['https://toolya.app/tools/baking/','https://toolya.app/admin-stats-dashboard/','https://toolya.app/dashboard/','https://toolya.app/?private=fixture','https://example.test/private-fixture','https://example.test/?private=fixture','https://example.test/#fixture','not-a-url']){
      await check('/umzugskisten/',referrer,false);
    }
    // Simulate a delayed third-party script after a same-document URL change.
    const page=await ctx.newPage();
    hold=true;
    const pending=new Promise(resolve=>{requested=resolve;});
    const beforeCalls=invocations;
    await page.goto(base+'/umzugskisten/',{waitUntil:'domcontentloaded'});
    await pending;
    await page.evaluate(()=>history.replaceState(null,'','/umzugskisten/?lang=de'));
    release();
    // pageshow may unload the now-ineligible document. Either outcome must
    // prevent invocation, not merely remove the JavaScript global on reload.
    await page.waitForLoadState('load');
    await page.waitForTimeout(300);
    assert.equal(invocations,beforeCalls,'No delayed tracker invocation after URL became ineligible');
    assert.equal(await page.evaluate(()=>window.metricoolFixtureCalls||0),0,'Delayed start must recheck Metricool-specific URL constraints');
    await page.close();
    console.log('METRICOOL_LOCATION_GUARD_PASS');
  } finally { if(release)release();await ctx.close();await browser.close(); }
});


test('v5 grant boundaries, migration and clock rollback: isolated controller state',()=>{
  const vm=require('node:vm');
  const start=consent.indexOf('const KEY ='),end=consent.indexOf('// Remove only the identifiers');
  assert.ok(start>=0&&end>start);
  const TTL=180*86400000, t=Date.UTC(2026,0,1);
  function fixture(seed={}){
    const map=new Map(Object.entries(seed)),session=new Map();
    let wall=t,elapsed=0,fail=false;
    class Clock extends Date{static now(){return wall;}}
    const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('fixture');map.set(k,v)},removeItem:k=>map.delete(k)};
    const scope={Date:Clock,performance:{now:()=>elapsed},window:{},localStorage:storage,sessionStorage:{getItem:k=>session.get(k)??null,setItem:(k,v)=>session.set(k,v)},consentLocale:()=>'en'};
    vm.createContext(scope);
    vm.runInContext(consent.slice(start,end)+';globalThis.api={readDecision,parseDecision,grant,choice};',scope);
    return {map,api:scope.api,advance:n=>{wall+=n;elapsed+=n},setWall:n=>{wall=n},fail:()=>{fail=true}};
  }
  const key='toolya.analytics.consent.v5', legacy='toolya.analytics.consent.v4';
  const record=(statistics,clarity)=>JSON.stringify({schemaVersion:5,statistics,clarity});
  const make=(p,at=t)=>({decision:'granted',noticeVersion:p+'-2026-12-06-v5',language:'en',decidedAt:new Date(at).toISOString(),expiresAt:new Date(at+TTL).toISOString()});
  const no={decision:'denied'};
  const a=fixture({[key]:record(make('statistics',t-TTL+1000),make('clarity',t))});
  a.advance(999);
  assert.equal(a.api.readDecision().statistics.decision,'granted');
  a.advance(1);
  assert.equal(a.api.readDecision().statistics.decision,'unknown');
  assert.equal(a.api.readDecision().clarity.decision,'granted');
  assert.equal(JSON.parse(a.map.get(key)).statistics.renewal,true);
  a.advance(1);
  assert.equal(a.api.readDecision().statistics.decision,'unknown');
  for(const bad of [{...make('statistics'),expiresAt:new Date(t+TTL+1).toISOString()},{...make('statistics'),noticeVersion:'old'},{...make('statistics'),language:'xx'},make('statistics',t+1),{decision:'granted'},true]){
    const b=fixture({[key]:record(bad,make('clarity'))});
    assert.notEqual(b.api.readDecision().statistics.decision,'granted');
    assert.equal(b.api.readDecision().clarity.decision,'granted');
  }
  const c=fixture({[key]:record(make('statistics'),no)});
  c.advance(1000);c.setWall(t-600000);
  assert.equal(c.api.readDecision().statistics.decision,'unknown');
  assert.equal(JSON.parse(c.map.get(key)).statistics.decision,'unknown','rollback invalidation must survive reload');
  assert.equal(c.api.readDecision().clarity.decision,'denied');
  const migrated=fixture({[legacy]:JSON.stringify({version:4,statistics:true,clarity:false,decidedAt:new Date(t).toISOString()})});
  assert.equal(migrated.api.readDecision().statistics.decision,'unknown');
  assert.equal(migrated.api.readDecision().clarity.decision,'denied');
  assert.equal(migrated.map.has(legacy),false);
  for(const version of [1,2,3]){
    assert.equal(fixture({['toolya.analytics.consent.v'+version]:'yes'}).api.readDecision(),null);
    const refusal=fixture({['toolya.analytics.consent.v'+version]:'no'});
    assert.equal(refusal.api.readDecision().statistics.decision,'denied');
    assert.equal(refusal.api.readDecision().clarity.decision,'denied');
  }
  const corrupt=fixture({[key]:'{"schemaVersion":99}'});
  assert.equal(corrupt.api.readDecision(),null);
  const failed=fixture({[key]:record(make('statistics',t-TTL+100),no)});
  failed.fail();failed.advance(100);
  assert.equal(failed.api.readDecision(),null,'cannot persist invalidation: fail closed');
  console.log('TOOLYA_CONSENT_V5_CLOCK_PASS');
});

test('v5 renewal: separate deadlines, selective expiry, no nagging, local state preserved', {timeout:90000}, async()=>{
  const browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:640}});
  const base='https://toolya.app', key='toolya.analytics.consent.v5', TTL=180*86400000;
  const moduleSource=fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8');
  const css=fs.readFileSync(path.join(root,'assets/toolya-consent.css'),'utf8');
  const vendor=[];
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===base){
      if(url.pathname==='/assets/toolya-consent.js')return route.fulfill({contentType:'text/javascript',body:consent});
      if(url.pathname==='/shared/toolya/clarity-public.mjs')return route.fulfill({contentType:'text/javascript',body:moduleSource});
      if(url.pathname==='/assets/toolya-consent.css')return route.fulfill({contentType:'text/css',body:css});
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/assets/toolya-consent.js" defer></script></head><body><main>Fixture</main><footer></footer></body></html>'});
    }
    vendor.push(url.href);
    return route.fulfill({contentType:'text/javascript',body:''});
  });
  const state=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const panel=page=>page.locator('#toolya-consent-panel');
  const select=async(page,stats,clarity)=>{
    if(!await panel(page).isVisible())await page.locator('#toolya-consent-settings').click();
    await page.locator('#toolya-consent-statistics').setChecked(stats);
    await page.locator('#toolya-consent-clarity').setChecked(clarity);
    await panel(page).locator('.save').click();
    await panel(page).waitFor({state:'hidden'});
  };
  try{
    const page=await ctx.newPage();
    await page.goto(base+'/en/moving-boxes/');
    await panel(page).waitFor({state:'visible'});
    assert.match(await panel(page).textContent(),/180 days/);
    await select(page,true,false);
    const first=await state(page);
    assert.equal(Date.parse(first.statistics.expiresAt)-Date.parse(first.statistics.decidedAt),TTL);
    await select(page,true,true);
    const both=await state(page);
    assert.deepEqual(both.statistics,first.statistics,'saving another purpose cannot renew statistics');
    assert.equal(Date.parse(both.clarity.expiresAt)-Date.parse(both.clarity.decidedAt),TTL);
    await page.waitForFunction(()=>!!document.getElementById('toolya-clarity-tag'));
    const second=await ctx.newPage();
    await second.goto(base+'/en/moving-boxes/');
    await second.waitForFunction(()=>!!document.getElementById('toolya-clarity-tag'));
    const expiryNavigation=Promise.all([page.waitForNavigation({timeout:20000}),second.waitForNavigation({timeout:20000})]);
    await page.evaluate(({key,TTL})=>{
      const record=JSON.parse(localStorage.getItem(key)),now=Date.now();
      // Near-boundary synthetic record; no time travel or actual 180-day wait.
      record.statistics.decidedAt=new Date(now-TTL+3000).toISOString();
      record.statistics.expiresAt=new Date(now+3000).toISOString();
      localStorage.setItem(key,JSON.stringify(record));
      localStorage.setItem('synthetic-private-draft','unchanged');
      document.cookie='_ga=fixture; path=/; Secure';
      document.cookie='_clck=fixture; path=/; Secure';
      window.dispatchEvent(new Event('focus'));
    },{key,TTL});
    const near=await state(page);
    await expiryNavigation;
    await page.waitForFunction(()=>!!document.getElementById('toolya-clarity-tag'));
    await second.waitForFunction(()=>!!document.getElementById('toolya-clarity-tag'));
    assert.equal(await second.evaluate(()=>typeof window.gtag),'undefined','other tab stops expired statistics');
    await second.close();
    const expired=await state(page);
    assert.equal(expired.statistics.decision,'unknown');
    assert.deepEqual(expired.clarity,near.clarity,'independent grant retained without renewal');
    assert.equal(await page.evaluate(()=>typeof window.gtag),'undefined');
    assert.equal(await page.locator('#toolya-metricool-tracker').count(),0);
    assert.doesNotMatch(await page.evaluate(()=>document.cookie),/_ga=/);
    assert.match(await page.evaluate(()=>document.cookie),/_clck=fixture/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-private-draft')),'unchanged');
    await panel(page).waitFor({state:'visible'});
    assert.equal(await page.locator('#toolya-consent-statistics').isChecked(),false);
    assert.equal(await page.locator('#toolya-consent-clarity').isChecked(),true);
    await page.reload();
    await panel(page).waitFor({state:'hidden'}); // one renewal prompt per tab session
    await page.locator('#toolya-consent-settings').click();
    await select(page,false,true);
    const refusal=await state(page);
    assert.equal(refusal.statistics.decision,'denied');
    assert.deepEqual(refusal.clarity,near.clarity);
    await page.reload();
    await panel(page).waitFor({state:'hidden'});
    await page.locator('#toolya-consent-settings').click();
    await select(page,true,true);
    const renewed=await state(page);
    assert.equal(renewed.statistics.decision,'granted');
    assert.equal(Date.parse(renewed.statistics.expiresAt)-Date.parse(renewed.statistics.decidedAt),TTL);
    assert.deepEqual(renewed.clarity,near.clarity);
    assert.ok(vendor.some(u=>u.includes('clarity.ms')));
    console.log('TOOLYA_CONSENT_V5_RENEWAL_PASS');
  }finally{await ctx.close();await browser.close();}
});


test('v5 expired grant cannot start a delayed Clarity module or discard an unsaved input when no vendor started', {timeout:30000}, async()=>{
  const browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:640}});
  const base='https://toolya.app', key='toolya.analytics.consent.v5',TTL=180*86400000;
  const moduleSource=fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8');
  let release,notify;
  const pending=new Promise(resolve=>{notify=resolve;});
  const vendor=[];
  await ctx.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin===base){
      if(url.pathname==='/assets/toolya-consent.js')return route.fulfill({contentType:'text/javascript',body:consent});
      if(url.pathname==='/assets/toolya-consent.css')return route.fulfill({contentType:'text/css',body:''});
      if(url.pathname==='/shared/toolya/clarity-public.mjs'){
        const wait=new Promise(resolve=>{release=resolve;});
        notify();await wait;
        return route.fulfill({contentType:'text/javascript',body:moduleSource});
      }
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><head><script src="/assets/toolya-consent.js" defer></script></head><body><main>Fixture</main><footer></footer></body></html>'});
    }
    vendor.push(url.href);
    return route.fulfill({contentType:'text/javascript',body:''});
  });
  try{
    const page=await ctx.newPage();
    await page.goto(base+'/umzugskisten/');
    await page.locator('#toolya-consent-clarity').check();
    await page.locator('#toolya-consent-panel .save').click();
    await pending;
    await page.evaluate(({key,TTL})=>{
      const record=JSON.parse(localStorage.getItem(key)),now=Date.now();
      record.clarity.decidedAt=new Date(now-TTL-1000).toISOString();
      record.clarity.expiresAt=new Date(now-1000).toISOString();
      localStorage.setItem(key,JSON.stringify(record));
      const input=document.createElement('input');
      input.id='private-fixture';input.value='unsaved fixture value';
      document.querySelector('main').append(input);
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
      document.dispatchEvent(new Event('visibilitychange'));
    },{key,TTL});
    release();
    // Import resolves, but the controller revalidates the expired choice before vendor start.
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).clarity.decision==='unknown',key);
    await page.waitForTimeout(200);
    assert.deepEqual(vendor,[]);
    assert.equal(await page.locator('#toolya-clarity-tag').count(),0);
    assert.equal(await page.locator('#private-fixture').inputValue(),'unsaved fixture value');
    assert.equal(await page.locator('#toolya-consent-clarity').isChecked(),false);
    assert.match(await page.locator('#toolya-consent-panel p').textContent(),/180 Tage/);
    console.log('TOOLYA_CONSENT_V5_DELAYED_START_PASS');
  }finally{if(release)release();await ctx.close();await browser.close();}
});


test('v5 draft-safe stop: all canonical tools, home and account routes retain their document and private unsaved inputs', {timeout:90000}, async()=>{
  const browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:640}});
  const base='https://toolya.app', key='toolya.analytics.consent.v5',TTL=180*86400000;
  const moduleSource=fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8');
  const vendor=[];
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===base){
      if(url.pathname==='/assets/toolya-consent.js')return route.fulfill({contentType:'text/javascript',body:consent});
      if(url.pathname==='/shared/toolya/clarity-public.mjs')return route.fulfill({contentType:'text/javascript',body:moduleSource});
      if(url.pathname==='/assets/toolya-consent.css')return route.fulfill({contentType:'text/css',body:''});
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><head><script src="/assets/toolya-consent.js" defer></script></head><body><main><input id="draft"><textarea id="notes"></textarea><input type="file" id="attachment"></main><footer></footer></body></html>'});
    }
    vendor.push(url.href);
    return route.fulfill({contentType:'text/javascript',body:''});
  });
  const paths=['/','/en/','/dashboard/','/admin-stats-dashboard/','/auth/','/unknown/','/parkplatz-merker/',...['wishes','budget','moving','plants','housemates','estate','car','pet-health','parking','loans','meters','baking'].map(s=>'/tools/'+s+'/index.html')];
  try{
    for(const pathname of paths){
      const page=await ctx.newPage();
      // Give each isolated fixture its own initial consent, not renewed on navigation.
      await page.goto(base+pathname);
      await page.evaluate(k=>{localStorage.removeItem(k);},key);
      await page.reload();
      if(!await page.locator('#toolya-consent-panel').isVisible())await page.locator('#toolya-consent-settings').click();
      await page.locator('#toolya-consent-panel .accept').click();
      await page.waitForFunction(()=>window['ga-disable-G-11L9Y8YK7B']===false&&!!window.gtag);
      await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('googletagmanager.com/gtag/js')));
      await page.locator('#draft').fill('unsaved synthetic draft');
      await page.locator('#notes').fill('synthetic notes');
      await page.locator('#attachment').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('synthetic attachment')});
      await page.evaluate(()=>{window.fixtureModel={unsaved:'in-memory fixture'};window.fixtureDocument=document;document.cookie='_ga=fixture; path=/; Secure';});
      const before=vendor.length;
      await page.evaluate(({key,TTL})=>{
        const record=JSON.parse(localStorage.getItem(key)),now=Date.now();
        record.statistics.decidedAt=new Date(now-TTL-1000).toISOString();
        record.statistics.expiresAt=new Date(now-1000).toISOString();
        localStorage.setItem(key,JSON.stringify(record));
        document.dispatchEvent(new Event('visibilitychange'));
      },{key,TTL});
      await page.waitForFunction(()=>window['ga-disable-G-11L9Y8YK7B']===true);
      assert.equal(await page.evaluate(()=>window.fixtureDocument===document),true,pathname+' document retained');
      assert.equal(await page.locator('#draft').inputValue(),'unsaved synthetic draft',pathname);
      assert.equal(await page.locator('#notes').inputValue(),'synthetic notes',pathname);
      assert.equal(await page.locator('#attachment').evaluate(el=>el.files[0]?.name),'fixture.txt',pathname);
      assert.equal(await page.evaluate(()=>window.fixtureModel?.unsaved),'in-memory fixture',pathname);
      assert.equal(await page.locator('#toolya-metricool-tracker').count(),0,pathname);
      assert.equal(await page.locator('#toolya-clarity-tag').count(),0,pathname);
      assert.doesNotMatch(await page.evaluate(()=>document.cookie),/_ga=/);
      assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).statistics.decision,key),'unknown');
      assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).clarity.decision,key),'granted');
      await page.evaluate(()=>document.dispatchEvent(new Event('toolya:baking-save-confirmed')));
      // The stopped document never resumes or replays events on renewal.
      if(!await page.locator('#toolya-consent-panel').isVisible())await page.locator('#toolya-consent-settings').click();
      await page.locator('#toolya-consent-panel .accept').click();
      assert.equal(await page.evaluate(()=>window['ga-disable-G-11L9Y8YK7B']),true);
      assert.equal(await page.evaluate(()=>window.fixtureDocument===document),true);
      assert.equal(await page.locator('#draft').inputValue(),'unsaved synthetic draft');
      assert.equal(vendor.length,before,pathname+' no additional vendor requests');
      await page.close();
    }
    assert.equal(vendor.some(u=>/metricool\.com|clarity\.ms/.test(u)),false);
    console.log('TOOLYA_CONSENT_V5_DRAFT_SAFE_PASS');
  }finally{await ctx.close();await browser.close();}
});


test('v5 dynamic editor boundary: late module, active vendor quarantine and attribute changes', {timeout:90000}, async()=>{
  const browser=await chromium.launch({headless:true});
  const base='https://toolya.app', key='toolya.analytics.consent.v5', block='toolya.analytics.reload-vendors-blocked.v5';
  const moduleSource=fs.readFileSync(path.join(root,'shared/toolya/clarity-public.mjs'),'utf8');
  const vendor=[];
  let hold=false,notify,release;
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:640}});
  await ctx.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin===base){
      if(url.pathname==='/assets/toolya-consent.js')return route.fulfill({contentType:'text/javascript',body:consent});
      if(url.pathname==='/assets/toolya-consent.css')return route.fulfill({contentType:'text/css',body:''});
      if(url.pathname==='/shared/toolya/clarity-public.mjs'){
        if(hold){const wait=new Promise(resolve=>{release=resolve;});notify();await wait;}
        return route.fulfill({contentType:'text/javascript',body:moduleSource});
      }
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><head><script src="/assets/toolya-consent.js" defer></script></head><body><main>Public fixture</main><footer></footer></body></html>'});
    }
    vendor.push(url.href);
    return route.fulfill({contentType:'text/javascript',body:''});
  });
  const reloadOnly=()=>vendor.filter(u=>/metricool\.com|clarity\.ms/.test(u));
  try{
    // Legal pages mount interactive settings asynchronously: explicitly ineligible.
    const legal=await ctx.newPage();
    await legal.goto(base+'/privacy.html');
    await legal.locator('#toolya-consent-panel .accept').click();
    await legal.evaluate(async()=>{await import('/shared/toolya/clarity-public.mjs?v=20261206-purpose-v5');});
    assert.equal(reloadOnly().length,0);
    await legal.close();
    // With both grants still valid, a field inserted during a delayed import
    // must prevent *both* reload-only vendors from ever starting.
    const page=await ctx.newPage();
    hold=true;const pending=new Promise(resolve=>{notify=resolve;});
    await page.goto(base+'/umzugskisten/',{waitUntil:'domcontentloaded'});
    await pending; // grant from legal page has already initiated module import
    await page.evaluate(()=>{
      const field=document.createElement('textarea');field.id='late-draft';field.value='Synthetic unsaved value';
      document.querySelector('main').append(field);window.fixtureDocument=document;
    });
    hold=false;release();
    await page.evaluate(async()=>{await import('/shared/toolya/clarity-public.mjs?v=20261206-purpose-v5');});
    assert.equal(reloadOnly().length,0);
    assert.equal(await page.locator('#toolya-metricool-tracker,#toolya-clarity-tag').count(),0);
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).clarity.decision,key),'granted');
    await page.evaluate(k=>{
      const v=JSON.parse(localStorage.getItem(k)),now=Date.now();
      v.statistics.decidedAt=new Date(now-180*86400000-1000).toISOString();
      v.statistics.expiresAt=new Date(now-1000).toISOString();
      localStorage.setItem(k,JSON.stringify(v));
      document.dispatchEvent(new Event('visibilitychange'));
    },key);
    await page.waitForFunction(()=>window['ga-disable-G-11L9Y8YK7B']===true);
    assert.equal(await page.evaluate(()=>window.fixtureDocument===document),true);
    assert.equal(await page.locator('#late-draft').inputValue(),'Synthetic unsaved value');
    await page.close();

    // Unexpected dynamic editor after vendor start: unload the public
    // document before ordinary user interaction and block reload-only
    // vendors for the rest of this tab. The consent record is unchanged.
    for(const mode of ['insert','attribute','unmask']){
      const active=await ctx.newPage();
      await active.goto(base+'/umzugskisten/');
      if(!await active.locator('#toolya-consent-panel').isVisible())await active.locator('#toolya-consent-settings').click();
      await active.locator('#toolya-consent-panel .accept').click();
      await active.waitForFunction(()=>!!document.getElementById('toolya-metricool-tracker')&&!!document.getElementById('toolya-clarity-tag'));
      await active.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('tracker.metricool.com'))&&performance.getEntriesByType('resource').some(e=>e.name.includes('clarity.ms/tag/')));
      const before=reloadOnly().length;
      const decision=await active.evaluate(k=>localStorage.getItem(k),key);
      if(mode==='attribute'){
        await active.evaluate(()=>{const input=document.createElement('input');input.type='hidden';input.id='dynamic-hidden';document.querySelector('main').append(input);});
        assert.equal(await active.locator('#toolya-clarity-tag').count(),1,'hidden input alone is not an editor');
      }
      const nav=active.waitForNavigation({timeout:15000});
      await active.evaluate(mode=>{
        if(mode==='attribute')document.querySelector('#dynamic-hidden').type='text';
        else if(mode==='unmask')document.querySelector('main').setAttribute('data-clarity-unmask','true');
        else document.querySelector('main').append(document.createElement('textarea'));
      },mode);
      await nav;
      await active.waitForFunction(()=>!!document.getElementById('toolya-consent-panel'));
      await active.evaluate(async()=>{await import('/shared/toolya/clarity-public.mjs?v=20261206-purpose-v5');});
      assert.equal(await active.evaluate(k=>sessionStorage.getItem(k),block),'1');
      assert.equal(await active.evaluate(k=>localStorage.getItem(k),key),decision);
      assert.equal(await active.locator('#toolya-metricool-tracker,#toolya-clarity-tag').count(),0);
      assert.equal(reloadOnly().length,before,'quarantined tab must not restart reload-only vendors');
      await active.reload();
      await active.evaluate(async()=>{await import('/shared/toolya/clarity-public.mjs?v=20261206-purpose-v5');});
      assert.equal(reloadOnly().length,before,'quarantine must survive ordinary reload');
      await active.close();
    }
    console.log('TOOLYA_DYNAMIC_EDITOR_BOUNDARY_PASS');
  }finally{if(release)release();await ctx.close();await browser.close();}
});
