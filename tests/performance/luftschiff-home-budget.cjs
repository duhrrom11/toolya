// Leistungsprüfung der Luftschiff-Startseite: gleiche Drosselung für PR-Basis und Entwurf, nur Loopback.
// Aufruf: node tests/performance/luftschiff-home-budget.cjs <basis> <kandidat> <bericht>
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const [base,candidate,report]=process.argv.slice(2).map(p=>path.resolve(p));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.mp4':'video/mp4'};
const serve=root=>new Promise(done=>{const s=http.createServer((q,r)=>{try{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(q.url,'http://x').pathname));if(f!==root&&!f.startsWith(root+path.sep))throw 0;
 if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');let b=fs.readFileSync(f);const h={'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'};
 if(/text|javascript|json|svg/.test(h['Content-Type'])){b=zlib.gzipSync(b);h['Content-Encoding']='gzip'}h['Content-Length']=b.length;r.writeHead(200,h);r.end(b);
}catch{r.writeHead(404).end()}});s.listen(0,'127.0.0.1',()=>done(s))});
const median=v=>[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)];
// Das gemeinsame Outfit-Bild der Plattform lädt auf beiden Seiten mal vor, mal nach dem load-Ereignis und zählt daher nicht mit.
const bytes=runs=>median(runs.map(x=>x.early.filter(e=>!/\/outfits(-q85\.|\/)/.test(e.url)).reduce((n,e)=>n+e.bytes,0)));
async function measure(root,route){
 const server=await serve(root),origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server']});
 try{
  const context=await browser.newContext({viewport:{width:412,height:823},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const early=[];let loaded=false;page.on('load',()=>{loaded=true});
  page.on('response',r=>{if(!loaded)early.push({url:new URL(r.url()).pathname,bytes:Number(r.headers()['content-length']||0),status:r.status()})});
  const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:90000});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.addInitScript(()=>{window.__lcp=0;window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})});
  await page.goto(origin+route,{timeout:90000});await page.waitForTimeout(900);
  return {lcp:Math.round(await page.evaluate(()=>window.__lcp)),cls:await page.evaluate(()=>window.__cls),early};
 }finally{await browser.close();server.close()}
}
(async()=>{
 fs.mkdirSync(report,{recursive:true});const out={};
 for(const route of ['/','/en/']){
  const a=[],b=[];for(let i=0;i<3;i++){a.push(await measure(base,route));b.push(await measure(candidate,route))}
  const row=out[route]={baseLcp:median(a.map(x=>x.lcp)),lcp:median(b.map(x=>x.lcp)),cls:Math.max(...b.map(x=>x.cls)),baseBytesBeforeLoad:bytes(a),bytesBeforeLoad:bytes(b)};
  console.log('LUFTSCHIFF_BUDGET',route,JSON.stringify(row));
  assert.ok(row.lcp>0&&row.lcp<=Math.max(3500,row.baseLcp*1.15),route+' largest image too late');
  assert.ok(row.cls<=0.1,route+' layout shift '+row.cls);
  assert.ok(row.bytesBeforeLoad<=600000,route+' initial transfer '+row.bytesBeforeLoad);
  for(const run of b){
   assert.deepEqual(run.early.filter(e=>e.status>=400).map(e=>e.url),[],'no missing files');
   assert.deepEqual(run.early.filter(e=>e.url.endsWith('.mp4')).map(e=>e.url),[],'videos wait until the page has loaded');
   assert.deepEqual(run.early.filter(e=>/\/luftschiff-(hochkant|960|1920)\./.test(e.url)).map(e=>e.url),['/assets/toolya/luftschiff/luftschiff-hochkant.webp'],'one phone-sized first image');
  }
 }
 fs.writeFileSync(path.join(report,'luftschiff-budget.json'),JSON.stringify(out,null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
