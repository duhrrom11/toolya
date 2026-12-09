// Every Supabase, mail, analytics and non-static external request is blocked.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('.'),routes=['budget','moving','housemates','estate','car','pet-health','parking','loans','plants','meters','baking','wishes'];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{const server=http.createServer((req,res)=>{let url=new URL(req.url,'http://local').pathname;if(url.endsWith('/'))url+='index.html';const file=path.resolve(root,'.'+decodeURI(url));if(!file.startsWith(root+'/'))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file))}catch{res.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port,staticHosts=new Set(['cdn.tailwindcss.com','unpkg.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com']);
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});fs.mkdirSync('test-results',{recursive:true});
 try{const context=await browser.newContext({viewport:{width:320,height:812},isMobile:true,hasTouch:true});let blockedWrites=0;const blockedWriteUrls=[];
 let dashboardVerifiedFixture=false;
 const guard=r=>{const u=new URL(r.request().url());
 // Isolated registered user for protected tool interactions.
 // No Supabase request is ever sent; all snapshot reads are in-memory.
 if(u.origin===origin&&u.pathname==='/assets/vendor/supabase-2.119.2.js'&&(/\/tools\/(budget|moving|housemates|car|pet-health|parking|loans|plants|meters|baking|wishes)\//.test(r.request().frame()?.url()||'')||(dashboardVerifiedFixture&&new URL(r.request().frame().url()).pathname==='/dashboard/'))){
  return r.fulfill({status:200,contentType:'text/javascript',body:`
   (()=>{
   const dashboardTables=['dashboard_tasks','dashboard_reminders'];
   const fixtureKey='mascot-dashboard-cloud-fixture';
   const readRows=()=>JSON.parse(sessionStorage.getItem(fixtureKey)||'{"dashboard_tasks":[],"dashboard_reminders":[]}');
   const writeRows=rows=>sessionStorage.setItem(fixtureKey,JSON.stringify(rows));
   window.supabase={createClient(){return {
    auth:{
     async getUser(){return {data:{user:{id:'mascot-fixture-user',is_anonymous:false}},error:null}},
     async getSession(){return {data:{session:null},error:null}},
     onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},
     async signOut(){return {error:null}}
    },
    from(table){
     if(dashboardTables.includes(table)){
      const filters=[];let action='read',values;
      const query={
       select(){return this},eq(k,v){filters.push(r=>r[k]===v);return this},
       is(k,v){filters.push(r=>(r[k]??null)===v);return this},order(){return this},limit(){return this},
       insert(v){action='insert';values=v;return this},update(v){action='update';values=v;return this},
       async single(){const result=await this;return {data:result.data?.[0]??null,error:result.error}},
       then(resolve,reject){return Promise.resolve().then(()=>{
        const rows=readRows(),list=rows[table],uid='mascot-fixture-user';
        if(action==='insert'){
         if(values.user_id!==uid)throw Error('Unexpected fixture owner');
         if(list.filter(r=>!r.deleted_at).length>=150)return {data:null,error:{message:'Maximal 150 '+(table==='dashboard_tasks'?'Aufgaben':'Erinnerungen')}};
         const row={...values,id:crypto.randomUUID(),revision:1,deleted_at:null};list.push(row);writeRows(rows);return {data:[row],error:null};
        }
        const matched=list.filter(r=>r.user_id===uid&&filters.every(fn=>fn(r)));
        if(action==='update'){matched.forEach(r=>Object.assign(r,values));writeRows(rows);}
        return {data:matched,error:null};
       }).then(resolve,reject)}
      };return query;
     }
     if(['wishlist_directory','wishlist_directory_favorites'].includes(table))return {select(){return this},eq(){return this},order(){return this},async limit(){return {data:[],error:null}},then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject)}};
     if(table!=='user_data')throw Error('Unexpected table');return {
     select(){return this},eq(){return this},
     async maybeSingle(){return {data:null,error:null}}
    }},
    async rpc(name){if(name==='wishlist_directory_filters')return {data:{countries:[],occasions:[],interests:[]},error:null};if(['search_wishlist_directory','search_wishlist_profiles','get_wishlist_public_profile','get_wishlist_public_list'].includes(name))return {data:[],error:null};throw Error('Unexpected cloud write in mascot fixture')}
   }}};
   })();
  `});
 }
if(u.origin===origin&&r.request().method()==='GET')return r.continue();if(staticHosts.has(u.hostname)&&r.request().method()==='GET')return r.continue();if(r.request().method()!=='GET'&&(u.pathname.includes('/rest/v1/')||u.pathname.includes('/functions/v1/'))&&!['/rest/v1/rpc/search_public_amazon_wishlists','/rest/v1/rpc/search_wishlist_profiles','/rest/v1/rpc/wishlist_profile_filters','/rest/v1/rpc/search_wishlist_directory','/rest/v1/rpc/wishlist_directory_filters'].includes(u.pathname)){blockedWrites++;blockedWriteUrls.push(r.request().method()+' '+u.hostname+u.pathname)}return r.abort()};await context.route('**/*',guard);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const updateStoredMascotPreferences=(target,updates)=>target.evaluate(updates=>{
  const key='helferlein-toolya-preferences-v1';
  const preferences=JSON.parse(localStorage.getItem(key)||'{}');
  localStorage.setItem(key,JSON.stringify({...preferences,...updates}));
  window.dispatchEvent(new StorageEvent('storage',{key}));
 },updates);
 async function verifyAuditHomeDropdowns(p){
  const menus=p.locator('.ty-adventure-nav details');assert.equal(await menus.count(),3);
  for(const menu of await menus.all()){
   const summary=menu.locator('summary'),popup=menu.locator('.ty-adventure-dropdown');
   await summary.click();await popup.waitFor({state:'visible'});
   const g=await popup.evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,viewport:innerWidth,items:[...e.querySelectorAll('a')].every(a=>a.scrollWidth<=a.clientWidth+1&&a.getBoundingClientRect().height>=44)}});
   assert(g.left>=-1&&g.right<=g.viewport+1&&g.width>=200&&g.items,'home dropdown '+JSON.stringify(g));
   assert(await popup.locator('a').count()>0,'home dropdown contains links');
   await popup.locator('a').first().focus();
   await p.keyboard.press('Escape');assert.equal(await menu.evaluate(e=>e.open),false,'Escape closes home dropdown');
   assert(await summary.evaluate(e=>document.activeElement===e),'focus returns to home menu trigger');
  }
 }
 async function verifyAuditToolDropdown(p,route){
  const menu=p.locator('.b3-more:visible').first();if(!await menu.count())return false;
  const summary=menu.locator('summary'),popup=menu.locator('.b3-more-content');await summary.click();await popup.waitFor({state:'visible'});
  const g=await popup.evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,viewport:innerWidth,items:[...e.querySelectorAll('.b3-more-item')].map(a=>({width:a.getBoundingClientRect().width,scroll:a.scrollWidth,client:a.clientWidth,height:a.getBoundingClientRect().height}))}});
  assert(g.left>=-1&&g.right<=g.viewport+1&&g.width>=Math.min(280,g.viewport-36),route+' dropdown '+JSON.stringify(g));
  assert(g.items.length>0&&g.items.every(a=>a.width>=g.width-32&&a.scroll<=a.client+1&&a.height>=44),route+' readable dropdown items '+JSON.stringify(g));
  await summary.click();assert.equal(await menu.evaluate(e=>e.open),false,route+' dropdown closes');return true;
 }

 // Verify real native keyboard copy, paste and cut without injecting clipboard handlers.
 // The browser runs against the local static server; no production accounts or data.
 await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
 async function verifyRealFormClipboard(route,sourceSelector,targetSelector,value){
  const source=page.locator(sourceSelector),target=page.locator(targetSelector);
  await source.waitFor({state:'visible'});
  await target.waitFor({state:'visible'});
  await source.fill(value);await target.fill('');
  await source.focus();await source.selectText();await page.keyboard.press('ControlOrMeta+C');
  await target.focus();await page.keyboard.press('ControlOrMeta+V');
  assert.equal(await target.inputValue(),value,route+' paste into real form field '+targetSelector);
  await source.focus();await source.selectText();await page.keyboard.press('ControlOrMeta+X');
  assert.equal(await source.inputValue(),'',route+' cut from real form field '+sourceSelector);
  await page.keyboard.press('ControlOrMeta+V');
  assert.equal(await source.inputValue(),value,route+' paste after cut '+sourceSelector);
  await source.fill('');await target.fill('');
 }
 async function verifyClipboard(route){
  await page.evaluate(()=>{
   for(const [id,value] of [['toolya-clipboard-source','Toolya Zwischenablage ✓'],['toolya-clipboard-target','']]){
    const field=document.createElement('textarea');field.id=id;field.value=value;
    field.setAttribute('aria-label',id);field.style.cssText='position:fixed;top:0;left:0;width:250px;height:50px;z-index:2147483647;background:white;color:black';
    document.body.append(field);
   }
  });
  const source=page.locator('#toolya-clipboard-source'),target=page.locator('#toolya-clipboard-target');
  await source.focus();await source.selectText();await page.keyboard.press('ControlOrMeta+C');
  await target.focus();await page.keyboard.press('ControlOrMeta+V');
  assert.equal(await target.inputValue(),'Toolya Zwischenablage ✓',route+' native copy/paste');
  await target.selectText();await page.keyboard.press('ControlOrMeta+X');
  assert.equal(await target.inputValue(),'',route+' native cut');
  await page.keyboard.press('ControlOrMeta+V');
  assert.equal(await target.inputValue(),'Toolya Zwischenablage ✓',route+' paste after cut');
  await page.evaluate(()=>{document.getElementById('toolya-clipboard-source').remove();document.getElementById('toolya-clipboard-target').remove()});
 }

 await page.goto(origin+'/tools/plants/');await page.waitForFunction(()=>document.getElementById('toolya-cloud-gate')===null,null,{timeout:10000}).catch(async e=>{console.error('PLANTS FIXTURE DIAGNOSTIC',await page.evaluate(()=>({gate:document.getElementById('toolya-cloud-gate')?.textContent?.slice(0,180)||null,ready:typeof plantsCloudReady!=='undefined'?plantsCloudReady:null})));throw e;});await page.waitForFunction(()=>window.toolyaBuddy);await page.evaluate(()=>{toolyaBuddy.dismiss();toolyaBuddy.setMotion('off')});
 await page.waitForFunction(()=>{const f=document.querySelector('.toolya-idle .ty-frame');return f&&!f.hidden});
 await page.waitForFunction(()=>{
  const frame=document.querySelector('.ty-tool-hero-inner>.ty-sprite-wrap>.ty-frame');
  return frame&&!frame.hidden&&/outfits(?:-q85\.[a-f0-9]{64})?\.webp/.test(frame.style.backgroundImage);
 });
 const themed=await page.evaluate(()=>{
  const hero=document.querySelector('.ty-tool-hero');
  const frame=hero.querySelector(':scope>.ty-tool-hero-inner>.ty-sprite-wrap>.ty-frame');
  const img=hero.querySelector('.ty-tool-hero-mascot');
  return {tool:hero.dataset.tool,character:hero.dataset.character,src:img.src,
   x:parseFloat(frame.style.getPropertyValue('--ty-a')),
   y:parseFloat(frame.style.getPropertyValue('--ty-y')),
   outfit:frame.style.backgroundImage};
 });
 assert.equal(themed.tool,'plants','plant header stays contextual');
 assert.equal(themed.character,'turquoise','default character preserved');
 assert(themed.src.startsWith('data:image/gif;'),'header never loads a wishlist gift image');
 assert(Math.abs(themed.x-2*100/7)<.01 && Math.abs(themed.y-2*100/3)<.01,
  'plant header must show outfit role 9, not wishlist role 0: '+JSON.stringify(themed));
 assert.equal(await page.locator('.toolya-idle .ty-frame').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)','sprite frame must not add a white image background');
 await page.addStyleTag({content:'.ty-frame{background-color:#fff}'});
 assert.equal(await page.locator('.toolya-idle .ty-frame').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)','alpha stylesheet wins over cached white CSS');
 const cachedAtlas=await page.locator('.toolya-idle .ty-frame').evaluate(e=>{const previous=e.style.backgroundImage;e.style.backgroundImage='url("/assets/toolya/outfits.webp")';const resolved=getComputedStyle(e).backgroundImage;e.style.backgroundImage=previous;return resolved});
 assert(cachedAtlas.includes('outfits.webp?v=20261115-alpha'),'old cached module URL is replaced by versioned alpha artwork');

 // The privacy dialog legitimately covers the lower mobile viewport until a choice is made.
 // Dismiss it explicitly before testing touch interactions with the mascot behind it.
 if (await page.locator('#toolya-consent-panel').isVisible()) {
  await page.locator('#toolya-consent-panel .reject').click();
  assert.equal(await page.locator('#toolya-consent-panel').isVisible(),false,'privacy choice closes overlay');
 }
 // The thematic header mascot replaces the removed idle strip for touch and keyboard.
 // Reset interaction state: other mascot checks can leave a cooldown or rotate the reaction text.
 await page.evaluate(()=>{toolyaBuddy.dismiss();toolyaBuddy.tickleTaps=[];toolyaBuddy.tickleCooldown=0;toolyaBuddy.tickleVariant=0});
 for(let i=0;i<5;i++)await page.locator('.ty-tool-hero-mascot').tap();

 await page.waitForFunction(()=>document.querySelector('.tb-body').textContent.includes('kitzlig'));
 assert.equal(await page.evaluate(()=>toolyaBuddy.tickle()),false,'cooldown');
 await page.evaluate(()=>{toolyaBuddy.dismiss();toolyaBuddy.tickleCooldown=0});await page.locator('.ty-tool-hero-mascot').focus();for(let i=0;i<5;i++)await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.tb-body').textContent.includes('Ohren'));
 assert.equal(await page.locator('.tb-avatar').evaluate(i=>i===document.activeElement),true);
 await page.evaluate(()=>{toolyaBuddy.show('warning','Wichtiger Hinweis');for(let i=0;i<5;i++)toolyaBuddy.tickle()});assert.equal(await page.locator('.tb-body').textContent(),'Wichtiger Hinweis');
 // Notices must remain centered in the current viewport, even after scrolling.
 const centered=async()=>page.locator('.tb-message-box').evaluate(el=>{const r=el.getBoundingClientRect();return {dx:Math.abs((r.left+r.right)/2-innerWidth/2),dy:Math.abs((r.top+r.bottom)/2-innerHeight/2),visible:r.width>0&&r.height>0}});
 let pos=await centered();assert(pos.visible&&pos.dx<3&&pos.dy<3,'notice centered at initial scroll '+JSON.stringify(pos));
 await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));pos=await centered();assert(pos.visible&&pos.dx<3&&pos.dy<3,'notice follows viewport after scrolling '+JSON.stringify(pos));

 await page.evaluate(()=>{window.confirmed=toolyaBuddy.confirm({message:'Sicher bestätigen?'})});assert.equal(await page.evaluate(()=>toolyaBuddy.tickle()),false);await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.confirmed),false);
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.tb-message-box .ty-frame').evaluate(e=>getComputedStyle(e).animationName),'none');
 await page.evaluate(()=>toolyaBuddy.dismiss());
 await updateStoredMascotPreferences(page,{character:'purple'});
 await page.getByRole('button',{name:'Einstellungen öffnen',exact:true}).click();
 assert.equal(await page.locator('.toolya-settings,#settingsModal .toolya-preferences').count(),0);
 await page.keyboard.press('Escape');
 // New homepage duo replaces the old idle shortcut. Existing shared buddy checks above
 // intentionally stay on a tool route where that shortcut remains part of the UI.
 await page.goto(origin);await page.waitForFunction(()=>window.toolyaHomeReady===true);await page.evaluate(()=>toolyaBuddy.dismiss());await verifyClipboard('home');
 // Regression: Swiss-French AltGr+2 and native paste must work in the account email field.
 await page.setViewportSize({width:1280,height:812});
 await page.locator('#settingsBtn').click();
 assert.equal(await page.locator('#settingsModal details.toolya-appearance').count(),1,'home uses one appearance accordion');
 assert.equal(await page.locator('#settingsModal details.toolya-appearance').evaluate(e=>e.open),false,'appearance settings initially collapsed');
 assert.equal(await page.locator('#settingsModal').textContent().then(s=>s.includes('Entdecke mehr Toolya')),false,'discovery settings link removed');
 assert.equal(await page.locator('#settingsModal .ty-settings-kofi-button').count(),1,'one Ko-fi button in settings');
 assert.equal(await page.locator('#settingsModal .ty-settings-kofi-button').getAttribute('href'),'https://ko-fi.com/toolya');
 assert.equal(await page.locator('#settingsModal .ty-settings-kofi-button').evaluate(e=>e.parentElement.lastElementChild===e),true,'Ko-fi is the last setting');
 const email=page.locator('#loginEmail');await email.waitFor({state:'visible'});await verifyRealFormClipboard('login','#loginEmail','#loginPassword','clipboard@example.ch');await email.fill('romi');
 await email.focus();await page.keyboard.insertText('@');
 assert.equal(await email.inputValue(),'romi@','native text insertion supports @');
 // Keyboard layout translation is OS-specific; test the produced @ input separately.
 await email.evaluate(el=>el.dispatchEvent(new InputEvent('beforeinput',{data:'@',inputType:'insertText',bubbles:true,cancelable:true})));
 await page.evaluate(async()=>{const field=document.getElementById('loginEmail');field.focus();const dt=new DataTransfer();dt.setData('text/plain','@example.ch');const ev=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true});window.__loginPasteAllowed=field.dispatchEvent(ev)});
 assert.equal(await page.evaluate(()=>window.__loginPasteAllowed),true,'login must not cancel native paste');
 assert.equal(await email.inputValue(),'romi@','synthetic clipboard event does not insert data');
 await email.fill('romi@example.ch');assert.equal(await email.inputValue(),'romi@example.ch','login accepts @');
 await page.keyboard.press('Escape');
 // Regression: a visible homepage notice must stay fully within the viewport in mobile and desktop-layout widths.
 for(const width of [320,390,900,960,1280]){
  await page.setViewportSize({width,height:812});
  await page.evaluate(()=>toolyaBuddy.show('warning','Willkommen bei Toolya'));
  const activeMessage=page.locator('.tb-message-box:visible');
  assert.equal(await activeMessage.count(),1,'exactly one active mascot message');
  const rect=await activeMessage.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight}});
  assert(rect.left>=0&&rect.right<=rect.viewportWidth+1&&rect.top>=0&&rect.bottom<=rect.viewportHeight+1,'home notice clipped at '+width+': '+JSON.stringify(rect));
  await page.evaluate(()=>toolyaBuddy.dismiss());
 }
 await page.setViewportSize({width:320,height:812});
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.locator('.ty-hero-stage').getAttribute('data-poses-ready'),'true','pose assets loaded');
 const hero=page.locator('.ty-hero-stage'),tickleButton=page.getByRole('button',{name:'Türkisfarbenes Maskottchen kitzeln',exact:true});
 for(let i=0;i<4;i++)await tickleButton.tap();
 assert.equal(await page.locator('.ty-duo-message').isVisible(),false,'four taps do not trigger Easter egg');
 await tickleButton.tap();assert.match(await page.locator('.ty-duo-message').textContent(),/kitzlig/);
 assert.equal(await hero.getAttribute('data-reaction'),null,'reduced motion does not animate');
 // Owner-approved simplified catalog: no finder, result count or onboarding.
 await page.locator('body[data-ty-ux-mounted="true"]').waitFor({state:'attached'});
 assert.equal(await page.locator('#toolSearch,#searchEmptyState,#b3-result-count,#toolDiscovery .b3-discovery-top,#ty-ux-start').count(),0);
 assert.equal(await page.locator('#toolsGrid + .b3-dashboard-teaser').count(),1,'dashboard directly follows tool grid');
 assert.equal(await page.locator('#toolsGrid .tool-card:visible').count(),12,'all original tools retained');
 assert.equal(await page.locator('#toolsGrid .tool-card[data-category="finanzen"]:visible').count(),3,'finance tools remain visible');
 assert.equal(await page.locator('#toolsGrid .tool-card[data-category="tiere"]:visible').count(),1,'pet tool remains visible');
 const homeCards=await page.locator('#toolsGrid .tool-card').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.id,href:n.querySelector('a.ty-tool-link')?.getAttribute('href'),label:n.querySelector('.fav-btn')?.getAttribute('aria-label')})));
 assert.equal(new Set(homeCards.map(c=>c.id)).size,12);
 assert.ok(homeCards.every(c=>c.href&&c.label),'every tool has navigation and an accessible favourite action');
 for(const id of ['wishlist','kassenbon','pflanzen','kisten'])await page.locator('.fav-btn[data-id="'+id+'"]').click();
 assert.equal(await page.locator('.b3-dashboard-card').count(),1,'dashboard card replaces the old favorites preview');
 await page.reload();await page.waitForFunction(()=>window.toolyaHomeReady===true);
 assert.equal(await page.locator('.fav-btn[aria-pressed="true"]').count(),4,'favorite state preserved across reload');
 assert.equal(await page.locator('.b3-dashboard-card').getAttribute('href'),'dashboard/');
 assert.equal(await page.locator('.b3-hub-topbar .b3-hub-logo img').count(),0,'top brand has no mascot');
 assert.equal(await page.locator('.b3-hub-topbar .b3-hub-nav button').count(),2,'header only offers account and settings');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'home mobile overflow');
 assert(await page.locator('.ty-hero-copy h1').evaluate(e=>e.getBoundingClientRect().right<=innerWidth&&e.scrollWidth<=e.clientWidth+1),'hero text fits mobile width');
 assert(await page.locator('#settingsBtn img').isVisible(),'mobile gear icon visible');
 await updateStoredMascotPreferences(page,{motion:'off',hidden:true});
 await page.waitForFunction(()=>document.querySelector('.ty-hero-stage').classList.contains('ty-duo-hidden'));
 await updateStoredMascotPreferences(page,{hidden:false});
 await page.waitForFunction(()=>!document.querySelector('.ty-hero-stage').classList.contains('ty-duo-hidden'));
 assert.equal(await page.locator('body').getAttribute('data-home-motion'),'off');
 assert(await page.locator('.ty-tool-card').evaluateAll(cards=>cards.every(e=>e.getBoundingClientRect().right<=innerWidth+1)),'every mobile card fits the viewport');
 await verifyAuditHomeDropdowns(page);
 await page.screenshot({path:'test-results/mascot-home-mobile.png',fullPage:true});
 const desktopContext=await browser.newContext({viewport:{width:1440,height:1024},storageState:await context.storageState()});
 await desktopContext.route('**/*',guard);const desktop=await desktopContext.newPage();desktop.on('pageerror',e=>errors.push(e.message));
 await desktop.goto(origin);await desktop.waitForFunction(()=>window.toolyaHomeReady===true);await desktop.evaluate(()=>toolyaBuddy.dismiss());
 await updateStoredMascotPreferences(desktop,{motion:'normal'});
 await desktop.locator('.b3-dashboard-card').hover();
 assert.equal(await desktop.locator('.ty-hero-stage').getAttribute('data-reaction'),null,'both header mascots remain static on hover');
 assert.equal(await desktop.locator('.ty-hero-character').count(),2,'both independent characters');
 await desktop.locator('.b3-hub-logo').hover();
 await desktop.waitForFunction(()=>!document.querySelector('.ty-hero-stage').dataset.reaction&&getComputedStyle(document.querySelector('.ty-hero-art')).opacity==='1'&&getComputedStyle(document.querySelector('.ty-live-duo')).opacity==='0');
 for(const width of [320,390,680,768,1024,1101,1440]){await desktop.setViewportSize({width,height:1024});await verifyAuditHomeDropdowns(desktop)}
 await desktop.screenshot({path:'test-results/mascot-home-desktop.png',fullPage:true});
 await desktop.locator('.ty-tool-card[data-id="wishlist"]').hover();
 await desktop.screenshot({path:'test-results/mascot-home-hover.png'});await desktopContext.close();

 let checkedMoreMenus=0;
 for(const route of routes){await page.goto(origin+'/tools/'+route+'/');await page.waitForFunction(()=>window.toolyaBuddy);if(route==='wishes'){
   // Clipboard and settings are exercised with an isolated verified user.
   // Guest denial is covered independently in the wishlist browser suite.
   await page.waitForFunction(()=>window.toolyaGuestAccess?.isVerified());
   assert.equal(await page.evaluate(()=>window.toolyaGuestAccess.isGuest()),false,'wishlist tool requires verified identity');
  }else if(await page.evaluate(()=>!!window.toolyaGuestAccess))await page.waitForFunction(()=>window.toolyaGuestAccess.isVerified());await verifyClipboard('tools/'+route);await page.locator('.toolya-signature-footer .ty-footer-wordmark').waitFor();assert.equal(await page.locator('.ty-footer-brand img').count(),0,route+' no mascot in the wordmark');assert.equal(await page.locator('.toolya-buddy').count(),1,route);await page.evaluate(()=>toolyaBuddy.dismiss());await page.waitForFunction(()=>{const f=document.querySelector('.toolya-idle .ty-frame');return f&&!f.hidden});
  if(await verifyAuditToolDropdown(page,route)){
   checkedMoreMenus++;
   if(checkedMoreMenus===1){await page.setViewportSize({width:1024,height:812});try{assert(await verifyAuditToolDropdown(page,route+' desktop'),'desktop More Tools menu visible')}finally{await page.setViewportSize({width:320,height:812})}}
  }
  const measurement=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();if(r.right<=321||r.width===0)return false;for(let p=e.parentElement;p;p=p.parentElement){if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)&&p.getBoundingClientRect().right<=321)return false}return true}).slice(0,20).map(e=>({tag:e.tagName,id:e.id,class:e.className,right:e.getBoundingClientRect().right}))}));
  if(route==='wishes')await page.screenshot({path:'test-results/mascot-wishes-mobile.png',fullPage:true});
  assert(measurement.scroll<=322,route+' overflow '+JSON.stringify(measurement));assert.equal(await page.evaluate(()=>toolyaBuddy.character),'purple');
  assert.equal(await page.locator('.toolya-settings').count(),0,route+' no standalone settings');
  // Every tool must expose the same responsive, collapsed settings sections as home.
  // Check in the isolated browser without opening accounts or touching production data.
  const settingsSnapshot=await page.evaluate(()=>{
   const modal=document.querySelector('#settingsModal,#settings-modal');
   const panel=modal?.firstElementChild?.matches('div')?modal.firstElementChild:modal;
   if(!panel)return null;
   return {
    converted:panel.dataset.toolyaAccordion==='1',

    account:panel.querySelectorAll('details[data-settings-section="account"]').length,
    backup:panel.querySelectorAll('details[data-settings-section="backup"]').length,
    appearance:panel.querySelectorAll('details.toolya-appearance').length,
    allClosed:[...panel.querySelectorAll('details[data-settings-section],details.toolya-appearance')].every(d=>!d.open)
   };
  });
  // Legacy CloudOnly tools redirect guests to /index.html: do not mistake the
  // homepage's own settings for the tool's accordions. Signed-in routes are
  // exercised separately in the isolated home-auth browser test.
  if(settingsSnapshot && new URL(page.url()).pathname.startsWith('/tools/'+route+'/')){
   assert(settingsSnapshot.converted,route+' settings panel uses shared accordion: '+JSON.stringify(settingsSnapshot));
   assert.equal(settingsSnapshot.account,1,route+' has exactly one account accordion');
   assert.equal(settingsSnapshot.appearance,1,route+' has exactly one appearance accordion');
   assert(settingsSnapshot.allClosed,route+' settings accordions initially collapsed');
  }
  // On PC, the settings control must be in its own text-column slot, not beneath the mascot.
  await page.setViewportSize({width:1280,height:812});
  const gearLayout=await page.evaluate(()=>{
   const header=document.querySelector('.ty-tool-hero');
   const button=header?.querySelector('.ty-tool-hero-actions [aria-label="Einstellungen öffnen"]');
   const mascot=header?.querySelector('.ty-tool-hero-mascot');
   if(!button||!mascot)return null;
   const a=button.getBoundingClientRect(),b=mascot.getBoundingClientRect();
   return {a:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},b:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},width:innerWidth};
  });
  if(gearLayout){
   const a=gearLayout.a,b=gearLayout.b;
   const overlaps=a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
   assert(!overlaps,route+' settings button must not overlap desktop mascot: '+JSON.stringify(gearLayout));
   assert(a.left>=0&&a.right<=gearLayout.width+1,route+' settings button fits desktop viewport');
  }
  await page.setViewportSize({width:320,height:812});

  // CloudOnly pages are intentionally blocked without a verified account.
  // Assert the real gate instead of bypassing it to click protected controls.
  // Cloud initialization is asynchronous: wait briefly for a late gate before interacting.
  await page.locator('#toolya-cloud-gate').waitFor({state:'visible',timeout:2500}).catch(()=>{});
  if(await page.locator('#toolya-cloud-gate').isVisible()){
   assert(['alert','status'].includes(await page.locator('#toolya-cloud-gate').getAttribute('role')),route+' cloud gate announces status');
   assert(await page.locator('#toolya-cloud-gate').isVisible(),route+' gate remains visible');
   assert.equal(await page.evaluate(()=>{const gate=document.getElementById('toolya-cloud-gate');const r=gate.getBoundingClientRect();return document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),Math.min(innerHeight-1,Math.max(0,r.top+r.height/2)))?.closest('#toolya-cloud-gate')===gate}),true,route+' gate intercepts unauthenticated input');
   continue;
  }
  if(await page.locator('#settingsModal[aria-modal="true"]').isVisible().catch(()=>false))await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Einstellungen öffnen',exact:true}).click();await page.locator('details.toolya-appearance').evaluate(e=>{e.open=true});await page.getByLabel('Farbschema',{exact:true}).waitFor({state:'visible'});assert.equal(await page.locator('.toolya-preferences').count(),0,route+' no mascot preferences');await page.keyboard.press('Escape');await page.screenshot({path:'test-results/mascot-'+route+'-mobile.png',fullPage:true});assert.equal(await page.locator('.toolya-idle').isVisible(),false,route+' redundant strip hidden');if(await page.locator('.ty-tool-hero-inner>.ty-sprite-wrap').count())await page.locator('.ty-tool-hero-inner>.ty-sprite-wrap').screenshot({path:'test-results/mascot-'+route+'-detail.png'});
 }
 // Exercise the real shared measurement module in a network-isolated, minimal form.
 const measurementPage=await context.newPage();
 await measurementPage.route(origin+'/measurement-fixture.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body><div id="settings"></div><label for="orig-d">Diameter (cm)</label><input id="orig-d" type="number" value="26"><label for="base-temp">Temperature (C)</label><input id="base-temp" type="number" value="180"><span id="result" data-toolya-measure-base="°C" data-toolya-measure-value="180">180 °C</span><select id="unit-system"><option value="metric">Metric</option><option value="imperial">US</option><option value="uk">UK</option></select></body></html>'}));
 await measurementPage.goto(origin+'/measurement-fixture.html');
 await measurementPage.evaluate(async()=>{
  window.__toolyaUILocale='en';localStorage.removeItem('toolya-measurement-system-v1');
  const m=await import('/shared/toolya/measurement-units.mjs');
  m.mountMeasurementSettings({document,window,surface:document.getElementById('settings'),locale:'en'});
  m.mountMeasurementEntry({document,window,tool:'baking'});
 });
 const setting=measurementPage.locator('#toolya-measurement-system');
 await measurementPage.locator('.toolya-measurement-settings summary').click();
 assert.equal(await setting.inputValue(),'metric');
 assert.equal(await measurementPage.locator('#toolya-alt-orig-d').isVisible(),false);
 await setting.selectOption('us');
 assert.equal(await measurementPage.locator('#orig-d').inputValue(),'26','preference changes must not rewrite source value');
 assert.equal(await measurementPage.locator('#unit-system').inputValue(),'imperial');
 await measurementPage.locator('#toolya-alt-orig-d').fill('10');
 await measurementPage.locator('.toolya-alt-measurement').filter({has:measurementPage.locator('#toolya-alt-orig-d')}).getByRole('button',{name:'Apply'}).click();
 assert.equal(await measurementPage.locator('#orig-d').inputValue(),'25.4');
 await measurementPage.locator('#toolya-alt-base-temp').fill('356');
 await measurementPage.locator('.toolya-alt-measurement').filter({has:measurementPage.locator('#toolya-alt-base-temp')}).getByRole('button',{name:'Apply'}).click();
 assert.equal(await measurementPage.locator('#base-temp').inputValue(),'180');
 assert.match(await measurementPage.locator('.toolya-alt-output').textContent(),/356 °F/);
 await setting.selectOption('uk');assert.equal(await measurementPage.locator('#orig-d').inputValue(),'25.4');
 assert.equal(await measurementPage.locator('#unit-system').inputValue(),'uk');
 await setting.selectOption('metric');assert.equal(await measurementPage.locator('#toolya-alt-orig-d').isVisible(),false);
 assert.equal(await measurementPage.locator('#orig-d').inputValue(),'25.4');
 await measurementPage.evaluate(()=>localStorage.removeItem('toolya-measurement-system-v1'));
 await measurementPage.close();
 console.log('PASS: shared measurement settings, alternate entry, temperature, non-mutating preference round trip');
 await page.goto(origin+'/dashboard/');await page.locator('#welcome-heading').waitFor();await page.waitForFunction(()=>window.toolyaGuestAccess?.isGuest());
 assert.equal(await page.locator('.buddy-panel').count(),0,'dashboard has no duplicate companion card');
 assert.equal(await page.locator('.b3-hub-header .b3-hub-nav #settingsBtn').count(),1,'dashboard shares homepage header settings layout');
 assert.equal(await page.locator('#settingsModal #loginSubmit').count(),1,'dashboard has account sign-in inside settings');
 await page.locator('#settingsBtn').click();
 assert.equal(await page.locator('#settingsModal').isVisible(),true,'dashboard settings open');
 assert.equal(await page.locator('#loginEmail').isVisible(),true,'dashboard login email visible');
 for(let i=0;i<18;i++){
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement===document.body||document.activeElement.closest('#settingsModal')!==null),true,'dashboard dialog prevents background focus');
 }
 await page.keyboard.press('Escape');
 await page.locator('#settingsModal').waitFor({state:'hidden'});
 await page.waitForFunction(()=>document.activeElement.id==='settingsBtn');
 // Switch from the real signed-out settings check to isolated verified interactions.
 dashboardVerifiedFixture=true;
 await page.reload();await page.waitForFunction(()=>window.toolyaGuestAccess?.isVerified()&&document.documentElement.dataset.dashboardSync==='cloud');
 // Real keyboard navigation must survive dashboard list rerenders.
 await page.locator('#calendar-legacy > summary').click();
  await page.locator('#calendar-create > summary').click();
 await page.locator('#task-text').fill('Tastaturfokus Aufgabe');
 await page.locator('#task-form button[type="submit"]').click();
 const taskCheckbox=page.getByRole('checkbox',{name:'Aufgabe Tastaturfokus Aufgabe erledigt'});
 await taskCheckbox.focus();await page.keyboard.press('Space');
 assert.equal(await taskCheckbox.isChecked(),true,'Space marks task complete');
 assert.equal(await taskCheckbox.evaluate(el=>el===document.activeElement),true,'task checkbox retains focus after completion');
 await page.keyboard.press('Space');
 assert.equal(await taskCheckbox.isChecked(),false,'second Space reopens same task');
 assert.equal(await taskCheckbox.evaluate(el=>el===document.activeElement),true,'task checkbox retains focus after reopening');
 await page.getByRole('button',{name:'Aufgabe entfernen: Tastaturfokus Aufgabe'}).click();
 assert.equal(await page.locator('#task-text').evaluate(el=>el===document.activeElement),true,'task input receives focus after last task removed');
 await page.locator('#reminder-text').fill('Tastaturfokus Erinnerung');
 await page.locator('#reminder-date').fill(new Date(Date.now()+86400000).toISOString().slice(0,16));
 await page.locator('#reminder-form button[type="submit"]').click();
 const reminderCheckbox=page.getByRole('checkbox',{name:'Erinnerung Tastaturfokus Erinnerung erledigt'});
 await reminderCheckbox.focus();await page.keyboard.press('Space');
 assert.equal(await reminderCheckbox.isChecked(),true,'Space marks reminder complete');
 assert.equal(await reminderCheckbox.evaluate(el=>el===document.activeElement),true,'reminder checkbox retains focus after completion');
 await page.keyboard.press('Space');
 assert.equal(await reminderCheckbox.isChecked(),false,'second Space reopens reminder');
 assert.equal(await reminderCheckbox.evaluate(el=>el===document.activeElement),true,'reminder checkbox retains focus after reopening');
 await page.getByRole('button',{name:'Erinnerung entfernen: Tastaturfokus Erinnerung'}).click();
 assert.equal(await page.locator('#reminder-text').evaluate(el=>el===document.activeElement),true,'reminder input receives focus after last reminder removed');
 await page.locator('.toolya-signature-footer .ty-footer-wordmark').waitFor();
 assert.equal(await page.locator('footer').count(),1,'dashboard has only the shared footer');
 assert.equal((await page.locator('.ty-footer-wordmark').textContent()).trim(),(await page.locator('.b3-hub-logo').textContent()).trim(),'dashboard header/footer use identical wordmark');
 assert.equal(await page.locator('.ty-footer-brand img').count(),0,'dashboard footer wordmark has no mascot image');
 await verifyClipboard('dashboard');await verifyRealFormClipboard('dashboard','#task-text','#reminder-text','Aufgabe kopieren');
 // Storage-limit regression: the 151st entry must be rejected with a visible message,
 // and the typed input must remain available. All data stays in this CI browser.
 await page.evaluate(()=>{
  sessionStorage.setItem('mascot-dashboard-cloud-fixture',JSON.stringify({
   dashboard_tasks:Array.from({length:150},(_,i)=>({id:'task-'+i,user_id:'mascot-fixture-user',title:'Aufgabe '+i,completed:false,revision:1,deleted_at:null})),
   dashboard_reminders:Array.from({length:150},(_,i)=>({id:'reminder-'+i,user_id:'mascot-fixture-user',title:'Erinnerung '+i,due_at:'2099-01-01T12:00:00.000Z',completed:false,revision:1,deleted_at:null}))
  }));
 });
 await page.reload();await page.locator('#task-count').waitFor({state:'attached'});await page.waitForFunction(()=>window.toolyaGuestAccess?.isVerified()&&document.documentElement.dataset.dashboardSync==='cloud');
 await page.locator('#calendar-legacy > summary').click();
  await page.locator('#calendar-create > summary').click();
 await page.locator('#task-text').fill('Wichtige neue Aufgabe');
 await page.locator('#task-form button[type=submit]').click();
 assert.match(await page.locator('#notice').textContent(),/Maximal 150 Aufgaben/,'task limit is explained');
 assert.equal(await page.locator('#task-text').inputValue(),'Wichtige neue Aufgabe','task text remains after rejection');
 assert.equal(await page.locator('#task-count').textContent(),'150');
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mascot-dashboard-cloud-fixture')).dashboard_tasks.length),150);
 await page.locator('#reminder-text').fill('Wichtige neue Erinnerung');
 await page.locator('#reminder-date').fill('2099-01-02T12:00');
 await page.locator('#reminder-form button[type=submit]').click();
 assert.match(await page.locator('#notice').textContent(),/Maximal 150 Erinnerungen/,'reminder limit is explained');
 assert.equal(await page.locator('#reminder-text').inputValue(),'Wichtige neue Erinnerung','reminder text remains after rejection');
 assert.equal(await page.locator('#reminder-count').textContent(),'150');
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('mascot-dashboard-cloud-fixture')).dashboard_reminders.length),150);
 await page.evaluate(()=>{sessionStorage.removeItem('mascot-dashboard-cloud-fixture')});
 await page.reload();await page.locator('#welcome-heading').waitFor();
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'test-results/dashboard-ux-mobile.png',fullPage:true});
 assert.equal(await page.locator('.ty-footer-brand img').count(),0,'dashboard footer wordmark has no mascot on mobile');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'dashboard mobile horizontal overflow');
 await page.setViewportSize({width:320,height:812});

 for(const route of ['/privacy.html','/legal.html','/tools/wishes/dashboard.html','/tools/estate/heirs.html','/tools/estate/handover.html']){await page.goto(origin+route);await page.waitForFunction(()=>window.toolyaBuddy);await verifyClipboard(route);assert.equal(await page.locator('.toolya-settings').count(),0,route);await page.getByRole('button',{name:'Einstellungen öffnen',exact:true}).click();assert.equal(await page.locator('.toolya-appearance,.toolya-preferences').count(),0,route);assert.equal(await page.locator('.ty-pwa-settings').count(),1,route);await page.keyboard.press('Escape');}
 assert(checkedMoreMenus>0,'shared Weitere Tools menu exercised on real tool routes');
 // Retired galleries are deliberately absent; test the replacement settings on the English home.
 await page.goto(origin+'/en/');await page.waitForFunction(()=>window.toolyaBuddy);
 await verifyAuditHomeDropdowns(page);
 await page.locator('#settingsBtn').click();
 const enAppearance=page.locator('#settingsModal details.toolya-appearance');
 assert.equal(await enAppearance.count(),1,'English home has one appearance settings section');
 assert.equal((await enAppearance.locator('summary').textContent()).trim(),'Appearance');
 await enAppearance.evaluate(e=>{e.open=true});
 await enAppearance.getByLabel('Colour scheme',{exact:true}).waitFor({state:'visible'});
 assert.equal(await enAppearance.locator('.toolya-preferences').count(),0);
 await page.locator('#cancelSettingsBtn').click();
 await page.goto(origin+'/tools/wishes/');assert(['/', '/index.html', '/tools/wishes/', '/tools/wishes/index.html', '/tools/wishes/public.html'].includes(new URL(page.url()).pathname),'wishlist entry stays within approved routes');await page.goto(origin+'/tools/wishes/public.html');await page.locator('#search').waitFor();await page.locator('#settingsBtn').click();await page.locator('#loginEmail').waitFor({state:'visible'});await verifyRealFormClipboard('public wishlist account','#loginEmail','#loginPassword','example@example.invalid');await page.locator('#cancelSettingsBtn').click();
 assert.equal(await page.locator('#homeNewWish,#homeNewList,.wishes-navigation').count(),0,'legacy private wishlist controls not shown');
 assert.equal(await page.locator('#search,#loginEmail,#loginPassword').count(),3,'public wishlist controls present');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'public wishlist mobile overflow');
 await page.screenshot({path:'test-results/wishes-amazon-public-mobile.png',fullPage:true});
 await page.goto(origin+'/tools/wishes/');await page.waitForFunction(()=>window.toolyaBuddy);
 for(const emotion of ['happy','proud','curious','thoughtful','surprised','concerned','sad','shy','cheeky','sleepy','laughing','grateful','motivated','puzzled','celebrating','affectionate']){
  await page.evaluate(async emotion=>{const p=await import('/shared/toolya/platform.mjs');p.buddy.dismiss();p.previewEmotion(emotion)},emotion);await page.waitForFunction(()=>{const f=document.querySelector('.tb-message-box .ty-frame');return f&&!f.hidden});
 }
 const footer=page.locator('.toolya-signature-footer');
 const ticket=footer.locator('.ty-kofi-banner');
 await ticket.waitFor();
 assert.equal(await page.locator('.ty-kofi-banner').count(),1);
 assert.equal(await ticket.locator('.ty-kofi-action').getAttribute('href'),'https://ko-fi.com/toolya');
 assert.equal(await ticket.locator('.ty-kofi-button-mascot').count(),1);
 assert.equal(await footer.locator('.ty-footer-social a').count(),7);
 assert.deepEqual(errors,[],'runtime errors');assert.equal(blockedWrites,0,'no production writes attempted: '+blockedWriteUrls.join(', '));console.log('PASS: 12 tool routes, 320px reflow, both-character preferences, 16 emotions, atlas loading, touch/keyboard tickle, cooldown, critical and modal locks, reduced motion, Ko-fi and no runtime errors');
 }finally{for(const c of browser.contexts())for(const p of c.pages())if(!p.isClosed())await p.screenshot({path:'test-results/last-browser-state.png',fullPage:true}).catch(()=>{});await browser.close();server.close()}})().catch(e=>{console.error(e);process.exit(1)});
