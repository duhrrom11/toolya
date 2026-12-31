// Isolierte Browserprüfung der Startseite: lokale Dateien, keine externen Anfragen, keine Anmeldung.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(import.meta.dirname,'../..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.woff2':'font/woff2','.mp4':'video/mp4'};
async function serve(){
 const server=createServer(async(req,res)=>{
  try{
   let file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://x').pathname));
   if(file!==root&&!file.startsWith(root+sep))throw 0;
   if((await stat(file)).isDirectory())file=resolve(file,'index.html');
   const body=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(body);
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));return server;
}
const channels=v=>(v.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
const lum=v=>{const [r,g,b]=channels(v).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return r*.2126+g*.7152+b*.0722};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
test('Luftschiff home: both colour schemes, phone to desktop, favourites, open tools and keyboard',{timeout:180000},async()=>{
 const server=await serve(),origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  for(const path of ['/','/en/'])for(const theme of ['light','dark'])for(const width of [320,390,820,1280]){
   const label=[path,theme,width].join(' ');
   const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
   await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await context.addInitScript(t=>localStorage.setItem('toolya_ui_appearance_v2',t),theme);
   const page=await context.newPage(),errors=[],outside=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
   page.on('request',r=>{if(/fonts\.g(oogleapis|static)/.test(r.url()))outside.push(r.url())});
   await page.goto(origin+path);await page.locator('body[data-ty-ux-mounted="true"]').waitFor();
   await page.locator('.toolya-signature-footer').waitFor({state:'attached'});
   const consent=page.locator('#toolya-consent-panel button').first();if(await consent.isVisible())await consent.click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' no sideways scrolling');
   assert.deepEqual(await page.evaluate(()=>[document.getElementById('ty-farbe-hell').media,document.getElementById('ty-farbe-dunkel').media]),theme==='dark'?['not all','all']:['all','not all'],label);
   for(const selector of ['.b3-hub-logo','.lang-switch a','#settingsBtn','#menuOpen','.fleet-head p','.detail-panel.active .about','.detail-panel.active .ty-tool-link','.detail-panel.active .ty-card-guide','.faq-item summary','.ueber p','.toolya-signature-footer .ty-footer-links a']){
    for(const el of await page.locator(selector).all()){
     if(!await el.isVisible())continue;
     const c=await el.evaluate(node=>{
      const over=(top,below)=>{const t=(top.match(/[\d.]+/g)||[]).map(Number),b=(below.match(/[\d.]+/g)||[]).map(Number),a=t[3]??1;return 'rgb('+[0,1,2].map(i=>t[i]*a+b[i]*(1-a)).join(',')+')'};
      const layers=[];for(let n=node;n;n=n.parentElement){const s=getComputedStyle(n);const stop=s.backgroundImage.match(/rgba?\([^)]+\)/g);if(s.backgroundColor!=='rgba(0, 0, 0, 0)')layers.push(s.backgroundColor);else if(stop&&!s.backgroundImage.startsWith('repeating'))layers.push(stop[0])}
      let bg='rgb(255,255,255)';for(const l of layers.reverse())bg=over(l,bg);
      return {fg:over(getComputedStyle(node).color,bg),bg};
     });
     assert.ok(contrast(c.fg,c.bg)>=4.5,label+' '+selector+' '+c.fg+' / '+c.bg+' = '+contrast(c.fg,c.bg).toFixed(2));
    }
   }
   await page.locator('#menuOpen').click();
   assert.equal(await page.evaluate(()=>document.activeElement.id),'menuClose',label);
   const wrapped=await page.locator('#menu .menu-links a,#menu .menu-stations button').evaluateAll(nodes=>nodes.filter(n=>{const r=document.createRange();r.selectNodeContents(n);return r.getBoundingClientRect().height>parseFloat(getComputedStyle(n).fontSize)*2.1}).map(n=>n.textContent));
   assert.deepEqual(wrapped,[],label+' menu entries stay on one line');
   await page.keyboard.press('Escape');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'menuOpen',label);
   await page.locator('#next').click();
   assert.equal(await page.locator('.detail-panel.active').getAttribute('data-id'),'wishlist',label);
   await page.locator('.detail-panel.active .fav-btn').click();
   assert.equal(await page.evaluate(()=>localStorage.getItem('hub_favorites')),'["wishlist"]',label);
   await page.evaluate(()=>{openSettings();document.getElementById('signedOutControls').hidden=false;});
   await page.locator('#loginEmail').focus();await page.keyboard.press('ArrowRight');
   assert.equal(await page.locator('.detail-panel.active').getAttribute('data-id'),'wishlist',label+' arrow keys belong to the input');
   assert.deepEqual(errors,[],label);assert.deepEqual(outside,[],label);
   await page.evaluate(()=>closeSettings());
   await page.locator('.detail-panel.active .ty-tool-link').click();
   await page.waitForURL(url=>url.pathname.startsWith('/tools/wishes/'));
   await context.close();
  }
 }finally{await browser.close();server.close()}
});
