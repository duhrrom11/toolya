// Isolated, informational cold-navigation audit of the twelve actual tool routes.
// Usage: CHROME_PATH=/path/to/chromium node tests/performance/tool-routes.cjs [report.json]
// No account, external traffic, service workers, or persistent browser state.
'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const report = path.resolve(process.argv[2] || path.join(root, 'test-results/tool-route-performance.json'));
const types = {html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',webp:'image/webp',png:'image/png',woff2:'font/woff2',woff:'font/woff',jpg:'image/jpeg',ico:'image/x-icon',wasm:'application/wasm'};
async function main() {
  const inventory = JSON.parse(await fs.readFile(path.join(root, 'docs/runtime-port-inventory.json'),'utf8'));
  const tools = Object.values(inventory.routes);
  assert.equal(new Set(tools).size,12,'canonical tool inventory');
  const tracked = new Set(execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0'));
  const server = http.createServer(async (req,res) => {
    try {
      if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
      const url = new URL(req.url,'http://localhost');
      const file = decodeURIComponent(url.pathname).replace(/^\//,'') + (url.pathname.endsWith('/')?'index.html':'');
      if (!tracked.has(file) || !path.resolve(root,file).startsWith(root+path.sep)) return res.writeHead(404).end();
      const bytes = await fs.readFile(path.join(root,file));
      res.writeHead(200,{'Content-Type':types[path.extname(file).slice(1)]||'application/octet-stream','Cache-Control':'no-store'});
      res.end(req.method==='HEAD'?undefined:bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const rows=[];
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--disable-background-networking']});
    for (const width of [320,1440]) for (const locale of ['de','en']) for (const tool of tools) {
      const context=await browser.newContext({viewport:{width,height:width===320?812:900},locale:locale==='de'?'de-DE':'en-GB',serviceWorkers:'block',reducedMotion:'reduce'});
      try {
        const blocked=new Set(), failed=new Set(), errors=new Set();let requests=0;
        await context.route('**/*',route=>{
          const request=route.request(), url=new URL(request.url());
          if (url.origin!==origin || !['GET','HEAD'].includes(request.method())) {
            blocked.add(request.method()+' '+url.hostname+url.pathname);
            return route.abort();
          }
          return route.continue();
        });
        await context.addInitScript(()=>{
          window.__tyAudit={lcp:null,shifts:[]};
          new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__tyAudit.lcp=entry.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
          new PerformanceObserver(list=>{
            for (const entry of list.getEntries()) if(!entry.hadRecentInput) window.__tyAudit.shifts.push({
              value:entry.value,time:entry.startTime,
              sources:entry.sources.map(source=>({
                tag:source.node?.nodeName||null,id:source.node?.id||null,
                classes:typeof source.node?.className==='string'?source.node.className.slice(0,120):null
              }))
            });
          }).observe({type:'layout-shift',buffered:true});
        });
        const page=await context.newPage();
        page.on('pageerror',error=>errors.add(error.message));
        page.on('response',response=>{
          const u=new URL(response.url());if(u.origin!==origin)return;
          requests++;
          if(response.status()>=400)failed.add(response.status()+' '+u.pathname);
        });
        page.on('requestfailed',request=>{const u=new URL(request.url());if(u.origin===origin)failed.add('request failed '+u.pathname);});
        let navigationError=null;
        try {
          await page.goto(origin+'/tools/'+tool+'/'+(tool==='wishes'?'public.html':'index.html')+'?lang='+locale,{waitUntil:'load',timeout:15000});
          // Fixed observation window; no interaction or artificial throttling.
          await page.waitForTimeout(1000);
        } catch(error) { navigationError=error.message.split('\n')[0]; }
        const metrics=await page.evaluate(()=>{
          const observed=window.__tyAudit, navigation=performance.getEntriesByType('navigation')[0];
          let cls=0,session=0,first=null,last=null;
          for(const shift of observed.shifts){
            if(first===null||shift.time-last>1000||shift.time-first>5000){session=0;first=shift.time;}
            last=shift.time;session+=shift.value;cls=Math.max(cls,session);
          }
          const resources=performance.getEntriesByType('resource').filter(entry=>entry.name.startsWith(location.origin+'/'));
          return {
            actualLocale:document.documentElement.lang,lcpMs:observed.lcp===null?null:Math.round(observed.lcp),
            cls:Number(cls.toFixed(4)),loadMs:Math.round(navigation?.loadEventEnd||0),
            transferBytes:(navigation?.transferSize||0)+resources.reduce((n,entry)=>n+entry.transferSize,0),
            horizontalOverflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
            shifts:observed.shifts,largestResources:resources.sort((a,b)=>b.transferSize-a.transferSize).slice(0,5).map(entry=>({path:new URL(entry.name).pathname,transferBytes:entry.transferSize}))
          };
        }).catch(()=>null);
        const row={tool,locale,width,metrics,requests,blocked:[...blocked],failed:[...failed],errors:[...errors],navigationError};
        rows.push(row);
        console.log(JSON.stringify({tool,locale,width,lcp:metrics?.lcpMs,cls:metrics?.cls,overflow:metrics?.horizontalOverflow,failures:row.failed.length+row.errors.length+(navigationError?1:0)}));
      } finally { await context.close(); }
    }
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
    await fs.mkdir(path.dirname(report),{recursive:true});
    await fs.writeFile(report,JSON.stringify({scope:'Isolated anonymous navigation; loopback, cold contexts, no throttle, 1s after load; not field CWV or INP; no account/backend verification',head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),workingTreeChanges:execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean),browser:browser?.version(),rows},null,2)+'\n');
  }
  assert.equal(rows.length,48,'all canonical routes, both locales and widths');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
