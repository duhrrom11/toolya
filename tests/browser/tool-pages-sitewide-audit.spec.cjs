// Public editorial pages only. All external connections and non-GET traffic blocked.
const {test,expect}=require('playwright/test');
const {execFileSync}=require('node:child_process');
const {writeFileSync}=require('node:fs');
const {inspectAccessibility}=require('./accessibility-evidence.cjs');
test.use({serviceWorkers:'block'});
const origin='http://127.0.0.1:4173';
const files=execFileSync('git',['ls-files','-z','--','*.html'],{encoding:'utf8'}).split('\0').filter(p=>p&&!/^(tests|tools|dashboard|admin-stats-dashboard)\//.test(p)).sort();
for(const path of files)test('editorial accessibility inventory: '+path,async({page},info)=>{
 await page.route('**/*',route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===origin&&req.method()==='GET')return route.continue();
  return route.abort();
 });
 const response=await page.goto(origin+'/'+path,{waitUntil:'domcontentloaded'});
 expect(response?.ok()).toBe(true);
 const report=[],deep=[];
 if(path==='404.html'){
  await expect(page.locator('h1:visible')).toHaveCount(1);
  await page.evaluate(()=>localStorage.setItem('toolya-locale-v1','en'));
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('h1:visible')).toHaveCount(1);
  await expect(page.locator('h1:visible')).toHaveText("We couldn't find this page");
 }
 for(const [width,scheme] of [320,390,768,1440].flatMap(w=>['light','dark'].map(s=>[w,s]))){
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
  const metrics=await page.evaluate(()=>{
   const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible';
   const named=e=>Boolean(e.getAttribute('aria-label')?.trim()||e.getAttribute('aria-labelledby')?.split(/\s+/).some(id=>document.getElementById(id)?.textContent?.trim())||e.labels?.length||e.textContent?.trim()||e.getAttribute('title')?.trim()||e.querySelector('img[alt]:not([alt=""])'));
   const controls=[...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary')].filter(visible);
   const id=e=>e.id||e.getAttribute('name')||e.tagName+':'+(e.textContent||'').trim().slice(0,40);
   return {language:document.documentElement.lang,headingCount:[...document.querySelectorAll('h1')].filter(visible).length,viewport:innerWidth,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),unnamedCandidates:controls.filter(e=>!named(e)).map(id),smallTargetCandidates:controls.filter(e=>{const r=e.getBoundingClientRect();return r.width<24&&r.height<24}).map(id),missingAlt:[...document.querySelectorAll('img:not([alt])')].filter(visible).map(id),effectiveScheme:getComputedStyle(document.documentElement).colorScheme};
  });
  report.push({width,requestedScheme:scheme,...metrics});
  deep.push({width,requestedScheme:scheme,...await inspectAccessibility(page)});
 }
 await page.setViewportSize({width:640,height:900});
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 deep.push({width:640,requestedScheme:'dark',rootTextScale:2,...await inspectAccessibility(page)});
 await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
 writeFileSync(info.outputPath('editorial-accessibility-deep.json'),JSON.stringify({path,scope:'public local only; computed AX names, conservative flat-colour contrast, target geometry, root font scaling; candidates not conformance',views:deep},null,2));
 writeFileSync(info.outputPath('editorial-accessibility.json'),JSON.stringify({path,scope:'read-only local public page; external assets blocked; candidate flags, not WCAG verdict',views:report},null,2));
 // Evidence for representative pages, not a claim of manual review.
 if(/^(?:index\.html|en\/index\.html|hautnah\/index\.html|en\/unplugged\/index\.html|labs\/erste-nacht\/index\.html|haushaltsbuch\/index\.html|en\/household-budget\/index\.html)$/.test(path)){
  await page.setViewportSize({width:320,height:900});await page.screenshot({path:info.outputPath('editorial-320.png'),fullPage:false});
 }
});
