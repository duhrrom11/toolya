// Regression coverage for footer replacement, consent withdrawal access and shared branding.
// Application/analytics traffic is blocked; only the existing display CSS CDN is allowed.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
 const server=http.createServer((req,res)=>{let target=new URL(req.url,'http://fixture').pathname;if(target.endsWith('/'))target+='index.html';const file=path.resolve(root,'.'+target);if(!file.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file))}catch{res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({reducedMotion:'reduce'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin||(u.hostname==='cdn.tailwindcss.com'&&route.request().method()==='GET')?route.continue():route.abort()});
  const page=await context.newPage();const homeErrors=[];page.on('pageerror',e=>{if(['/index.html','/en/'].includes(new URL(page.url()).pathname))homeErrors.push(e.message)});fs.mkdirSync('test-results',{recursive:true});
  for(const route of ['/index.html','/en/','/privacy.html','/legal.html','/tools/wishes/public.html','/tools/estate/index.html','/tools/estate/heirs.html']){
   for(const width of [320,768,1440]){
    await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:route.includes('/estate/')?'dark':'light'});await page.goto(origin+route);
    const english=route==='/en/';
    const reject=english?'Reject':'Ablehnen';
    await page.locator('.toolya-signature-footer .ty-footer-links #toolya-consent-settings').waitFor();
    assert.equal(await page.locator('footer').count(),1,route+' single footer');
    assert.equal(await page.locator('#toolya-consent-settings').count(),1,'single consent link');
    if(await page.locator('#toolya-consent-panel').isVisible())await page.getByRole('button',{name:reject,exact:true}).click();
    await page.locator('#toolya-consent-settings').click();assert(await page.locator('#toolya-consent-panel').isVisible(),'settings can be reopened after footer replacement');
    await page.getByRole('button',{name:reject,exact:true}).click();
    const brand=await page.locator('.ty-footer-wordmark').evaluate(el=>({font:getComputedStyle(el).fontFamily,weight:getComputedStyle(el).fontWeight,text:el.textContent}));
    assert(brand.font.startsWith('Inter'),'shared existing brand font');assert.equal(brand.weight,'900');assert.equal(brand.text,'Toolya');
    const ticket=page.locator('.toolya-signature-footer .ty-kofi-banner');
    const cta=ticket.getByRole('link',{name:english?'Support on Ko-fi':'Auf Ko-fi unterstützen'});
    assert.equal(await cta.getAttribute('href'),'https://ko-fi.com/toolya');
    assert.equal(await ticket.locator('h2').textContent(),english?'A coffee for Toolya?':'Ein Kaffee für Toolya?');
    const social=page.getByRole('navigation',{name:english?'Follow Toolya':'Toolya folgen'});
    const channels=await social.getByRole('link').evaluateAll(links=>links.map(link=>link.getAttribute('aria-label')));
    assert.deepEqual(channels,['YouTube','Instagram','Facebook','Pinterest','TikTok','Bluesky','Threads']);
    assert.equal(await social.getByRole('link',{name:'Instagram'}).getAttribute('href'),english?'https://www.instagram.com/toolyaapp.en/':'https://www.instagram.com/toolyaapp/');
    assert.equal(await social.getByRole('link',{name:'Bluesky'}).getAttribute('href'),'https://bsky.app/profile/toolyaapp.bsky.social');
    const stampBounds=await ticket.locator('.ty-kofi-stamp').boundingBox();
    assert(stampBounds.height<=72,'Ko-fi icon does not add excess vertical space');
    const ticketBounds=await ticket.boundingBox();
    assert(ticketBounds.x>=0&&ticketBounds.x+ticketBounds.width<=width+1,'ticket fits viewport');
    const ctaBounds=await cta.boundingBox();
    assert(ctaBounds.height>=44&&ctaBounds.x>=0&&ctaBounds.x+ctaBounds.width<=width+1,'Ko-fi touch target fits viewport');
    await page.keyboard.press('Tab');
    await cta.focus();
    assert(await cta.evaluate(link=>getComputedStyle(link).outlineStyle!=='none'),'Ko-fi has visible keyboard focus');
    if(route==='/index.html'||english){
     assert.equal(await page.locator('.b3-hub-logo').evaluate(el=>getComputedStyle(el).fontFamily),brand.font,'home and footer font match');
     const dashboardCard=page.locator('.b3-dashboard-card');
     assert(await page.locator('body.ty-cyber-home').count(),'fixed Cyber Glass homepage');
     const startLinks=page.locator('.ty-cobalt-primary,.ty-cyber-start');
     assert.equal(await startLinks.count(),4,'four real start actions');
     assert.deepEqual(await startLinks.evaluateAll(links=>links.map(a=>a.getAttribute('href'))),Array(4).fill('#toolDiscovery'));
     assert.equal(await page.locator('.ty-cyber-dashboard[aria-hidden="true"]').count(),1,'illustration is not an interactive dashboard');
     assert.equal(await page.locator('.ty-cyber-value-card').count(),4);
     for(const link of await startLinks.all()){const r=await link.boundingBox();assert(r&&r.height>=44&&r.x>=0&&r.x+r.width<=width+1,'start action accessible at '+width);}
     await page.locator('.ty-cobalt-primary').click();
     assert.equal(new URL(page.url()).hash,'#toolDiscovery','start opens tool selection, not sign-in');
     assert(await page.locator('#settingsModal').isHidden(),'start does not open account modal');
     await page.evaluate(()=>{history.replaceState(null,'',location.pathname);window.scrollTo(0,0)});
     assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'dark','fixed dark page from CSS');
     assert.equal(await page.locator('#toolsGrid .ty-tool-card:visible').count(),12);
     await page.screenshot({path:'test-results/cyber-home-'+(english?'en':'de')+'-'+width+'.png',fullPage:true,animations:'disabled'});
     assert.equal(await dashboardCard.getAttribute('href'),english?'/dashboard/?lang=en':'dashboard/','dashboard card opens personal dashboard');
     assert.equal(await page.locator('.b3-hero-preview .b3-preview-list').count(),0,'favorite preview removed');
     assert.equal(await page.locator('.b3-hub-topbar .b3-hub-logo img').count(),0,'brand has no mascot');
     if(width<=790){
      assert(await dashboardCard.isVisible(),'Dashboard card must be visible at '+width);
      const rect=await dashboardCard.boundingBox();
      assert(rect&&rect.height>=74&&rect.x>=0&&rect.x+rect.width<=width+1,'Dashboard card fits mobile width '+width);
      const topbar=await page.locator('.b3-hub-topbar').evaluate(el=>({
       row:[...el.querySelectorAll('.b3-hub-logo,#userInfo,#settingsBtn')].map(node=>({top:node.getBoundingClientRect().top,bottom:node.getBoundingClientRect().bottom})),
       width:el.getBoundingClientRect().width
      }));
      assert(topbar.width<=width+1,'header fits viewport '+width);
      for(const control of await page.locator('.b3-hub-logo,#userInfo,#settingsBtn,.ty-adventure-nav summary').all()){const r=await control.boundingBox();assert(r&&r.x>=0&&r.x+r.width<=width+1,'all navigation controls fit mobile '+width);}
     }
     assert.equal(await page.locator('.ty-inside-header').count(),0,'no duplicate Inside button in top bar');
     const faq=page.locator('.ty-home-faq');
     assert.equal(await faq.locator('.ty-faq-group').count(),4);
     assert.equal(await faq.locator('details').count(),20);
     assert.equal(await faq.locator('details[open]').count(),1);
     const faqSummary=faq.locator('#faq-why-account summary');
     const fb=await faqSummary.boundingBox();assert(fb&&fb.x>=0&&fb.x+fb.width<=width+1&&fb.height>=44,'FAQ touch target fits viewport');
     await faqSummary.focus();await page.keyboard.press('Enter');
     assert(await faq.locator('#faq-why-account p').isVisible(),'FAQ opens by keyboard');
     await faqSummary.focus();await page.keyboard.press('Enter');
     assert(await faq.locator('#faq-why-account p').isHidden(),'FAQ collapses by keyboard');
     assert.equal(await page.locator('.ty-inside-teaser').count(),0,'no duplicate Inside below tools');
     assert.equal(new URL(await page.locator('.ty-footer-inside').getAttribute('href')).pathname,english?'/en/unplugged/':'/hautnah/');
     const guides=page.locator('#toolsGrid .ty-card-guide');
     assert.equal(await guides.count(),12,'one public guide per original tool card');
     assert.equal(await page.locator('#dashboard-anleitung').count(),0,'no separate dashboard guide section');
     const dashGuide=page.locator('.b3-dashboard-teaser .ty-dashboard-guide');
     assert.equal(await dashGuide.getAttribute('href'),english?'/en/toolya-dashboard/':'/toolya-dashboard/');
     assert.equal(await dashboardCard.locator('.ty-dashboard-guide').count(),0,'independent guide link, no nested anchors');
     const dg=await dashGuide.boundingBox();assert(dg&&dg.x>=0&&dg.x+dg.width<=width+1&&dg.height>=44,'dashboard guide fits viewport');
     const expected=english?['/en/publish-amazon-wishlist/','/en/household-budget/','/en/moving-boxes/','/en/plant-care/','/en/roommate-organizer/','/en/digital-estate/','/en/vehicle-costs/','/en/pet-health/','/en/parking-spot/','/en/lent-items/','/en/meter-readings/','/en/cake-pan-calculator/']:['/amazon-wunschliste-veroeffentlichen/','/haushaltsbuch/','/umzugskisten/','/pflanzenpflege/','/wg-organisator/','/digitaler-nachlass/','/autokosten/','/tiergesundheit/','/parkplatz-merker/','/verliehene-dinge/','/zaehlerstaende/','/backform-rechner/'];
     assert.deepEqual(await guides.evaluateAll(links=>links.map(a=>a.getAttribute('href'))),expected,'direct locale-aware guide targets');
     const boxes=await guides.evaluateAll(links=>links.map(link=>{const r=link.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height,card:!!link.closest('.ty-tool-card'),nested:!!link.closest('.ty-tool-link')};}));
     assert(boxes.every(box=>box.left>=0&&box.right<=width+1&&box.height>=44&&box.card&&!box.nested),'guides fit original cards and are independent accessible links');
     await guides.first().focus();
     assert.equal(await guides.first().evaluate(link=>document.activeElement===link&&getComputedStyle(link).outlineStyle!=='none'),true,'guide links show keyboard focus');
     assert.equal(await page.locator('.ty-adventure-steps li').count(),3);
     const stepActions=page.locator('.ty-adventure-steps .ty-step-action');
     assert.equal(await stepActions.count(),3);
     assert.deepEqual(await stepActions.evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['#toolDiscovery','#anleitungen',english?'/dashboard/?lang=en':'/dashboard/']);
     const stepRects=await stepActions.evaluateAll(links=>links.map(a=>{const r=a.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height,text:a.textContent.trim()};}));
     assert(stepRects.every(r=>r.left>=0&&r.right<=width+1&&r.height>=44&&r.text.length>2),'all step actions fit and are accessible');
     assert.equal(await page.locator('.ty-adventure-steps h3').count(),3);
     await stepActions.first().focus();
     assert(await stepActions.first().evaluate(a=>document.activeElement===a&&getComputedStyle(a).outlineStyle!=='none'),'step actions show keyboard focus');
     assert.equal(await page.locator('.ty-how-note a').getAttribute('href'),'#faq-title');
     const answers=page.locator('.ty-home-answers');
     const questions=answers.locator('.ty-question-cloud li a');
     assert.equal(await questions.count(),24);
     assert.equal(await page.locator('header .ty-home-answers').count(),0,'compact header without question list');
     assert(await answers.evaluate(e=>document.getElementById('toolsGrid').compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING),'questions follow the original tool grid');
     const more=answers.locator('.ty-question-more');
     assert.equal(await more.evaluate(e=>e.open),false,'extra questions collapsed initially');
     assert.equal(await answers.locator('.ty-question-cloud a:visible').count(),6);
     assert.equal(await more.locator('.ty-question-cloud a').count(),18);
     const summary=more.locator('summary');
     const sb=await summary.boundingBox();assert(sb&&sb.height>=44&&sb.x>=0&&sb.x+sb.width<=width+1,'disclosure fits viewport');
     await summary.focus();await page.keyboard.press('Enter');
     assert.equal(await more.evaluate(e=>e.open),true);
     assert.equal(await answers.locator('.ty-question-cloud a:visible').count(),24);
     const questionData=await questions.evaluateAll(links=>links.map(a=>{const r=a.getBoundingClientRect();return {text:a.textContent.trim(),href:a.getAttribute('href').split('#')[0],tool:a.parentElement.dataset.questionTool,left:r.left,right:r.right,height:r.height};}));
     assert.equal(new Set(questionData.map(q=>q.text)).size,24,'unique natural questions');
     assert.deepEqual([...new Set(questionData.map(q=>q.href))].sort(),[...expected].sort(),'only the twelve verified public guide routes');
     assert(expected.every(href=>questionData.filter(q=>q.href===href).length===2),'two questions per tool');
     assert(questionData.every(q=>q.left>=0&&q.right<=width+1&&q.height>=44&&q.text.endsWith('?')),'cloud questions fit and have accessible touch targets');
     assert(questionData.every((q,i)=>!i||q.tool!==questionData[i-1].tool),'mixed question order');
     await questions.first().focus();
     assert(await questions.first().evaluate(a=>document.activeElement===a&&getComputedStyle(a).outlineStyle!=='none'),'visible keyboard focus');
     await summary.focus();await page.keyboard.press('Enter');
     assert.equal(await answers.locator('.ty-question-cloud a:visible').count(),6,'questions collapse again by keyboard');
     assert.equal(await page.locator('.ty-adventure-recommend').count(),0);
     const feature=page.locator('.ty-adventure-panels .ty-inside-feature');
     assert.equal(await feature.locator('h2').textContent(),'Toolya Inside');
     const featureLink=feature.locator('.ty-inside-feature-link');
     assert.equal(await featureLink.getAttribute('href'),english?'/en/unplugged/':'/hautnah/');
     const featureBounds=await featureLink.boundingBox();assert(featureBounds&&featureBounds.x>=0&&featureBounds.x+featureBounds.width<=width+1&&featureBounds.height>=44,'prominent Inside CTA fits viewport');
     const manifestPath=path.join(root,'assets/toolya/optimized/home-responsive.json');
     if(fs.existsSync(manifestPath)){
      const rows=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
      const hash=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
      for(const [name,img,source] of [['inside',feature.locator('img'), 'assets/toolya/inside/romi-toolya-toolina.webp']]){
       const variants=rows.filter(r=>r.name===name);
       assert.ok(variants.length>=2);
       const src=await img.getAttribute('src');
       assert.ok(variants.some(r=>'/'+r.path===src),name+' approved fallback');
       assert.equal(await img.getAttribute('srcset'),variants.map(r=>'/'+r.path+' '+r.width+'w').join(', '));
       for(const r of variants){
        assert.equal(r.source,source);assert.equal(hash(fs.readFileSync(path.join(root,r.source))),r.sourceSHA256);
        assert.equal(hash(fs.readFileSync(path.join(root,r.path))),r.sha256);
        assert.ok(r.alphaExact&&r.psnr>=35);
       }
       if(name==='inside')assert.equal(await img.getAttribute('loading'),'lazy');
       else assert.equal(await img.getAttribute('fetchpriority'),'high');
      }
     }else{
      assert.equal(await feature.locator('img').getAttribute('src'),'/assets/toolya/inside/romi-toolya-toolina.webp');
      assert.ok(fs.existsSync(path.join(root,'assets/toolya/home/hero-adventure-20261130.webp')),'historical artwork retained');
     }
     const cyberRows=JSON.parse(fs.readFileSync(path.join(root,'assets/toolya/optimized/home-cyber-responsive.json'),'utf8'));
     const hero=page.locator('.ty-hero-art'),hash=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
     assert.deepEqual(cyberRows.map(r=>r.width),[480,960]);
     assert.equal(await hero.getAttribute('src'),'/'+cyberRows[1].path);
     assert.equal(await hero.getAttribute('srcset'),cyberRows.map(r=>'/'+r.path+' '+r.width+'w').join(', '));
     for(const row of cyberRows){const bytes=fs.readFileSync(path.join(root,row.path));assert.equal(bytes.length,row.bytes);assert.equal(hash(bytes),row.sha256);assert.ok(bytes.equals(fs.readFileSync(path.join(root,row.source))),'approved mascot bytes unchanged');}
     assert.equal(await hero.getAttribute('fetchpriority'),'high');
     assert.deepEqual(await page.locator('.ty-adventure-nav summary').allTextContents(),english?['Tools','Resources','About us']:['Tools','Ressourcen','Über uns']);
     assert.equal(await page.locator('.ty-adventure-nav a[href^="/tools/wishes/"]').count(),0,'wishlist remains in the normal tool grid only');
     assert.equal(await page.locator('#toolsGrid .tool-card[data-id="wishlist"]').count(),1);
     assert.equal(await page.locator('.ty-adventure-nav a[href="#toolDiscovery"]').count(),1);
     const menu=page.locator('.ty-adventure-nav details').first();
     await menu.locator('summary').focus();await page.keyboard.press('Enter');assert(await menu.evaluate(e=>e.open),'menu opens by keyboard');
     await page.keyboard.press('Escape');assert(!await menu.evaluate(e=>e.open),'menu closes by keyboard');
     assert.equal(await page.locator('#ty-connection').count(),0,'public header hides nonessential connectivity status');
     assert.equal((await page.locator('#userInfo').textContent()).trim(),english?'Sign in':'Anmelden','visible account label follows page language');
     assert.match(await page.locator('#userInfo').getAttribute('aria-label'),english?/Sign in/:/Anmelden/,'account label and accessible name use the same action');
    assert(await page.locator('#toolsGrid').evaluate(el=>el.compareDocumentPosition(document.querySelector('.ty-adventure-panels'))&Node.DOCUMENT_POSITION_FOLLOWING),'tool finder and cards precede the secondary explainer and magazine panels');

    }
    if(route==='/index.html'||english){
     await page.waitForFunction(()=>window.toolyaHomeReady===true&&!!window.toolyaBuddy);
     const opener=page.getByRole('button',{name:english?'Open settings':'Einstellungen öffnen',exact:true});
     await opener.focus();await opener.press('Enter');
     const modal=page.locator('#settingsModal'),appearance=modal.locator('details.toolya-appearance');
     assert(await modal.isVisible(),'integrated settings open by keyboard');
     assert.equal(await appearance.count(),1,'one appearance section');
     const summary=appearance.locator('summary');
     assert.equal((await summary.textContent()).trim(),english?'Appearance':'Darstellung');
     if(!await appearance.evaluate(e=>e.open)){await summary.focus();await summary.press('Enter');}
     assert.equal(await modal.locator('.toolya-preferences').count(),0);
     const theme=appearance.getByLabel(english?'Tool colour scheme':'Farbschema der Tools',{exact:true});
     const previous=await theme.inputValue();
     const mascotPreferences=await page.evaluate(()=>localStorage.getItem('helferlein-toolya-preferences-v1'));
     await theme.selectOption('dark');
     assert.equal(await page.locator('html').getAttribute('data-ty-ux-theme'),'dark');
     assert.equal(await page.evaluate(()=>localStorage.getItem('helferlein-toolya-preferences-v1')),mascotPreferences);
     await theme.selectOption('light');
     assert.equal(await page.locator('html').getAttribute('data-ty-ux-theme'),'dark','tool setting cannot change public design');
     assert.equal(await page.evaluate(()=>localStorage.getItem('toolya_ui_appearance_v2')),'light','tool preference remains independently saved');
     await theme.selectOption(previous);
     await page.keyboard.press('Escape');
     assert(await modal.isHidden(),'Escape closes integrated settings');
     assert.equal(await opener.evaluate(e=>document.activeElement===e),true,'settings return keyboard focus');
     assert.equal(await page.locator('.ty-footer-brand img').count(),0,'selected mascot does not change footer branding');
    }
    if(['/privacy.html','/legal.html'].includes(route)){
     assert.equal(await page.locator('.ty-info-header').count(),1,'shared information header');
     assert.equal(await page.locator('h1').count(),1,'single main title');
     assert.equal(await page.locator('.ty-info-header [aria-current=page]').count(),1,'current page marked');
     assert.equal(await page.locator('.ty-info-brand').evaluate(el=>getComputedStyle(el).fontFamily),brand.font,'header/footer brand match');
     for(const a of await page.locator('.ty-info-header nav a').all())assert((await a.boundingBox()).height>=44);
     const infoContrasts=await page.locator('.ty-info-header nav a').evaluateAll(links=>{
      const rgb=s=>s.match(/[\d.]+/g).map(Number),lum=v=>v.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
      const stops=getComputedStyle(document.querySelector('.ty-info-header')).backgroundImage.match(/rgba?\([^)]+\)/g).map(rgb);
      return links.map(a=>{const c=getComputedStyle(a),fg=lum(rgb(c.color)),overlay=rgb(c.backgroundColor),alpha=overlay[3]??1;
       return Math.min(...stops.map(stop=>{const bg=lum(stop.map((x,i)=>x*(1-alpha)+overlay[i]*alpha));return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}));});
     });assert(infoContrasts.every(r=>r>=4.5),'information navigation contrast '+JSON.stringify(infoContrasts));

     assert.equal(await page.locator('.toolya-idle').isVisible(),false,'no separate companion card on legal text pages');
     assert((await page.locator('.toolya-settings-trigger').boundingBox()).height>=44);
     assert.equal(await page.locator('.ty-info-controls>.toolya-settings-trigger').count(),1,'settings button uses the information navigation slot');
     await page.locator('.toolya-settings-trigger').click();assert(await page.locator('#toolya-display-settings').isVisible());
     await page.getByRole('button',{name:'Einstellungen schließen',exact:true}).click();
     await page.locator('#info-main h1').click();await page.screenshot({path:'test-results/info-'+route.slice(1,-5)+'-'+width+'.png'});
    }
    if(route.includes('/estate/')){
     assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme),'dark','estate uses Cyber Glass with dark OS preference');
     assert(await page.locator(route.endsWith('heirs.html')?'#access-panel':'#login-panel').isVisible(),'actual estate route rendered');
     if(route.endsWith('/estate/index.html')){
      assert.equal(await page.locator('h1').count(),1,'one vault title across both header and main');
      assert(await page.locator('.ty-tool-hero h1[data-toolya-hero-heading]').isVisible(),'original heading moved to header');
      for(const lang of ["en","de"]){
       await page.locator("[data-estate-locale="+lang+"]").click();
       assert.equal(await page.locator(".ty-tool-hero h1").innerText(),lang==="en"?"Digital estate: My vault":"Digitaler Nachlass: Mein Tresor");
       assert.equal(await page.locator(".ty-tool-hero-copy > p").innerText(),lang==="en"?"Organize what matters at your own pace.":"In Ruhe das Wichtige ordnen.");
      }
     }
     if(route.endsWith('heirs.html'))assert(await page.locator('.estate-key-reminder').isVisible(),'key reminder preserved in main content');
     else assert(await page.locator('#owner-app').isHidden(),'private owner UI remains gated');
     const contrast=await page.locator(route.endsWith('heirs.html')?'#open-form button':'#login-form button[type=submit]').evaluate(el=>{
      const c=getComputedStyle(el),rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number);
      const lum=values=>values.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
      const fg=lum(rgb(c.color)),colors=c.backgroundImage.match(/rgba?\([^)]+\)/g)||[c.backgroundColor];
      return Math.min(...colors.map(value=>{const bg=lum(rgb(value));return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}));
     });
     assert(contrast>=4.5,'estate primary-button text contrast '+contrast);
     await page.locator(route.endsWith('heirs.html')?'#first-key':'#email').focus();await page.keyboard.press('Tab');
     assert(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle!=='none'&&parseFloat(getComputedStyle(document.activeElement).outlineWidth)>=2),'keyboard focus remains visible');
     await page.locator(route.endsWith('heirs.html')?'#access-panel h2':'#login-title').first().click();
     await page.screenshot({path:'test-results/design-estate-'+(route.endsWith('heirs.html')?'trustee':'login')+'-'+width+'.png',fullPage:false});
    }
    const layout=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&getComputedStyle(e).position!=='fixed'}).slice(0,8).map(e=>({tag:e.tagName,id:e.id,class:e.className}))}));
    if(layout.scroll>width+1){await page.screenshot({path:'test-results/design-failure.png',fullPage:true});throw Error(route+' fits '+width+': '+JSON.stringify(layout));}
    const footer=page.locator('.toolya-signature-footer');await footer.scrollIntoViewIfNeeded();
    assert(await footer.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1}),'footer fits viewport');
    await page.screenshot({path:'test-results/design-'+route.slice(1,-5).replaceAll('/','-')+'-'+width+'.png',fullPage:false});
   }
  }
  await page.setViewportSize({width:320,height:900});
  await page.goto(origin+'/');
  const star = page.locator('.fav-btn[data-id="wishlist"]');
  const starBox = await star.boundingBox();
  assert(starBox.width >= 44 && starBox.height >= 44, 'favorite star has a phone-sized touch target');
  await star.press('Space');
  assert.equal(await star.getAttribute('aria-pressed'), 'true');
  const feedback = page.locator('#favoriteFeedback');
  assert.match(await feedback.textContent(), /Amazon-Wunschlisten finden gespeichert/);
  const feedbackBox = await feedback.boundingBox();
  assert(feedbackBox.y >= 0 && feedbackBox.y + feedbackBox.height <= 900, 'feedback stays in the viewport');
  await page.reload();
  assert.equal(await star.getAttribute('aria-pressed'), 'true', 'favorite survives reload');
  const dashboard = await context.newPage();
  await dashboard.setViewportSize({width:320,height:900});
  await dashboard.goto(origin+'/dashboard/');
  await dashboard.waitForFunction(()=>window.toolyaGuestAccess?.isGuest()&&document.documentElement.dataset.dashboardSync==='local');
  assert.equal(await dashboard.locator('#favorites a').count(),0,'guest dashboard does not expose stored favorites');
  assert.equal(await dashboard.locator('#fav-count').textContent(),'0');
  // Only this dashboard page receives an isolated verified SDK; all network blocks remain active.
  await dashboard.route('**/assets/vendor/supabase-2.119.2.js*',route=>route.fulfill({contentType:'text/javascript',body:`
   window.supabase={createClient(){
    const user={id:'design-fixture-user',email:'design@example.invalid',is_anonymous:false};
    return {auth:{getUser:async()=>({data:{user},error:null}),getSession:async()=>({data:{session:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
     from(table){
      if(!['dashboard_tasks','dashboard_reminders','user_data'].includes(table))throw Error('Unexpected fixture table '+table);
      const q={select(){return this},eq(){return this},is(){return this},order(){return this},limit(){return this},maybeSingle:async()=>({data:null,error:null}),then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject)}};return q;
     },rpc(){throw Error('Unexpected fixture RPC')}
    };
   }};
  `}));
  await dashboard.reload();
  await dashboard.waitForFunction(()=>window.toolyaGuestAccess?.isVerified()&&document.documentElement.dataset.dashboardSync==='cloud');
  await dashboard.locator('#favorites a').waitFor();
  assert.match(await dashboard.locator('#favorites').textContent(), /Amazon-Wunschlisten finden/);
  assert.equal(await dashboard.locator('#fav-count').textContent(), '1');
  for (const width of [320, 390, 700]) {
   await dashboard.setViewportSize({width,height:900});
   const header = await dashboard.locator('.b3-hub-topbar').evaluate(node =>
    [...node.querySelectorAll('.b3-hub-logo, nav > a:first-child, #userInfo, #settingsBtn')].map(control => {
     const {left,right,top,bottom} = control.getBoundingClientRect();
     return {left,right,center:(top+bottom)/2};
    })
   );
   assert(header.every(box => box.left >= 0 && box.right <= width && Math.abs(box.center - header[0].center) < 2),
    'dashboard navigation fits on one row at '+width+': '+JSON.stringify(header));
   if (width === 320) {
    const languageControl = dashboard.locator('.b3-hub-nav .ty-dashboard-locale');
    assert.equal(await languageControl.getAttribute('aria-label'),(await dashboard.locator('html').getAttribute('lang'))==='en'?'Choose interface language':'Sprache der Oberfläche wählen');
    const language = await languageControl.evaluate(node => {
     const r=node.getBoundingClientRect();
     const style=getComputedStyle(node);
     return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,visible:style.display!=='none'};
    });
    assert(language.visible && language.left>=0 && language.right<=width &&
      language.top > header[0].center,
      'language selector remains visible in its own mobile row: '+JSON.stringify(language));
   }
  }
  await dashboard.setViewportSize({width:320,height:900});
  assert(await dashboard.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await star.press('Enter');
  assert.equal(await star.getAttribute('aria-pressed'), 'false');
  assert.match(await feedback.textContent(), /entfernt/);
  await dashboard.waitForFunction(() => document.getElementById('fav-count').textContent === '0');
  assert.match(await dashboard.locator('#favorites').textContent(), /noch keine Favoriten/);
  await dashboard.getByRole('link', {name:'Anleitung zum Toolya-Dashboard'}).click();
  assert(await dashboard.getByRole('heading', {name:'Ein Tool als Favorit speichern'}).isVisible());
  assert(await dashboard.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await dashboard.close();

  // Public guide remains readable; only calculator interactions require a verified account.
  await page.goto(origin+'/backform-rechner/');
  await page.waitForFunction(()=>window.toolyaGuestAccess?.isGuest());
  assert(await page.locator('main h1').isVisible(),'guide remains readable without account');
  await page.locator('#pan-calculator button[type=submit]').click();
  assert(await page.locator('.toolya-soft-auth-dialog').isVisible(),'guest calculation opens sign-in');
  assert.equal(await page.locator('#pan-calculator output[aria-label="Umrechnungsergebnis"]').textContent(),'');
  await page.locator('.toolya-soft-auth-dialog [data-browse]').click();
  const calculatorSdk='**/assets/vendor/supabase-2.119.2.js*';
  await page.route(calculatorSdk,route=>route.fulfill({contentType:'text/javascript',body:`window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'isolated-guide-fixture',is_anonymous:false}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})};`}));
  await page.goto(origin+'/backform-rechner/');
  await page.waitForFunction(()=>window.toolyaGuestAccess?.isVerified());
  await page.unroute(calculatorSdk);
  await page.keyboard.press('Tab');
  assert(await page.locator('.guide-skip').evaluate(link => link === document.activeElement));
  await page.keyboard.press('Enter');
  assert(await page.locator('main').evaluate(main => main === document.activeElement));
  const calculator=page.locator('#pan-calculator');
  const original=calculator.getByRole('spinbutton',{name:'Form im Rezept Durchmesser (cm)',exact:true});
  const target=calculator.getByRole('combobox',{name:'Meine Backform Form',exact:true});
  const width=calculator.getByRole('spinbutton',{name:'Meine Backform Breite (cm)',exact:true});
  const amount=calculator.getByRole('spinbutton',{name:/Zutatenmenge/});
  const batch=calculator.getByRole('textbox',{name:'Ganzes Rezept umrechnen (optional)',exact:true});
  const submit=calculator.getByRole('button',{name:'Mengen umrechnen',exact:true});
  const result=calculator.getByRole('status',{name:'Umrechnungsergebnis'});
  assert.equal(await original.count(),1);
  assert.equal(await width.count(),0);
  await amount.focus();
  await page.keyboard.press('Tab');
  assert(await batch.evaluate(input=>input===document.activeElement));
  await page.keyboard.press('Tab');
  assert(await submit.evaluate(button=>button===document.activeElement));
  await page.keyboard.press('Enter');
  assert.match(await result.textContent(),/1,1598.*231,95/);
  await target.selectOption('rect');
  assert.equal(await result.textContent(),'');
  const length=calculator.getByRole('spinbutton',{name:'Meine Backform Länge (cm)',exact:true});
  await length.fill('25');
  await page.keyboard.press('Tab');
  assert(await width.evaluate(input=>input===document.activeElement));
  await width.fill('0');
  await page.keyboard.press('Enter');
  assert.equal(await result.textContent(),'');
  assert(await width.evaluate(input=>input.validity.rangeUnderflow && input===document.activeElement));
  const error=calculator.locator('#pan-calculator-error[role="alert"]');
  assert.match(await error.textContent(),/Meine Backform – Breite \(cm\) – .+/);
  await width.fill('20');
  await page.keyboard.press('Enter');
  assert.match(await result.textContent(),/0,9417.*188,35/);
  assert.equal(await error.textContent(),'');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'public calculator fits a narrow viewport');
  // Force the opposite initialization order: shared footer exists before consent.
  await page.route('**/assets/toolya-consent.js*',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.goto(origin+'/index.html');await page.locator('.toolya-signature-footer').waitFor();await page.unroute('**/assets/toolya-consent.js*');
  await page.addScriptTag({url:origin+'/assets/toolya-consent.js'});
  await page.locator('.ty-footer-links #toolya-consent-settings').waitFor();
  await page.locator('#toolya-consent-settings').click();assert(await page.locator('#toolya-consent-panel').isVisible(),'late consent initialization works');
  for(const character of ['purple','turquoise']){
   await page.evaluate(character=>{localStorage.setItem('helferlein-toolya-preferences-v1',JSON.stringify({character}));},character);
   await page.reload();await page.locator('.toolya-signature-footer .ty-footer-wordmark').waitFor();
   assert.equal(await page.locator('.ty-footer-brand img').count(),0,'footer wordmark has no mascot regardless of '+character);
   assert.equal(await page.evaluate(()=>toolyaBuddy.character),character,'selected companion still follows '+character);
  }
  // Magazine uses the very same shared footer, not a duplicate social section.
  for(const [route,home,lang] of [['/hautnah/','/','de'],['/en/unplugged/','/en/','en'],['/hautnah/ueber-romi/','/','de'],['/en/unplugged/about-romi/','/en/','en']]){
   for(const width of [320,1440]){
    await page.setViewportSize({width,height:900});await page.goto(origin+route);
    const footer=page.locator('footer.toolya-signature-footer');await footer.waitFor();
    assert.equal(await page.locator('footer').count(),1);
    assert.equal(await page.locator('main .inside-social,.toolya-buddy,.toolya-settings-trigger').count(),0);
    assert.equal(await page.locator('header .brand').getAttribute('href'),home);
    assert.equal(await footer.locator('.ty-footer-wordmark').evaluate(a=>new URL(a.href).pathname),home);
    assert.equal(await footer.locator('.ty-footer-social a').count(),7);
    assert.equal(await footer.locator('.ty-footer-social [data-channel="instagram"]').getAttribute('href'),lang==='en'?'https://www.instagram.com/toolyaapp.en/':'https://www.instagram.com/toolyaapp/');
    assert.equal(await footer.locator('a[data-toolya-footer-extra]').count(),2);
    await footer.locator('#toolya-consent-settings').waitFor();
    if(route==='/hautnah/'||route==='/en/unplugged/')assert.equal(await footer.getAttribute('id'),'toolya-folgen');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'magazine footer fits viewport '+route);
   }
  }
  assert.deepEqual(homeErrors,[],'both homepage settings have no runtime errors');
  console.log('Design foundation: 7 routes × 3 widths; bilingual integrated mascot settings, both consent initialization orders; both characters passed. Production application/analytics requests blocked.');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
