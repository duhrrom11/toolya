const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('assets/vendor/ocr-5.1.1-models-1.0.0');
const prefix='/assets/vendor/ocr-5.1.1-models-1.0.0/';
const loader=fs.readFileSync('shared/toolya/receipt-ocr.mjs','utf8');
const served=[];
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(req.method!=='GET')return res.writeHead(405).end();
 if(pathname==='/')return res.end('<!doctype html><meta charset=utf-8>');
 if(pathname==='/receipt-ocr.mjs')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(loader);
 if(!pathname.startsWith(prefix))return res.writeHead(404).end();
 const file=path.resolve(root,pathname.slice(prefix.length));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 served.push(pathname.slice(prefix.length));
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
  const external=[];
  await context.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(origin+'/'))return r.continue();
   external.push(url);return r.abort();
  });
  const page=await context.newPage();await page.goto(origin);
  await page.evaluate(async()=>{window.ocrModule=await import('/receipt-ocr.mjs');});
  assert.equal(served.length,0,'no OCR assets before a scan');
  const results=await page.evaluate(async()=>{
   const lib=await window.ocrModule.loadOcrLibrary(),out=[];
   const cases=[
    ['deu',['TESTBELEG','BROT 2,50 EUR','SUMME 4,25 EUR']],
    ['eng',['TEST RECEIPT','BREAD 2.50 EUR','TOTAL 4.25 EUR']],
    ['deu+eng',['TEST RECEIPT','MARKT MUSTER','TOTAL 4,25 EUR']]
   ];
   for(const [lang,lines] of cases){
    const c=document.createElement('canvas');c.width=1000;c.height=400;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='44px monospace';
    lines.forEach((line,i)=>g.fillText(line,40,80+i*90));
    const worker=await lib.createWorker(lang);
    try{await worker.setParameters({tessedit_pageseg_mode:'6'});const result=await worker.recognize(c.toDataURL('image/png'));out.push({lang,lines,text:result.data.text});}finally{await worker.terminate();}
   }
   // Explicitly exercise the non-SIMD engine in addition to the upstream
   // automatic core selection used by the production API above.
   const base=location.origin+'/assets/vendor/ocr-5.1.1-models-1.0.0/';
   const fallback=await window.Tesseract.createWorker('deu',1,{workerPath:base+'worker.min.js',corePath:base+'core/tesseract-core-lstm.wasm.js',langPath:base+'lang/',cacheMethod:'none',workerBlobURL:false});
   try{
    const c=document.createElement('canvas');c.width=1000;c.height=400;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='44px monospace';g.fillText('TESTBELEG',40,80);
    await fallback.setParameters({tessedit_pageseg_mode:'6'});
    const result=await fallback.recognize(c.toDataURL('image/png'));out.push({lang:'deu non-SIMD',lines:['TESTBELEG'],text:result.data.text});
   }finally{await fallback.terminate();}
   return out;
  });
  for(const r of results){for(const line of r.lines)assert(r.text.split('\n').includes(line),JSON.stringify(r));console.log('PASS',r.lang,r.lines.length);}
  for(const file of ['tesseract.min.js','worker.min.js','core/tesseract-core-lstm.wasm.js','lang/deu.traineddata.gz','lang/eng.traineddata.gz'])assert(served.includes(file),file+' served from committed assets');
  assert(served.some(x=>/^core\/tesseract-core-(?:simd-)?lstm\.wasm\.js$/.test(x)),'same-origin LSTM core served');
  assert.deepEqual(external,[],'no external OCR requests');
  console.log('OCR_LOCAL_NETWORK_PASS',JSON.stringify([...new Set(served)]));
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
