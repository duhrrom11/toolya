// Contrast contracts for the shared theme. The browser test uses only local CSS
// and synthetic markup; it never loads app scripts or production data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const read = p => readFileSync(new URL('../../'+p, import.meta.url), 'utf8');
const tokens = read('shared/toolya/tokens.css');
function channels(value) {
  if (value.startsWith('#')) return value.slice(1).match(/../g).map(v=>parseInt(v,16));
  return (value.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
}
function lum(value) {
  const values = channels(value).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  assert.equal(values.length,3,value);
  return values[0]*.2126+values[1]*.7152+values[2]*.0722;
}
function contrast(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function check(a,b,label,min=4.5){assert(contrast(a,b)>=min,label+': '+a+' / '+b+' = '+contrast(a,b).toFixed(2))}
function roles(block){return Object.fromEntries([...block.matchAll(/--ty-([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(m=>[m[1],m[2]]))}
test('semantic palette: text, controls, hover and focus meet WCAG contrast thresholds',()=>{
 const light=roles(tokens.split('body.b3-dark')[0]);
 const dark={...light,...roles(tokens.split('body.b3-dark')[1].split('}')[0])};
 assert.equal(light.bg,'#F6F7FB');assert.equal(light.primary,'#344DB1');assert.equal(light.accent,'#F8E3A0');
 for(const [mode,t] of Object.entries({light,dark})){
  for(const bg of ['bg','surface','soft']){
   check(t.text,t[bg],mode+' text '+bg);
   check(t['text-muted'],t[bg],mode+' secondary '+bg);
   check(t.focus,t[bg],mode+' focus '+bg,3);
   check(t.line,t[bg],mode+' input boundary '+bg,3);
  }
  check(t['on-primary'],t.primary,mode+' action');
  check(t['on-primary'],t['primary-hover'],mode+' hover');
  check(t['on-accent'],t.accent,mode+' accent');
 }
 for(const color of ['#283d94','#344DB1','#4059bc'])check('#ffffff',color,'legacy header gradient');
 check('#222d49','#f8e3a0','bright legacy utility');
 check('#493a10','#f8e3a0','semantic accent');
 check('#ffffff','#27634f','dark legacy utility');
 check('#83d6aa','#26334e','dark positive status');
 check('#75829d','#ffffff','light input boundary',3);
 check('#7888a9','#1a2338','dark input boundary',3);
});
test('isolated Chromium: shared CSS renders readable controls on mobile and desktop',{timeout:60000},async()=>{
 const styles=['assets/helferlein-b3.css','assets/helferlein-b3-haushaltsbuch.css','shared/toolya/tokens.css','shared/toolya/header.css','shared/toolya/footer.css','shared/toolya/cyan-utilities.css'].map(read).join('\n');
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({reducedMotion:'reduce'});
  await context.route('**/*',r=>r.abort());
  const page=await context.newPage();
  mkdirSync('test-results/cobalt-sunshine',{recursive:true});
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:900});
   for(const dark of [false,true]){
    await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+styles+'</style><body class="b3 b3-haushaltsbuch'+(dark?' b3-dark':'')+'"><header class="b3-header"><div class="b3-tool-title"><h1>Haushaltsbuch</h1><p>Deine Finanzen im Blick</p></div></header><main class="b3-dashboard"><section class="bg-white" style="padding:16px"><p id="ink">Beispieltext</p><button id="primary" class="b3-action">Speichern</button> <button id="secondary" class="b3-action b3-outline">Abbrechen</button><p><label>Bezeichnung <input id="field" placeholder="Buchung" value="Einkauf"></label></p><button id="mint" class="bg-emerald-400 text-white">Akzent</button> <button id="green" class="bg-emerald-600 text-white">Bestätigen</button><p><a id="donate" class="toolya-donation" href="#donate">Unterstützen</a></p></section></main></body>');
    const pairs=await page.evaluate(()=>{
     const result={};
     for(const id of ['ink','primary','secondary','field','mint','green','donate']){
      const el=document.getElementById(id),s=getComputedStyle(el);
      const gradient=s.backgroundImage.match(/rgba?\([^)]+\)/g);
      let surface=s.backgroundColor;
      for(let p=el.parentElement;surface==='rgba(0, 0, 0, 0)'&&p;p=p.parentElement)surface=getComputedStyle(p).backgroundColor;
      result[id]={fg:s.color,bg:gradient||[surface]};
     }
     return result;
    });
    for(const [id,p] of Object.entries(pairs))for(const bg of p.bg)check(p.fg,bg,width+' '+(dark?'dark':'light')+' '+id);
    await page.locator('#field').focus();
    assert.notEqual(await page.locator('#field').evaluate(el=>getComputedStyle(el).outlineStyle),'none');
    await page.screenshot({path:'test-results/cobalt-sunshine/'+width+'-'+(dark?'dark':'light')+'.png',fullPage:true});
   }
  }
 }finally{await browser.close()}
});

test('Inside homepage CTA: original DE/EN card and CSS stay readable in light/dark, hover and keyboard focus',{timeout:60000},async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({reducedMotion:'reduce'});
  await context.route('**/*',r=>r.abort());
  const page=await context.newPage();
  for(const file of ['index.html','en/index.html']){
   const html=read(file);
   const card=html.match(/<aside class="ty-adventure-panel ty-inside-feature"[\s\S]*?<\/aside>/)?.[0];
   assert.ok(card,file+' Inside card');
   const inline=[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
   const bundled=html.match(/href="(\/assets\/perf\/home-styles\.[a-f0-9]+\.css)"/)?.[1];
   assert.ok(bundled,file+' homepage stylesheet');
   const css=[read(bundled.slice(1)),tokens,read('shared/toolya/cyan-utilities.css'),inline].join('\n');
   for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:900});
    for(const dark of [false,true]){
     await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body class="b3-home'+(dark?' b3-dark':'')+'">'+card+'</body>');
     const photo=await page.locator('img.ty-inside-feature-photo').evaluate(el=>{
      const s=getComputedStyle(el),b=el.getBoundingClientRect();
      return {fit:s.objectFit,width:b.width,height:b.height};
     });
     assert.equal(photo.fit,'contain',file+' uncropped photo');
     assert.ok(photo.width>0&&photo.height>0);
     assert.ok(Math.abs(photo.height-photo.width*941/1672)<1.5,file+' original photo aspect ratio at '+width);
     const link=page.locator('a.ty-inside-feature-link');
     const verify=async state=>{
      const s=await link.evaluate(el=>{const c=getComputedStyle(el);return {fg:c.color,bg:c.backgroundColor,image:c.backgroundImage,height:el.getBoundingClientRect().height,outline:c.outlineStyle}});
      assert.equal(s.image,'none',state);check(s.fg,s.bg,file+' '+width+' '+dark+' '+state);
      assert.ok(s.height>=44,state+' touch target');
      if(state==='focus')assert.notEqual(s.outline,'none');
     };
     await verify('normal');
     await link.hover();await verify('hover');
     await page.mouse.move(0,0);
     await page.keyboard.press('Tab');assert.equal(await link.evaluate(el=>el===document.activeElement),true);
     await verify('focus');
    }
   }
  }
 }finally{await browser.close()}
});

test('DE/EN homepage navigation follows the dark palette with readable controls',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({reducedMotion:'reduce'});
  await context.route('**/*',route=>route.abort());
  const page=await context.newPage();
  const palette=roles(tokens.split('body.b3-dark')[1].split('}')[0]);
  for(const file of ['index.html','en/index.html']){
   const html=read(file);
   const topbar=html.match(/<div class="b3-hub-topbar">[\s\S]*?<\/nav>\s*<\/div>/)?.[0];
   const bundled=html.match(/href="\/(assets\/perf\/home-styles\.[a-f0-9]+\.css)"/)?.[1];
   assert.ok(topbar&&bundled,file);
   const inline=[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(match=>match[1]).join('\n');
   const css=[read(bundled),read('shared/toolya/cyan-utilities.css'),inline,tokens].join('\n');
   for(const width of [320,390,1280]){
    const label=file+' '+width;
    await page.setViewportSize({width,height:900});
    await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body class="b3-home"><header class="b3-hub-header ty-adventure">'+topbar+'</header></body>');
    const bar=page.locator('.b3-hub-topbar');
    const light=await bar.evaluate(el=>getComputedStyle(el).backgroundColor);
    assert.deepEqual(channels(light),[255,255,255],label+' light header');
    await page.locator('body').evaluate(el=>el.classList.add('b3-dark'));
    const snapshot=async locator=>locator.evaluate(el=>{
     const style=getComputedStyle(el);
     let surface=el;
     while(surface.parentElement&&getComputedStyle(surface).backgroundColor==='rgba(0, 0, 0, 0)')surface=surface.parentElement;
     return {color:style.color,background:getComputedStyle(surface).backgroundColor};
    });
    const darkBar=await snapshot(bar);
    assert.deepEqual(channels(darkBar.background),channels(palette.surface),label+' dark header');
    for(const selector of ['.b3-hub-logo','.ty-adventure-nav summary','.ty-language-switcher a','#ty-connection','#settingsBtn','#userInfo']){
     for(const control of await bar.locator(selector).all()){
      const style=await snapshot(control);
      check(style.color,style.background,label+' '+selector);
     }
    }
    const status=bar.locator('#ty-connection');
    await status.evaluate(el=>el.dataset.online='false');
    const offline=await snapshot(status);
    check(offline.color,offline.background,label+' offline');
    assert.equal(await bar.locator('#settingsBtn img').evaluate(el=>getComputedStyle(el).filter),'invert(1)',label+' gear');
    for(const menu of await bar.locator('.ty-adventure-nav details').all()){
     const summary=menu.locator('summary');
     await summary.focus();
     await summary.press('Enter');
     const dropdown=menu.locator('.ty-adventure-dropdown');
     assert.ok(await dropdown.isVisible(),label+' keyboard opens dropdown');
     const surface=await snapshot(dropdown);
     assert.deepEqual(channels(surface.background),channels(palette.surface),label+' dark dropdown');
     const link=dropdown.locator('a').first();
     await link.hover();
     const hovered=await snapshot(link);
     check(hovered.color,hovered.background,label+' dropdown hover');
     await summary.press('Enter');
     assert.ok(await dropdown.isHidden(),label+' keyboard closes dropdown');
    }
   }
  }
 }finally{await browser.close()}
});

test('UX shell resolves supported theme choices without reading account data',async()=>{
 const {normalizeTheme,resolveTheme}=await import('../../shared/toolya/ux-shell.mjs');
 assert.equal(normalizeTheme('invalid'),'light');
 assert.equal(resolveTheme('light',true),'light');
 assert.equal(resolveTheme('dark',false),'dark');
 assert.equal(resolveTheme('system',true),'dark');
 assert.equal(resolveTheme('system',false),'light');
});
test('isolated UX shell: settings, navigation, shortcuts and browser-local widget preferences',{timeout:60000},async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const styles=read('shared/toolya/tokens.css')+read('shared/toolya/platform.css');
  const shell=read('shared/toolya/ux-shell.mjs');
  await context.route('https://toolya.invalid/**',async route=>{
   if(route.request().url().endsWith('/ux-shell.mjs'))return route.fulfill({contentType:'text/javascript',body:shell});
   if(route.request().url().endsWith('/section-navigation.mjs'))return route.fulfill({contentType:'text/javascript',body:read('shared/toolya/section-navigation.mjs')});
   if(route.request().url().endsWith('/dashboard/'))return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+styles+'</style><body><button id="settingsBtn">Settings</button><main><section class="sync-panel">Status</section><section><div id="favorites">Favourites</div></section><section><div id="recent">Recent</div></section><h2 id="calendar-heading">Calendar</h2><details id="calendar-create"><summary>Add event</summary><input id="event" /></details><details id="calendar-delivery"><summary>Connect</summary><p>Read-only example</p></details><details id="calendar-legacy"><summary>Tasks</summary><input id="task-text" /></details><section id="wish-profiles">Profiles</section><section id="wish-cards">Cards</section></main><details class="toolya-appearance" open><summary>Appearance</summary><div class="ty-settings-content"></div></details><script type="module">import {mountUxShell} from "/ux-shell.mjs";mountUxShell({locale:()=>"en",tools:{}})</script></body>'});
   return route.abort();
  });
  await context.route('**/*',route=>route.request().url().startsWith('https://toolya.invalid/')?route.fallback():route.abort());
  const page=await context.newPage();await page.goto('https://toolya.invalid/dashboard/');
  await page.locator('#ty-ux-theme').selectOption('dark');
  assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('b3-dark')),true);
  await page.locator('#ty-ux-widget-settings, .ty-ux-widget-settings summary').first().click();
  await page.locator('.ty-ux-widget-settings input').first().uncheck();
  assert.equal(await page.locator('#favorites').isVisible(),false);
  assert.equal(await page.locator('.ty-ux-mobile-nav').isVisible(),true);
  assert.equal(await page.locator('.ty-ux-quick-grid a').count(),6);
  assert.match(await page.getByRole('link',{name:'Add wish list'}).getAttribute('href'),/\/dashboard\/\?wishes=add&lang=en#wish-profiles$/);
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme),'dark');
  await page.reload();
  await page.locator('#ty-ux-theme').waitFor();
  assert.equal(await page.locator('#ty-ux-theme').inputValue(),'dark');
  assert.equal(await page.locator('#favorites').isVisible(),false);
  await page.getByRole('link',{name:'Add event'}).click();
  await page.locator('#calendar-create[open]').waitFor();
  assert.equal(await page.locator('#calendar-create').getAttribute('open'),'');
  await page.getByRole('link',{name:'Connect calendar: subscription & push'}).click();
  await page.locator('#calendar-delivery[open]').waitFor();
  assert.equal(await page.locator('#calendar-delivery').getAttribute('open'),'');
  await page.getByRole('link',{name:'Add task'}).click();
  await page.locator('#calendar-legacy[open]').waitFor();
  assert.equal(await page.locator('#calendar-legacy').getAttribute('open'),'');
  assert.equal(await page.locator('#task-text').evaluate(el=>el===document.activeElement),true);
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.equal(await page.locator('.ty-ux-mobile-nav').isVisible(),width<768);
  }
 }finally{await browser.close()}
});

test('guest onboarding and demos: real home markup, no external requests or stored demo values',{timeout:60000},async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  for(const lang of ['de','en']){
   const context=await browser.newContext({viewport:{width:320,height:900},reducedMotion:'reduce'});
   const styles=read('shared/toolya/tokens.css')+read('shared/toolya/platform.css');
   const home=read(lang==='de'?'index.html':'en/index.html');
   const cards=[...home.matchAll(/class="tool-card ty-tool-card" data-id="([^"]+)"/g)].map(m=>m[1]);
   assert.equal(cards.length,12);
   const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+styles+'</style><body><main id="toolDiscovery"></main><div id="toolsGrid">'+cards.map(id=>'<div class="tool-card" data-id="'+id+'"><button class="fav-btn" aria-pressed="false"></button></div>').join('')+'</div><script type="module">import {mountUxShell} from "/ux-shell.mjs";mountUxShell({locale:()=>'+JSON.stringify(lang)+',tools:{}})</script></body>';
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://toolya.invalid')return route.abort();
    if(url.pathname==='/ux-shell.mjs')return route.fulfill({contentType:'text/javascript',body:read('shared/toolya/ux-shell.mjs')});
    if(url.pathname==='/section-navigation.mjs')return route.fulfill({contentType:'text/javascript',body:read('shared/toolya/section-navigation.mjs')});
    if(url.pathname==='/'||url.pathname==='/en/')return route.fulfill({contentType:'text/html',body:html});
    return route.abort();
   });
   const page=await context.newPage();await page.goto('https://toolya.invalid'+(lang==='de'?'/':'/en/'));
   await page.locator('#ty-ux-welcome summary').click();
   assert.equal(await page.locator('#ty-ux-welcome input[type=checkbox]').count(),12);
   await page.locator('#ty-ux-demo summary').click();
   await page.locator('#ty-ux-demo input').fill('1400');
   assert.match(await page.locator('#ty-ux-demo output').textContent(),/1[.,]000/);
   await page.locator('#ty-ux-extra-demos summary').click();
   await page.locator('#ty-ux-extra-demos input[type=checkbox]').first().check();
   assert.match(await page.locator('#ty-ux-extra-demos output').first().textContent(),/1 (von|of) 3/);
   await page.locator('#ty-ux-extra-demos input[type=number]').fill('4');
   assert.match(await page.locator('#ty-ux-extra-demos output').last().textContent(),/heute|today/);
   assert.equal(await page.evaluate(()=>localStorage.length),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await context.close();
  }
 }finally{await browser.close()}
});
