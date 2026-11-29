const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.OCR_ASSETS||'tmp/ocr-assets');
const loader=fs.readFileSync('shared/toolya/receipt-ocr.mjs','utf8');
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/')return res.end('<!doctype html><meta charset=utf-8>');
 if(pathname==='/receipt-ocr.mjs')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(loader);
 const file=path.resolve(root,'.'+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.wasm')?'application/wasm':'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const origin='http://127.0.0.1:'+server.address().port;
  const context=await browser.newContext({serviceWorkers:'block'});
  await context.route('**/*',r=>{
   const url=r.request().url();
   if(url==='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js')return r.fulfill({path:path.join(root,'tesseract.min.js'),contentType:'text/javascript'});
   return url.startsWith(origin+'/')?r.continue():r.abort();
  });
  const page=await context.newPage();await page.goto(origin);
  const results=await page.evaluate(async()=>{
   const {loadOcrLibrary}=await import('/receipt-ocr.mjs');
   const lib=await loadOcrLibrary(),out=[];
   for(const [lang,lines] of [
    ['deu',['TESTBELEG','BROT 2,50 EUR','SUMME 4,25 EUR']],
    ['eng',['TEST RECEIPT','BREAD 2.50 EUR','TOTAL 4.25 EUR']],
    ['deu+eng',['TEST RECEIPT','MARKT MUSTER','TOTAL 4,25 EUR']]
   ]){
    const c=document.createElement('canvas');c.width=1000;c.height=400;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='44px monospace';
    lines.forEach((line,i)=>g.fillText(line,40,80+i*90));
    const worker=await lib.createWorker(lang,1,{workerPath:location.origin+'/worker.min.js',corePath:location.origin+'/core',langPath:location.origin+'/lang',cacheMethod:'none',workerBlobURL:false});
    try{await worker.setParameters({tessedit_pageseg_mode:'6'});const result=await worker.recognize(c.toDataURL('image/png'));out.push({lang,lines,text:result.data.text});}finally{await worker.terminate();}
   }
   return out;
  });
  for(const r of results){for(const line of r.lines)assert(r.text.split('\n').includes(line),JSON.stringify(r));console.log('PASS',r.lang,r.lines.length);}
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
