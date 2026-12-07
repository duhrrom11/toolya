import test from 'node:test';
import assert from 'node:assert/strict';

test('local OCR loader retries failures, never trusts preloaded global and locks worker paths',async()=>{
 const savedWindow=globalThis.window,savedDocument=globalThis.document;
 const calls=[],scripts=[];let terminated=0,mode='download-fails';
 const oldLibrary={createWorker(){throw Error('preloaded global must not run')}};
 const library={createWorker(language,oem,options){
  calls.push({language,oem,options});
  if(mode==='init-fails'){options.errorHandler('synthetic init failure');return new Promise(()=>{});}
  return Promise.resolve({recognize:async()=>{if(mode==='recognize-fails')throw Error('synthetic OCR failure');return {data:{text:'TOTAL 4.25'}}},terminate:async()=>{terminated++;}});
 }};
 globalThis.window={Tesseract:oldLibrary,location:{origin:'https://example.invalid'}};
 globalThis.document={createElement(tag){assert.equal(tag,'script');return {remove(){this.removed=true;}}},head:{append(script){scripts.push(script);queueMicrotask(()=>{
  if(mode==='download-fails')script.onerror();
  else if(mode==='no-new-library')script.onload();
  else{window.Tesseract=library;script.onload();}
 });}}};
 try{
  const {loadOcrLibrary}=await import('../../shared/toolya/receipt-ocr.mjs?loader-test');
  await assert.rejects(loadOcrLibrary(),/failed to load/);
  assert.equal(scripts[0].removed,true);
  mode='no-new-library';await assert.rejects(loadOcrLibrary(),/unavailable/);
  assert.equal(scripts[1].removed,true);
  mode='ready';const a=loadOcrLibrary(),b=loadOcrLibrary();assert.equal(a,b);
  const api=await a;assert.equal(await loadOcrLibrary(),api);
  const base='https://example.invalid/assets/vendor/ocr-5.1.1-models-1.0.0/';
  assert.equal(scripts.length,3);assert(scripts.every(s=>s.src===base+'tesseract.min.js'));
  await assert.rejects(api.createWorker('fra'),/Unsupported OCR language/);
  assert.equal(calls.length,0);
  for(const lang of ['deu','eng','deu+eng']){
   const worker=await api.createWorker(lang);await worker.terminate();
   const {language,oem,options}=calls.at(-1);
   assert.equal(language,lang);assert.equal(oem,1);
   assert.deepEqual({...options,errorHandler:undefined},{workerPath:base+'worker.min.js',corePath:base+'core/',langPath:base+'lang/',workerBlobURL:false,cacheMethod:'none',gzip:true,legacyCore:false,legacyLang:false,errorHandler:undefined});
  }
  assert.equal((await api.recognize('synthetic','deu')).data.text,'TOTAL 4.25');
  mode='recognize-fails';await assert.rejects(api.recognize('synthetic','eng'),/synthetic OCR failure/);
  assert.equal(terminated,5);
  mode='init-fails';await assert.rejects(api.createWorker('deu'),/initialization failed/);
 }finally{
  if(savedWindow===undefined)delete globalThis.window;else globalThis.window=savedWindow;
  if(savedDocument===undefined)delete globalThis.document;else globalThis.document=savedDocument;
 }
});
