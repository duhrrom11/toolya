/** Network-isolated browser component. No API credentials, host access or direct egress. */
import http from 'node:http';
import net from 'node:net';
import dns from 'node:dns/promises';
import {snapshotImage,sourceUrl,homepageUrl,listLink,compact,sameSite} from '../supabase/functions/wishlist-discovery/guided-model.mjs';

import {robotsAllowed} from '../supabase/functions/wishlist-discovery/model.mjs';
import {inspectHomepage,inspectList,websiteDetails} from '../supabase/functions/wishlist-discovery/guided-source.mjs';

const deny4=new net.BlockList(),deny6=new net.BlockList();
for(const [address,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.88.99.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]])deny4.addSubnet(address,bits,'ipv4');
for(const [address,bits] of [['::',96],['::ffff:0:0',96],['64:ff9b::',96],['64:ff9b:1::',48],['100::',64],['2001::',23],['2001:db8::',32],['2002::',16],['fc00::',7],['fe80::',10],['ff00::',8]])deny6.addSubnet(address,bits,'ipv6');
export function publicAddress(address){
 const version=net.isIP(address);
 return version===4?!deny4.check(address,'ipv4'):version===6&&/^[23]/i.test(address)&&!deny6.check(address,'ipv6');
}
export function renderedPageAllowed(data,kind){
 const text=String(data?.text||'').trim();
 const title=String(data?.title||''),heading=String(data?.heading||'');
 const barrier=/captcha|robot check|verify (?:that )?you are human|access denied|zugriff verweigert|age verification|altersverifizierung|verify your age|domain (?:for sale|parked)|page not found|seite nicht gefunden|checking your browser|just a moment|\b404\b|\b403\b|^sign in$|^log in$|^anmelden$/iu;
 const overlay=/cookie|consent|datenschutz|privacy|anmelden|sign in|login|age|alter|captcha|human|verify|verifizieren|access denied/iu;
 if(!data||!title||text.length<80||barrier.test(title)||barrier.test(heading)||data.password||data.challenge||data.largeOverlay||data.dialogs?.some(x=>overlay.test(x)))return false;
 if(/^(?:enable javascript|please enable cookies|cookie consent|bitte javascript aktivieren)/iu.test(text))return false;
 return kind==='amazon'?data.publicList===true:kind==='homepage';
}
/** Pin the actual outbound TCP connection to an already validated public DNS answer. */
export async function proxy({host='127.0.0.1',port=0,maxBytes=100*1024*1024}={}){
 const sockets=new Set();let bytes=0,connections=0;
 const server=http.createServer((req,res)=>{res.writeHead(403);res.end();});
 server.on('connection',socket=>{sockets.add(socket);socket.setTimeout(15000,()=>socket.destroy());socket.on('close',()=>sockets.delete(socket));if(sockets.size>96)socket.destroy();});
 server.on('connect',async(req,client,head)=>{
  try{
   const match=/^([a-z0-9.-]+):443$/i.exec(req.url||'');
   if(++connections>1500||bytes>maxBytes||!match||!sourceUrl('https://'+match[1]))throw Error('Blocked hostname');
   const answers=await Promise.race([dns.lookup(match[1],{all:true,verbatim:true}),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('DNS timeout')),4000);timer.unref();})]);
   if(!answers.length||answers.some(x=>!publicAddress(x.address)))throw Error('Blocked address');
   const connection=net.connect({host:answers[0].address,port:443,family:answers[0].family});
   sockets.add(connection);connection.on('close',()=>sockets.delete(connection));connection.setTimeout(15000,()=>connection.destroy());
   const account=chunk=>{bytes+=chunk.length;if(bytes>maxBytes){for(const socket of sockets)socket.destroy();}};
   client.on('data',account);connection.on('data',account);
   connection.once('connect',()=>{client.write('HTTP/1.1 200 Connection Established\r\n\r\n');if(head.length)connection.write(head);client.pipe(connection);connection.pipe(client);});
   connection.on('error',()=>client.destroy());client.on('error',()=>connection.destroy());client.on('close',()=>connection.destroy());
  }catch{client.end('HTTP/1.1 403 Forbidden\r\n\r\n');}
 });
 await new Promise(resolve=>server.listen(port,host,resolve));
 return {url:'http://'+host+':'+server.address().port,close:async()=>{for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));}};
}
function isExpectedTarget(original,actual,kind){
 if(!sourceUrl(actual))return false;
 if(kind==='amazon')return listLink(original)?.key===listLink(actual)?.key&&!!listLink(actual);
 if(!homepageUrl(actual,{preservePath:true}))return false;
 const a=new URL(original),b=new URL(actual);
 return a.hostname.replace(/^www\./u,'')===b.hostname.replace(/^www\./u,'');
}
export async function capture(browser,target,job,proxyUrl){
 const {request}=await import('playwright');
 const {DOMParser}=await import('linkedom');
 const robots=new Map(),agent='ToolyaWishlistFinder/1.0 (+https://toolya.app)';
 const api=await request.newContext({proxy:{server:proxyUrl},userAgent:agent,ignoreHTTPSErrors:false,timeout:5000});
 const permitted=async value=>{
  const u=new URL(value);if(!robots.has(u.origin))robots.set(u.origin,(async()=>{
   const response=await api.get(u.origin+'/robots.txt',{maxRedirects:0,failOnStatusCode:false});
   if([404,410,204].includes(response.status()))return '';
   if(!response.ok())throw Error('robots unavailable');
   const text=await response.text();if(text.length>100000)throw Error('robots too large');return text;
  })());
  try{return robotsAllowed(await robots.get(u.origin),u.pathname+u.search)}catch{return false;}
 };
 const context=await browser.newContext({userAgent:agent,viewport:{width:1200,height:750},deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false,ignoreHTTPSErrors:false,permissions:[],javaScriptEnabled:true});
 try{
  if(!await permitted(target.url))return null;
  await context.routeWebSocket('**/*',ws=>ws.close());
  const page=await context.newPage();
  context.on('page',popup=>{if(popup!==page)void popup.close().catch(()=>{});});
  await context.route('**/*',async route=>{
   const request=route.request(),url=request.url();
   if(request.method()!=='GET'||(!sourceUrl(url)&&!url.startsWith('data:image/')))return route.abort();
   if(request.isNavigationRequest()&&(!isExpectedTarget(target.url,url,target.kind)||!await permitted(url)))return route.abort();
   return route.continue();
  });
  const result=await page.goto(target.url,{waitUntil:'domcontentloaded',timeout:12000});
  if(!result?.ok()||!isExpectedTarget(target.url,page.url(),target.kind)||!await permitted(page.url()))return null;
  await page.waitForTimeout(1000);
  const observation=await page.evaluate(()=>{
   const visible=e=>{if(!e)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>0;};
   const visibleAny=selector=>[...document.querySelectorAll(selector)].some(visible);
   const overlays=[...document.querySelectorAll('dialog,[role=dialog],[aria-modal=true],body > div,body > aside')].filter(e=>{
    if(!visible(e))return false;
    const rect=e.getBoundingClientRect(),style=getComputedStyle(e);
    return e.matches('dialog,[role=dialog],[aria-modal=true]')||(['fixed','sticky'].includes(style.position)&&rect.width*rect.height>innerWidth*innerHeight*.22);
   });
   return {title:document.title,heading:[...document.querySelectorAll('h1,h2')].filter(visible).slice(0,3).map(e=>e.innerText).join(' '),
    text:document.body?.innerText?.slice(0,8000)||'',password:visibleAny('input[type=password]'),
    challenge:visibleAny('input#captchacharacters, form[action*="captcha"], form[action*="age-verif"]'),
    largeOverlay:overlays.some(e=>{const r=e.getBoundingClientRect();return r.width*r.height>innerWidth*innerHeight*.45;}),
    dialogs:overlays.map(e=>e.innerText?.slice(0,600)||''),publicList:visibleAny('#g-items,#wl-list-entry-title,#list-name')};
  });
  if(!renderedPageAllowed(observation,target.kind))return null;
  const html=await page.content();if(html.length>1500000)return null;
  const doc=new DOMParser().parseFromString(html,'text/html');
  if(target.kind==='amazon'){if(inspectList(doc,'Amazon').health!=='public')return null;}
  else{
   if(!inspectHomepage(doc,page.url()))return null;
   const actual=websiteDetails(doc,page.url());
   const norm=value=>compact(value,160).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
   const expected=norm(job.name),observed=norm(actual.name);
   const matched=expected.length>=4&&observed.length>=4&&(expected.includes(observed)||observed.includes(expected));
   const evidence=sourceUrl(job.identity)&&actual.identity&&sameSite(new URL(job.identity),new URL(actual.identity));
   if(!job.confirmed&&!matched&&!evidence)return null;
  }
  for(const quality of [82,70,58,46,34]){
   const bytes=await page.screenshot({type:'jpeg',quality,fullPage:false,animations:'disabled',timeout:5000});
   const image=snapshotImage('data:image/jpeg;base64,'+bytes.toString('base64'));
   if(image)return {kind:target.kind,url:sourceUrl(page.url()),imageData:image};
  }
  return null;
 }catch{return null;}finally{await context.close();await api.dispose();}
}
export async function launchIsolatedBrowser(proxyUrl){
 const {chromium}=await import('playwright');
 // No environment credentials; Chromium must successfully start with its own sandbox.
 const env=Object.fromEntries(['PATH','HOME','TMPDIR','LANG','LC_ALL'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
 return chromium.launch({headless:true,chromiumSandbox:true,env,proxy:{server:proxyUrl},args:['--proxy-bypass-list=<-loopback>','--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp']});
}
