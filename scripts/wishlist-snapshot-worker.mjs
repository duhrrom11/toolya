/**
 * Optional automatic screenshot worker. Run only on a dedicated, network-isolated host
 * with Chromium sandbox enabled. No provider, permanent token or live run is configured.
 * A short-lived verified operator token is used only by the Node API client, never Chromium.
 * Automated captures are private until an operator verifies visual content and rights.
 */
import http from 'node:http';
import net from 'node:net';
import dns from 'node:dns/promises';
import {pathToFileURL} from 'node:url';
import {snapshotImage,sourceUrl,homepageUrl,listLink} from '../supabase/functions/wishlist-discovery/guided-model.mjs';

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
async function proxy(){
 const sockets=new Set();
 const server=http.createServer((req,res)=>{res.writeHead(403);res.end();});
 server.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));});
 server.on('connect',async(req,client,head)=>{
  try{
   const match=/^([a-z0-9.-]+):443$/i.exec(req.url||'');
   if(!match||!sourceUrl('https://'+match[1]))throw Error('Blocked hostname');
   const answers=await dns.lookup(match[1],{all:true,verbatim:true});
   if(!answers.length||answers.some(x=>!publicAddress(x.address)))throw Error('Blocked address');
   const connection=net.connect({host:answers[0].address,port:443,family:answers[0].family});
   sockets.add(connection);connection.on('close',()=>sockets.delete(connection));connection.setTimeout(15000,()=>connection.destroy());
   connection.once('connect',()=>{client.write('HTTP/1.1 200 Connection Established\r\n\r\n');if(head.length)connection.write(head);client.pipe(connection);connection.pipe(client);});
   connection.on('error',()=>client.destroy());client.on('error',()=>connection.destroy());client.on('close',()=>connection.destroy());
  }catch{client.end('HTTP/1.1 403 Forbidden\r\n\r\n');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {url:'http://127.0.0.1:'+server.address().port,close:async()=>{for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));}};
}
function isExpectedTarget(original,actual,kind){
 if(!sourceUrl(actual))return false;
 if(kind==='amazon')return listLink(original)?.key===listLink(actual)?.key&&!!listLink(actual);
 if(!homepageUrl(actual,{preservePath:true}))return false;
 const a=new URL(original),b=new URL(actual);
 return a.hostname.replace(/^www\./u,'')===b.hostname.replace(/^www\./u,'');
}
async function capture(browser,target){
 const context=await browser.newContext({viewport:{width:1200,height:750},deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false,ignoreHTTPSErrors:false,permissions:[],javaScriptEnabled:true});
 try{
  const page=await context.newPage();
  await page.route('**/*',route=>{
   const request=route.request(),url=request.url();
   if(request.method()!=='GET'||(!sourceUrl(url)&&!url.startsWith('data:image/')))return route.abort();
   if(request.isNavigationRequest()&&!isExpectedTarget(target.url,url,target.kind))return route.abort();
   return route.continue();
  });
  const result=await page.goto(target.url,{waitUntil:'domcontentloaded',timeout:12000});
  if(!result?.ok()||!isExpectedTarget(target.url,page.url(),target.kind))return '';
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
  if(!renderedPageAllowed(observation,target.kind))return '';
  for(const quality of [82,70,58,46,34]){
   const bytes=await page.screenshot({type:'jpeg',quality,fullPage:false,animations:'disabled',timeout:5000});
   const image=snapshotImage('data:image/jpeg;base64,'+bytes.toString('base64'));
   if(image)return image;
  }
  return '';
 }catch{return '';}finally{await context.close();}
}
export async function runWorker(){
 if(process.env.TOOLYA_SNAPSHOT_ISOLATED!=='1')throw Error('Dedicated egress-isolated renderer required.');
 const token=process.env.TOOLYA_FINDER_ACCESS_TOKEN;
 if(!token)throw Error('Short-lived verified operator token required.');
 const limit=Math.max(1,Math.min(5,Math.floor(Number(process.env.TOOLYA_FINDER_SNAPSHOT_LIMIT)||3)));
 const endpoint='https://yheogmeaosuigyaxkwth.supabase.co/functions/v1/wishlist-discovery';
 const api=async(action,body={})=>{
  const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,...body}),redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Finder request unsuccessful: HTTP '+response.status);
  return response.json();
 };
 const network=await proxy();
 let browser;
 try{
  const {chromium}=await import('playwright');
  // Never run untrusted pages using --no-sandbox. No operator credentials in the browser environment.
  const env=Object.fromEntries(['PATH','HOME','TMPDIR','LANG','LC_ALL','DISPLAY','XDG_RUNTIME_DIR'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
  browser=await chromium.launch({headless:true,chromiumSandbox:true,env,executablePath:process.env.TOOLYA_CHROMIUM_PATH||undefined,proxy:{server:network.url},args:['--proxy-bypass-list=<-loopback>','--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp']});
  let captured=0,attempted=0;
  const {rows}=await api('list',{status:'new',limit:50,offset:0});
  const pending=(rows||[]).filter(row=>!row.wishlist_finder_snapshots||Array.isArray(row.wishlist_finder_snapshots)&&!row.wishlist_finder_snapshots.length);
  for(const row of pending.slice(0,limit)){
   attempted++;
   try{
    const {targets}=await api('guided_preview_targets',{id:row.id});
    for(const target of targets||[]){
     const image=await capture(browser,target);
     if(!image)continue;
     await api('guided_snapshot_save',{id:row.id,kind:target.kind,sourceUrl:target.url,imageData:image,confirmed:true,approved:false,mode:'automated'});captured++;break;
    }
   }catch{/* No source URLs, response data or tokens in logs. */}
  }
  return {attempted,captured};
 }finally{await browser?.close();await network.close();}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 runWorker().then(result=>console.log(JSON.stringify(result))).catch(()=>{console.error('Screenshot worker stopped; check isolated runtime and authorization.');process.exitCode=1;});
}
