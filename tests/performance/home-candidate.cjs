// Offline comparison: only loopback requests, synthetic browser state.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]),candidate=path.resolve(process.argv[3]),report=path.resolve(process.argv[4]);
const responsive=process.argv.includes('--responsive');
// Approved one-time UX transitions may change absolute card positions while
// retaining the catalog, responsive images, interaction and viewport checks.
const redesign=process.argv.includes('--ux-redesign');
const baseHomeI18n=fs.readFileSync(path.join(base,'shared/toolya/i18n/public-home.mjs'),'utf8');
const candidateHomeI18n=fs.readFileSync(path.join(candidate,'shared/toolya/i18n/public-home.mjs'),'utf8');
const translationHelpMoved=baseHomeI18n.includes('mountBrowserTranslationHelp')&&!candidateHomeI18n.includes('mountBrowserTranslationHelp');
if(translationHelpMoved)assert.ok(fs.readFileSync(path.join(candidate,'shared/toolya/platform.mjs'),'utf8').includes('bindBrowserTranslationSettings'),'browser translation guidance must move into shared settings');
assert.ok(!redesign||responsive,'redesign requires responsive image checks');
const homeText=(root,file)=>fs.readFileSync(path.join(root,file),'utf8');
const discoveryAfterCards=root=>['index.html','en/index.html'].every(file=>{
 const s=homeText(root,file),cards=s.indexOf('id="toolsGrid"'),panels=s.indexOf('class="ty-adventure-panels"');
 return cards>=0&&panels>=0&&cards<panels;
});
const cobaltTransition=['index.html','en/index.html'].every(file=>!homeText(base,file).includes('class="ty-cobalt-primary"')&&homeText(candidate,file).includes('class="ty-cobalt-primary"'));
const discoveryTransition=!discoveryAfterCards(base)&&discoveryAfterCards(candidate);
const welcomeFile=root=>path.join(root,'shared/toolya/ux-shell.mjs');
const hasWelcome=root=>fs.existsSync(welcomeFile(root))&&fs.readFileSync(welcomeFile(root),'utf8').includes('const mountWelcome=');
const onboardingRemoved=hasWelcome(base)&&!hasWelcome(candidate);
const finderRemoved=['index.html','en/index.html'].every(file=>homeText(base,file).includes('id="toolSearch"')&&!homeText(candidate,file).includes('id="toolSearch"'));
const dashboardBeforePanels=root=>['index.html','en/index.html'].every(file=>{
 const html=homeText(root,file),grid=html.indexOf('id="toolsGrid"'),dashboard=html.indexOf('class="b3-hero-preview b3-dashboard-teaser"'),panels=html.indexOf('class="ty-adventure-panels"');
 return grid>=0&&dashboard>grid&&panels>dashboard;
});
const dashboardMoved=!dashboardBeforePanels(base)&&dashboardBeforePanels(candidate);
const cyberHome=root=>['index.html','en/index.html'].every(file=>homeText(root,file).includes('ty-cyber-home'));
const cyberTransition=!cyberHome(base)&&cyberHome(candidate);
if(redesign)assert.ok(cobaltTransition||discoveryTransition||translationHelpMoved||finderRemoved||onboardingRemoved||dashboardMoved||cyberTransition,'explicitly recognized one-time UX transition required');
// These explicit layout migrations can shift the magazine's fractional raster origin.
// Keep actual geometry, paint styles, decoded pixels and 30 dB checks unchanged.
const magazineOriginTransition=discoveryTransition||(finderRemoved&&onboardingRemoved)||dashboardMoved;

const imageRows=responsive?JSON.parse(fs.readFileSync(path.join(candidate,'assets/toolya/optimized/home-responsive.json'),'utf8')):[];
const cyberRows=cyberHome(candidate)?JSON.parse(fs.readFileSync(path.join(candidate,'assets/toolya/optimized/home-cyber-responsive.json'),'utf8')):[];
for(const r of cyberRows){const bytes=fs.readFileSync(path.join(candidate,r.path));assert.equal(bytes.length,r.bytes);assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),r.sha256);assert.ok(bytes.equals(fs.readFileSync(path.join(candidate,r.source))),'approved mascot art bytes');}
fs.mkdirSync(report,{recursive:true});
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
// Separate the new header layout from image-fidelity comparisons. First
// compare the real, unmodified pages' geometry and styles and keep their
// natural screenshots. Then capture the entire card from fresh documents
// with identical upstream header markup/CSS from the candidate. A reflow
// after first paint does NOT reliably reset Chromium's text rasterization.
async function cardLayout(card){
 return card.evaluate(el=>{
  const root=el.getBoundingClientRect();
  const box=r=>r.width>0&&r.height>0?[r.x-root.x,r.y-root.y,r.width,r.height]:null;
  const properties=['display','position','fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','color','backgroundColor','borderRadius','borderWidth','borderColor','padding','margin','textAlign','whiteSpace','overflowWrap','transform','opacity','visibility'];
  const nodes=[el,...el.querySelectorAll('*')].map(n=>{
   const style=getComputedStyle(n),text=[];
   for(const child of n.childNodes)if(child.nodeType===Node.TEXT_NODE&&child.textContent.trim()){
    const range=document.createRange();range.selectNodeContents(child);
    text.push({value:child.textContent,rects:[...range.getClientRects()].map(box).filter(Boolean)});
   }
   return {tag:n.tagName,cls:n.getAttribute('class'),rect:box(n.getBoundingClientRect()),style:Object.fromEntries(properties.map(k=>[k,style[k]])),text};
  });
  return {origin:[root.x,root.y],nodes};
 });
}
function sameCardLayout(a,b){
 assert.equal(a.nodes.length,b.nodes.length,'card DOM node count');
 const equalRect=(x,y,id)=>{
  assert.equal(x===null,y===null,'card visibility differs: '+id);
  if(x)assert.ok(x.every((v,i)=>Math.abs(v-y[i])<=0.125),JSON.stringify({id,relativeGeometry:x,other:y}));
 };
 for(let i=0;i<a.nodes.length;i++){
  const x=a.nodes[i],y=b.nodes[i],id=i+':'+x.tag+':'+x.cls;
  assert.deepEqual([x.tag,x.cls,x.style],[y.tag,y.cls,y.style],'card computed style or structure differs: '+id);
  equalRect(x.rect,y.rect,id);
  assert.deepEqual(x.text.map(t=>t.value),y.text.map(t=>t.value),'card text differs: '+id);
  x.text.forEach((v,j)=>{assert.equal(v.rects.length,y.text[j].rects.length,'text wrapping differs: '+id);v.rects.forEach((rect,k)=>equalRect(rect,y.text[j].rects[k],id+':text:'+j+':'+k));});
 }
}
async function captureCard(page,card,file){
 await page.mouse.move(0,0);
 await card.scrollIntoViewIfNeeded();
 await card.locator('img.ty-tool-art').evaluate(e=>e.decode());
 await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
 const layout=await cardLayout(card);
 await card.screenshot({path:file,animations:'disabled'});
 return layout;
}
function headerMatchedHtml(site,locale){
 const name=locale==='de'?'index.html':'en/index.html';
 const original=fs.readFileSync(path.join(site.root,name),'utf8'),reference=fs.readFileSync(path.join(candidate,name),'utf8');
 const topbar=/<div class="b3-hub-topbar">[\s\S]*?(?=<div class="b3-hub-hero">)/;
 const style=/<style id="ty-home-stable-header">[\s\S]*?<\/style>/;
 const old=original.match(topbar),target=reference.match(topbar),css=reference.match(style);
 assert.ok(old&&target&&css,'known upstream header anchors required');
 // Only the header (outside the screenshot element) is normalized. No
 // card/hero/magazine HTML, styles, assets or script execution are modified.
 let html=original.replace(topbar,()=>target[0]);
 html=style.test(html)?html.replace(style,()=>css[0]):html.replace('</head>',()=>css[0]+'\n</head>');
 if(site.root===candidate)assert.equal(html,original,'candidate header must not be changed');
 return html;
}
async function matchedCard(browser,site,locale,width,file){
 const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:width===390?2:1,reducedMotion:'reduce',serviceWorkers:'block',locale:locale==='de'?'de-DE':'en-GB'});
 const url=site.origin+(locale==='de'?'/':'/en/');
 try{
  const html=headerMatchedHtml(site,locale);
  await context.route('**/*',route=>{
   const r=route.request();
   if(r.url()===url&&r.isNavigationRequest())return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html});
   return new URL(r.url()).origin===site.origin?route.continue():route.abort();
  });
  const page=await context.newPage();
  await page.goto(url,{waitUntil:'load'});
  const card=page.locator('.ty-tool-card').first();
  await card.waitFor();
  if(redesign&&site.root===candidate)await page.locator('body[data-ty-ux-mounted="true"]').waitFor({state:'attached'});
  // Same scroll sequence on the real and header-matched documents.
  const photo=page.locator('.ty-inside-feature-photo');
  await photo.scrollIntoViewIfNeeded();await photo.evaluate(e=>e.decode());
  return await captureCard(page,card,file);
 }finally{await context.close();}
}
async function serve(root){
 const requests=new Map(), transferred=new Map();
 const server=http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
  const u=new URL(req.url,'http://localhost');requests.set(u.pathname,(requests.get(u.pathname)||0)+1);
  if(u.pathname==='/__private-fixture'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'private, no-store'});return res.end('{"synthetic":true}');}
  let p=path.resolve(root,'.'+u.pathname);
  if(p!==root&&!p.startsWith(root+path.sep))return res.writeHead(403).end();
  try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Cache-Control':responsive?'public, max-age=0, must-revalidate':'public, max-age=60'});const bytes=fs.readFileSync(p);transferred.set(u.pathname,(transferred.get(u.pathname)||0)+bytes.length);res.end(bytes);}
  catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {root,server,requests,transferred,origin:'http://127.0.0.1:'+server.address().port};
}
(async()=>{
 const a=await serve(base),b=await serve(candidate);
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const result=[];
  for(const locale of ['de','en'])for(const width of (responsive?[320,390,1440]:[390,1440])){
   const shots=[];
   for(const [label,site] of [['baseline',a],['candidate',b]]){
    const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:width===390?2:1,reducedMotion:'reduce',serviceWorkers:'block',locale:locale==='de'?'de-DE':'en-GB'});
    await context.route('**/*',r=>new URL(r.request().url()).origin===site.origin?r.continue():r.abort());
    const page=await context.newPage(),errors=[],failed=[],imageRequests=[];
    page.on('request',r=>{if(r.resourceType()==='image')imageRequests.push(new URL(r.url()).pathname);});
    if(responsive)await page.addInitScript(()=>{window.layoutShifts=[];new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.layoutShifts.push({value:e.value,sources:e.sources.map(s=>({tag:s.node?.nodeName,cls:typeof s.node?.className==='string'?s.node.className:null}))});}).observe({type:'layout-shift',buffered:true});});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.url().startsWith(site.origin)&&r.status()>=400)failed.push(r.url());});
    await page.goto(site.origin+(locale==='de'?'/':'/en/'),{waitUntil:'load'});
    await page.evaluate(async()=>{await document.fonts.ready;await document.querySelector('.ty-hero-art').decode();});
    await page.locator('.ty-tool-card').first().waitFor();
    if(responsive&&label==='candidate'&&fs.existsSync(welcomeFile(candidate))){
     await page.locator('body[data-ty-ux-mounted="true"]').waitFor({state:'attached'});
     if(!hasWelcome(candidate))assert.equal(await page.locator('#ty-ux-start, #ty-ux-welcome, #ty-ux-demo, #ty-ux-extra-demos').count(),0,'no welcome or demo panels');
    }
    const data=await page.evaluate(()=>{
     const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x));};
     const overflow=document.documentElement.scrollWidth>innerWidth;
     const overflowNodes=overflow?[...document.querySelectorAll('body *')].map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className:'',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}}).filter(x=>x.right>innerWidth+1||x.left<-1).sort((a,b)=>b.right-a.right).slice(0,12):[];
     return {hero:rect(document.querySelector('.ty-hero-art')),cards:[...document.querySelectorAll('.ty-tool-card')].map(e=>({text:e.querySelector('h3').textContent,rect:rect(e),href:e.querySelector('a.ty-tool-link').getAttribute('href'),art:new URL(e.querySelector('img.ty-tool-art').getAttribute('src'),location.href).pathname})),overflow,overflowNodes,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,lang:document.documentElement.lang};
    });
    if(label==='candidate'&&dashboardBeforePanels(candidate)){
     const dashboard=page.locator('main .b3-dashboard-teaser');
     assert.equal(await dashboard.count(),1);
     assert.ok(await dashboard.evaluate(e=>e.previousElementSibling?.id==='toolsGrid'&&e.nextElementSibling?.classList.contains('ty-adventure-panels')),'dashboard immediately follows the tool grid');
     assert.ok(await dashboard.evaluate(e=>{const r=e.getBoundingClientRect(),g=document.getElementById('toolsGrid').getBoundingClientRect();return Math.abs(r.width-g.width)<=2&&r.top>=g.bottom-1}),'dashboard spans the tool grid without overlap');
     assert.ok(await dashboard.locator('.b3-dashboard-card').isVisible());
     assert.ok(await dashboard.locator('.ty-dashboard-guide').isVisible());
     if(cyberHome(candidate)){
      assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'dark');
      assert.match(await dashboard.locator('.ty-dashboard-actions').evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
     }else{
      assert.equal(await dashboard.locator('.ty-dashboard-actions').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(248, 227, 160)','distinct sunshine background');
     await page.evaluate(()=>document.body.classList.add('b3-dark'));
     assert.equal(await dashboard.locator('.ty-dashboard-actions').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(38, 51, 78)','distinct night-blue background');
     await page.evaluate(()=>document.body.classList.remove('b3-dark'));
     }
    }
    assert.equal(data.cards.length,12);
    assert.equal(data.lang,locale);
    await page.locator('.ty-hero-art').screenshot({path:path.join(report,locale+'-'+width+'-'+label+'-hero.png'),animations:'disabled'});
    if(responsive){
     const photo=page.locator('.ty-inside-feature-photo');
     await photo.scrollIntoViewIfNeeded();await photo.evaluate(e=>e.decode());
     const magazineFile=locale+'-'+width+'-'+label+'-magazine.png';
     if(redesign&&magazineOriginTransition){
      // Moving the panel changes the absolute fractional paint origin. Retain the
      // real screenshot and geometry; compare the exact same artwork and computed
      // paint properties in a fresh document at a common integer raster origin.
      fs.mkdirSync(path.join(report,'magazine-natural'),{recursive:true});
      await photo.screenshot({path:path.join(report,'magazine-natural',magazineFile),animations:'disabled'});
      const measured=await photo.evaluate(e=>{
       const r=e.getBoundingClientRect(),s=getComputedStyle(e);
       if(!e.complete||!e.naturalWidth||r.width<=0||r.height<=0||r.left< -1||r.right>innerWidth+1)throw Error('magazine artwork not visible or outside viewport');
       const props=['objectFit','objectPosition','borderRadius','opacity','filter','transform','borderWidth','padding','boxSizing','imageRendering','visibility'];
       const styles=Object.fromEntries(props.map(k=>[k,s[k]]));
       if(styles.visibility!=='visible'||styles.opacity!=='1'||styles.transform!=='none')throw Error('unexpected magazine visibility or transform');
       const c=document.createElement('canvas');c.width=e.naturalWidth;c.height=e.naturalHeight;c.getContext('2d').drawImage(e,0,0);
       return {width:r.width,height:r.height,styles,src:e.currentSrc,decoded:c.toDataURL('image/png')};
      });
      const {decoded,src,...geometry}=measured;data.magazineGeometry=geometry;
      fs.mkdirSync(path.join(report,'decoded'),{recursive:true});
      fs.writeFileSync(path.join(report,'decoded',magazineFile),Buffer.from(decoded.split(',')[1],'base64'));
      const reference=label==='baseline'?geometry:shots[0].data.magazineGeometry;
      assert.ok(Math.abs(geometry.width-reference.width)<=1&&Math.abs(geometry.height-reference.height)<=1,'magazine actual dimensions within one CSS pixel: '+JSON.stringify({geometry,reference}));
      assert.deepEqual(geometry.styles,reference.styles,'magazine actual computed paint properties unchanged');
      const raster=await context.newPage();
      try{
       await raster.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
       await raster.evaluate(({src,geometry,reference})=>{
        document.documentElement.style.cssText='margin:0;padding:0;background:#fff';
        document.body.replaceChildren();
        document.body.style.cssText='margin:0;padding:0;background:#fff';
        const img=document.createElement('img');img.id='magazine-raster';
        Object.assign(img.style,geometry.styles,{display:'block',position:'absolute',left:'0px',top:'0px',width:reference.width+'px',height:reference.height+'px',maxWidth:'none',maxHeight:'none',margin:'0'});
        img.src=src;document.body.append(img);
       },{src,geometry,reference});
       const rendered=raster.locator('#magazine-raster');await rendered.evaluate(e=>e.decode());
       await rendered.screenshot({path:path.join(report,magazineFile),animations:'disabled'});
      }finally{await raster.close();}
     }else await photo.screenshot({path:path.join(report,magazineFile),animations:'disabled'});
     data.images=await page.evaluate(()=>{
      const h=document.querySelector('.ty-hero-art'),m=document.querySelector('.ty-inside-feature-photo');
      const p=[...document.querySelectorAll('link[rel="preload"][as="image"]')].find(l=>l.getAttribute('imagesrcset')?.match(/(?:home|cyber)-hero-/));
      return {hero:new URL(h.currentSrc).pathname,magazine:new URL(m.currentSrc).pathname,preloadMatches:!!p&&p.getAttribute('imagesrcset')===h.getAttribute('srcset')&&p.getAttribute('imagesizes')===h.getAttribute('sizes'),priority:h.getAttribute('fetchpriority'),heroLoading:h.loading,magazineLoading:m.loading,magazineDecoding:m.decoding,shifts:window.layoutShifts};
     });
     if(label==='candidate'){
      assert.ok((cyberHome(candidate)?cyberRows:imageRows.filter(r=>r.name==='hero')).some(r=>'/'+r.path===data.images.hero));
      assert.ok(imageRows.some(r=>r.name==='inside'&&'/'+r.path===data.images.magazine));
      assert.equal(data.images.preloadMatches,true);assert.equal(data.images.priority,'high');
      assert.notEqual(data.images.heroLoading,'lazy');assert.equal(data.images.magazineLoading,'lazy');assert.equal(data.images.magazineDecoding,'async');
      const heroRequests=imageRequests.filter(p=>p.includes('/home-hero-')||p.includes('/hero-adventure-')||p.includes('/cyber-hero-'));
      assert.deepEqual(heroRequests,[data.images.hero]);
      if(width===320)assert.ok((cyberHome(candidate)?cyberRows:imageRows.filter(r=>r.name==='hero')).some(r=>r.width===480&&'/'+r.path===data.images.hero));
     }
     const header=await page.evaluate(()=>{
      const r=document.querySelector('.b3-hub-topbar').getBoundingClientRect();
      return {width:r.width,height:r.height,controls:['#userInfo','#settingsBtn','#ty-connection','.ty-language-switcher'].flatMap(selector=>{const el=document.querySelector(selector);if(!el)return [];const b=el.getBoundingClientRect();return [{selector,visible:b.width>0&&b.height>0&&getComputedStyle(el).visibility!=='hidden',inBounds:b.left>=-1&&b.right<=innerWidth+1,label:el.getAttribute('aria-label')||el.textContent}];})};
     });
     assert.ok(header.controls.every(x=>x.visible&&x.inBounds&&x.label),'header controls visible, labelled and in viewport');
     const layoutShiftTotal=data.images.shifts.reduce((n,x)=>n+x.value,0);
     console.log('RESPONSIVE_BROWSER',JSON.stringify({locale,width,label,images:data.images,imageRequests,header,layoutShiftTotal}));
     if(label==='candidate')assert.ok(layoutShiftTotal<=0.1,'layout instability');
    }
    const first=page.locator('.ty-tool-card').first();
    await first.scrollIntoViewIfNeeded();await first.locator('img.ty-tool-art').evaluate(e=>e.decode());
    const cardFile=path.join(report,locale+'-'+width+'-'+label+'-card.png');
    if(responsive){
     const raw=path.join(report,'natural');fs.mkdirSync(raw,{recursive:true});
     const natural=await captureCard(page,first,path.join(raw,path.basename(cardFile)));
     const matched=cyberTransition?await captureCard(page,first,cardFile):await matchedCard(browser,site,locale,width,cardFile);
     data.cardVisual={natural,matched};
     console.log('CARD_LAYOUT_EVIDENCE',JSON.stringify({locale,width,label,natural:natural.origin,matched:matched.origin,visibleNodes:natural.nodes.filter(n=>n.rect).length}));
     sameCardLayout(natural,matched);
    }else await first.screenshot({path:cardFile,animations:'disabled'});
    if(redesign){
     // Preserve the real illustration capture for review. Decoded pixels are
     // compared at intrinsic size, independently of subpixel page placement.
     // The rendered element must also remain visible and undistorted.
     const art=first.locator('img.ty-tool-art');await art.evaluate(e=>e.decode());
     const decoded=await art.evaluate(e=>{
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      if(r.width<=0||r.height<=0||!e.naturalWidth||!e.naturalHeight||s.visibility==='hidden'||s.display==='none')throw Error('art not visible');
      if(Math.abs(r.width/r.height-e.naturalWidth/e.naturalHeight)>0.02&&!['contain','cover','scale-down'].includes(s.objectFit))throw Error('distorted card illustration');
      const canvas=document.createElement('canvas');canvas.width=e.naturalWidth;canvas.height=e.naturalHeight;
      canvas.getContext('2d').drawImage(e,0,0);
      return canvas.toDataURL('image/png').split(',')[1];
     });
     fs.writeFileSync(path.join(report,locale+'-'+width+'-'+label+'-art.png'),Buffer.from(decoded,'base64'));
     await art.screenshot({path:path.join(report,locale+'-'+width+'-review-art-'+label+'.png'),animations:'disabled'});
     if(label==='candidate'){
      assert.equal(data.overflow,false,'redesigned page fits viewport: '+JSON.stringify(data.overflowNodes));
      for(const [i,card] of data.cards.entries()){
       const [x,y,w,h]=card.rect;assert.ok(x>=-1&&x+w<=width+1&&w>0&&h>0,'visible card fits '+i);
       for(const other of data.cards.slice(0,i)){const [ox,oy,ow,oh]=other.rect;assert.ok(x>=ox+ow-1||ox>=x+w-1||y>=oy+oh-1||oy>=y+h-1,'cards do not overlap');}
      }
      const search=page.locator('#toolSearch');const cta=page.locator('.ty-cobalt-primary');
      assert.equal(await cta.getAttribute('href'),'#toolDiscovery');
      assert.ok(await cta.evaluate(e=>e.getBoundingClientRect().height>=44),'CTA touch target');
      const hasFinder=homeText(candidate,locale==='en'?'en/index.html':'index.html').includes('id="toolSearch"');
      if(hasFinder)assert.ok(await search.evaluate(e=>e.labels.length===1&&e.getBoundingClientRect().height>=44),'search label and touch target');
      else{
       assert.equal(await search.count(),0,'no homepage search input');
       assert.equal(await page.locator('#toolDiscovery .b3-discovery-top, #toolDiscovery .ty-tool-finder, #b3-result-count, #searchEmptyState').count(),0,'no discovery title, search or result counter');
       assert.equal(await page.locator('.ty-tool-card:visible').count(),12,'all twelve tools visible without search');
      }
      if(hasWelcome(candidate)){
       assert.ok(await page.locator('#ty-ux-welcome').isVisible());
       assert.ok(await page.locator('#ty-ux-demo').isVisible());
       assert.ok(await page.locator('#ty-ux-extra-demos').isVisible());
       assert.ok(await page.locator('#toolsGrid').evaluate(e=>Boolean(e.compareDocumentPosition(document.getElementById('ty-ux-start'))&Node.DOCUMENT_POSITION_FOLLOWING)),'tool cards precede optional onboarding');
      }else{
       assert.equal(await page.locator('#ty-ux-start, #ty-ux-welcome, #ty-ux-demo, #ty-ux-extra-demos').count(),0,'all three onboarding and demo sections removed');
       assert.equal(await page.locator('.ty-tool-card:visible').count(),12,'all twelve actual tools retained');
      }
      if(discoveryTransition)assert.ok(await page.locator('#toolsGrid').evaluate(e=>Boolean(e.compareDocumentPosition(document.querySelector('.ty-adventure-panels'))&Node.DOCUMENT_POSITION_FOLLOWING)),'tool catalog precedes optional explainer panels');
      if(hasFinder){
       await search.fill(locale==='de'?'gießen':'water');
       assert.ok(await page.locator('.tool-card[data-id="pflanzen"]').isVisible(),'synonym finds plants');
       assert.equal(await page.locator('.tool-card[data-id="kassenbon"]').isVisible(),false);
       await search.fill('zzzz-no-match');assert.equal(await page.locator('.ty-tool-card:visible').count(),0);assert.ok(await page.locator('#searchEmptyState').isVisible());
       await search.fill('');assert.equal(await page.locator('.ty-tool-card:visible').count(),12);
      }
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      await page.waitForFunction(()=>window.scrollY<=1);
      assert.ok(await cta.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight-(innerWidth<768?76:0)+1}),'primary action available in initial viewport');
      await page.screenshot({path:path.join(report,locale+'-'+width+'-review-top.png'),animations:'disabled'});
      await (hasFinder?search:page.locator('#toolDiscovery')).scrollIntoViewIfNeeded();await page.screenshot({path:path.join(report,locale+'-'+width+'-review-finder.png'),animations:'disabled'});
     }
    }
    await page.locator('#settingsBtn').click();await page.locator('#settingsModal').waitFor({state:'visible'});await page.keyboard.press('Escape');
    assert.equal(await page.locator('#settingsModal').isHidden(),true);
    if(label==='candidate'){
      assert.ok(!failed.some(u=>u.includes('/assets/perf/')),JSON.stringify(failed));
      assert.ok(!errors.some(e=>!shots[0].errors.includes(e)),JSON.stringify(errors));
    }
    shots.push({data,errors,failed});
    await context.close();
   }
   assert.deepEqual(shots[1].data.cards.map(x=>[x.text,x.href]),shots[0].data.cards.map(x=>[x.text,x.href]));
   assert.equal(shots[1].data.overflow,shots[0].data.overflow);
   const close=(x,y)=>assert.ok(x.every((v,i)=>Math.abs(v-y[i])<=2),JSON.stringify({x,y}));
   if(redesign){
    const before=shots[0].data,after=shots[1].data;
    assert.deepEqual(after.cards.map(c=>c.art),before.cards.map(c=>c.art),'all twelve image paths retained');
    for(const art of new Set(after.cards.map(c=>c.art))){assert.ok(fs.readFileSync(path.join(base,art.slice(1))).equals(fs.readFileSync(path.join(candidate,art.slice(1)))),'original card artwork bytes '+art);}
    for(const key of ['hero','magazine']){if(!(cyberTransition&&key==='hero'))assert.equal(after.images[key],before.images[key]);const file=before.images[key].slice(1);assert.ok(fs.readFileSync(path.join(base,file)).equals(fs.readFileSync(path.join(candidate,file))),'previous responsive artwork bytes retained '+key);}if(cyberTransition)assert.ok(cyberRows.some(r=>'/'+r.path===after.images.hero),'selected approved Cyber mascot artwork');
    if(magazineOriginTransition){const f=label=>path.join(report,'decoded',locale+'-'+width+'-'+label+'-magazine.png');assert.ok(fs.readFileSync(f('baseline')).equals(fs.readFileSync(f('candidate'))),'decoded magazine pixels must be identical');}
    console.log('APPROVED_UX_LAYOUT',JSON.stringify({locale,width,before:before.cards.map(c=>c.rect),after:after.cards.map(c=>c.rect)}));
   }else{
    close(shots[1].data.hero,shots[0].data.hero);
    const beforeCards=shots[0].data.cards,afterCards=shots[1].data.cards;
    if(translationHelpMoved){
     const offsets=afterCards.map((card,i)=>card.rect[1]-beforeCards[i].rect[1]);
     const offset=offsets[0]||0;
     assert.ok(offset<=2&&offset>=-64,'moved header guidance may remove at most 64px: '+JSON.stringify(offsets));
     assert.ok(offsets.every(value=>Math.abs(value-offset)<=2),'header guidance shift must be uniform: '+JSON.stringify(offsets));
     afterCards.forEach((card,i)=>{const rect=[...card.rect];rect[1]-=offset;close(rect,beforeCards[i].rect)});
    }else afterCards.forEach((card,i)=>close(card.rect,beforeCards[i].rect));
   }
   if(responsive&&!redesign){
    sameCardLayout(shots[0].data.cardVisual.natural,shots[1].data.cardVisual.natural);
    sameCardLayout(shots[0].data.cardVisual.matched,shots[1].data.cardVisual.matched);
   }
   result.push({locale,width,baseline:shots[0].data,candidate:shots[1].data});
  }
  // Separate service-worker session. Never send credentials or requests outside loopback.
  const context=await browser.newContext({serviceWorkers:'allow'});
  const page=await context.newPage();
  await page.goto(b.origin+'/offline.html');
  const manifest=JSON.parse(fs.readFileSync(path.join(candidate,'assets/perf/manifest.json'),'utf8'));
  const asset='/'+manifest.files.find(p=>p.endsWith('.css'));
  const publicAssets=[asset,...imageRows.map(r=>'/'+r.path),...(responsive?cyberRows.map(r=>'/'+r.path):[])];
  const cacheEvidence=await page.evaluate(async ({asset,publicAssets})=>{
   await navigator.serviceWorker.register('/sw.js');
   await navigator.serviceWorker.ready;
   if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{
    const t=setTimeout(()=>reject(Error('controller timeout')),10000);
    navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(t);resolve();},{once:true});
    if(navigator.serviceWorker.controller){clearTimeout(t);resolve();}
   });
   for(const p of publicAssets){const r=await fetch(p);if(!r.ok)throw Error(p);await r.arrayBuffer();}
   await (await fetch('/__private-fixture',{credentials:'include'})).json();
   await (await fetch(asset+'?synthetic=1')).text();
   const keys=await caches.keys(),entries=[];
   for(const key of keys.filter(k=>k.startsWith('toolya-public-perf-'))){
    const cache=await caches.open(key);
    entries.push(...(await cache.keys()).map(r=>new URL(r.url).pathname+new URL(r.url).search));
   }
   return entries;
  },{asset,publicAssets});
  assert.deepEqual(cacheEvidence.sort(),publicAssets.slice().sort());
  const before=Object.fromEntries(publicAssets.map(p=>[p,b.requests.get(p)||0]));
  await page.evaluate(async assets=>{for(const p of assets){const r=await fetch(p);if(!r.ok)throw Error(p);await r.arrayBuffer();}},publicAssets);
  const after=Object.fromEntries(publicAssets.map(p=>[p,b.requests.get(p)||0]));
  assert.deepEqual(after,before,'repeat public fetches must not reach network');
  console.log('PUBLIC_WARM_CACHE',JSON.stringify({assets:publicAssets,before,after,repeatNetworkRequests:0}));
  await context.close();
  const pageCacheEvidence=[];
  if(responsive){
   // Normal navigations without Playwright routing (which globally disables HTTP
   // caching and can force cache bypass). Every server response is immediately
   // stale, with no ETag or Last-Modified; only the SW can reuse it without a
   // server request. All external DNS is blocked; loopback server rejects writes.
   const warmBrowser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
   try{
   const total=map=>[...map.values()].reduce((a,b)=>a+b,0);
   for(let round=1;round<=3;round++)for(const [label,site] of [['baseline',a],['candidate',b]]){
    const ctx=await warmBrowser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'allow',locale:'de-DE'});
    try{
     const samples=[];
     for(const phase of ['cold','controlled-fill','warm']){
      const p=await ctx.newPage(),hits=[];
      p.on('response',r=>{if(r.fromServiceWorker())hits.push(new URL(r.url()).pathname);});
      const bytes=total(site.transferred),requests=total(site.requests);
      const before=new Map(site.requests);
      await p.goto(site.origin+'/',{waitUntil:'load'});
      await p.evaluate(async()=>{await document.fonts.ready;await document.querySelector('.ty-hero-art').decode();});
      const photo=p.locator('.ty-inside-feature-photo');
      await photo.scrollIntoViewIfNeeded();
      // Lazy responsive sources may still be selected after scrolling in a cold,
      // unrouted mobile context. Require a real loaded image before decoding;
      // missing/broken sources still fail the test, not a skipped cache sample.
      await p.waitForFunction(()=>{const img=document.querySelector('.ty-inside-feature-photo');return Boolean(img?.currentSrc&&img.complete&&img.naturalWidth>0);});
      await photo.evaluate(e=>e.decode());
      await p.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('/outfits-q85.')));
      await p.waitForTimeout(500);
      const chosen=await p.evaluate(()=>[...document.querySelectorAll('.ty-hero-art,.ty-inside-feature-photo')].map(e=>new URL(e.currentSrc).pathname));
      const data={phase,bytes:total(site.transferred)-bytes,requests:total(site.requests)-requests,serviceWorkerResponses:[...new Set(hits)].sort(),networkPaths:[...site.requests].filter(([key,n])=>n>(before.get(key)||0)).map(([key])=>key).sort(),chosen};
      samples.push(data);
      console.log('FULL_PAGE_CACHE_SAMPLE',JSON.stringify({label,round,...data}));
      if(phase==='cold'){
       await p.evaluate(async()=>{
        await navigator.serviceWorker.ready;
        if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{
         const timer=setTimeout(()=>reject(Error('controller timeout')),10000);
         navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve();},{once:true});
         if(navigator.serviceWorker.controller){clearTimeout(timer);resolve();}
        });
       });
      }
      if(phase==='controlled-fill'&&label==='candidate'){
       const cached=await p.evaluate(async paths=>{
        const out=[];for(const url of paths){const hit=await caches.match(new URL(url,location.origin).href);if(hit)out.push(url);}return out;
       },chosen);
       assert.deepEqual(cached.sort(),chosen.slice().sort(),'controlled visit must cache selected images');
      }
      if(phase==='warm'&&label==='candidate'){
       for(const img of chosen){assert.ok(data.serviceWorkerResponses.includes(img),'selected image must use service worker: '+img);assert.ok(!data.networkPaths.includes(img),'warm image requested from server: '+img);}
       assert.ok(data.bytes<samples[0].bytes,'warm page must transfer fewer bytes');
      }
      await p.close();
     }
     pageCacheEvidence.push({label,round,samples});
     console.log('FULL_PAGE_CACHE',JSON.stringify({label,round,samples}));
    }finally{await ctx.close();}
   }
   const median=values=>values.slice().sort((x,y)=>x-y)[Math.floor(values.length/2)];
   const medians=Object.fromEntries(['baseline','candidate'].map(label=>[label,Object.fromEntries(['cold','controlled-fill','warm'].map(phase=>{const rows=pageCacheEvidence.filter(x=>x.label===label).map(x=>x.samples.find(s=>s.phase===phase));return [phase,{bytes:median(rows.map(x=>x.bytes)),requests:median(rows.map(x=>x.requests))}];}))]));
   console.log('FULL_PAGE_CACHE_MEDIANS',JSON.stringify(medians));
   }finally{await warmBrowser.close();}
  }
  fs.writeFileSync(path.join(report,'browser-report.json'),JSON.stringify({result,cacheEvidence,pageCacheEvidence},null,2));
  console.log('Homepage DE/EN visual geometry, settings and public cache checks passed');
 }finally{await browser.close();a.server.close();b.server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
