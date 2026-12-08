import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
try{
 for(const locale of ['de','en']){
 const page=await browser.newPage({viewport:{width:locale==='de'?320:390,height:900},isMobile:true,hasTouch:true});
 await page.addInitScript(locale=>{window.__toolyaUILocale=locale;window.calls=[];window.toolyaGardenCloud={identify:async(blob,lang)=>{window.calls.push({type:blob.type,size:blob.size,lang,isFile:blob instanceof File});if(window.mode==='pending')await new Promise(resolve=>{window.finishIdentify=resolve;});if(window.mode==='rate')throw Object.assign(Error(),{code:'rate'});if(window.mode==='quota')throw Object.assign(Error(),{code:'provider_limit'});if(window.mode==='empty')return [];if(window.mode==='fail')throw Error();return [{name:'Solanum lycopersicum',common:'Tomato',score:0.91}];}};},locale);
 await page.addInitScript(()=>{
  window.cameraCalls=[];
  const media=async options=>{
   window.cameraCalls.push(options);
   if(window.denyCamera)throw new DOMException('Denied','NotAllowedError');
   const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;
   const context=canvas.getContext('2d');
   const stream=canvas.captureStream(15);
   window.cameraTrack=stream.getVideoTracks()[0];
   context.fillStyle='green';context.fillRect(0,0,32,32);
   if(window.holdCamera)await new Promise(resolve=>{window.releaseCamera=resolve;});
   return stream;
  };
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:media},configurable:true});
 });
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://garden.invalid')return r.abort();if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/plants.css"><input id="plantSpecies"><input id="plantName"><input id="plantLight"><section id="plants-search"></section><main id="garden-v2"></main><script type="module" src="/garden-ui.mjs"></script>'});if(u.pathname==='/plants.css')return r.fulfill({contentType:'text/css',body:await readFile(new URL('../../assets/helferlein-b3-pflanzen.css',import.meta.url))});if(u.pathname==='/assets/plantnet-logo.png')return r.fulfill({contentType:'image/png',body:await readFile(new URL('../../tools/plants/assets/plantnet-logo.png',import.meta.url))});if(!/^\/(garden-(ui|core|catalogue)|plant-photo|indoor-profiles)\.mjs$/.test(u.pathname))return r.abort();return r.fulfill({contentType:'text/javascript',body:await readFile(new URL('../../tools/plants'+u.pathname,import.meta.url))});});
 await page.goto('https://garden.invalid/');
 const scanner=page.locator('#plants-scanner');
 assert.equal(await scanner.locator('summary').textContent(),locale==='de'?'Pflanzenscanner':'Plant scanner');
 await scanner.locator('summary').click();
 const logo=scanner.getByRole('img',{name:'Powered by Pl@ntNet'});await logo.scrollIntoViewIfNeeded();await logo.waitFor({state:'visible'});await page.waitForFunction(()=>{const img=document.querySelector('img[alt="Powered by Pl@ntNet"]');return img?.complete&&img.naturalWidth===859&&img.naturalHeight===236;});assert.equal(await logo.getAttribute('src'),'https://garden.invalid/assets/plantnet-logo.png');console.log('PLANTNET_LOCAL_LOGO_OK',locale);
 const input=scanner.locator('#plants-scan-file'),button=scanner.getByRole('button',{name:locale==='de'?'Foto bestimmen':'Identify photo'}),status=scanner.getByRole('status');
 await button.click();await status.getByText(/JPEG oder PNG|Choose JPEG or PNG/).waitFor();
 const bytes=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=32;c.height=32;const ctx=c.getContext('2d');ctx.fillStyle='green';ctx.fillRect(0,0,32,32);return Array.from(atob(c.toDataURL('image/png').split(',')[1]),x=>x.charCodeAt(0));});
 await input.setInputFiles({name:'private-name.png',mimeType:'image/png',buffer:Buffer.from(bytes)});
 assert.equal(await page.evaluate(()=>window.calls.length),0);
 const privacyLink=scanner.getByRole('link',{name:locale==='de'?'Datenschutz zur Fotoerkennung':'Photo identification privacy notice'});assert.equal(await privacyLink.getAttribute('href'),(locale==='de'?'/privacy.html':'/en/privacy.html')+'#plants-photo-privacy');
 const consent=scanner.getByRole('checkbox');assert.equal(await consent.isChecked(),false);await button.click();await status.getByText(/zuerst der Fotoübertragung|consent to photo transmission/).waitFor();assert.equal(await page.evaluate(()=>window.calls.length),0);await consent.check();
 await button.click();await status.getByText(/Solanum lycopersicum/).waitFor();assert.deepEqual(await page.evaluate(()=>window.calls.map(({type,lang,isFile})=>({type,lang,isFile}))),[{type:'image/jpeg',lang:locale,isFile:false}]);
 const dialog=page.getByRole('dialog');await dialog.getByText(/Solanum lycopersicum/).waitFor();
 await dialog.getByText(locale==='de'?'In der Suche übernehmen?':'Use this result in the search?').first().waitFor();
 await dialog.getByRole('button',{name:locale==='de'?'In die Suche übernehmen':'Use in search'}).click();
 const search=page.locator('#plants-search');
 assert.equal(await search.getByRole('searchbox').inputValue(),'Solanum lycopersicum');
 assert.equal(await page.locator('#plantSpecies').inputValue(),'');
 await search.getByRole('button',{name:locale==='de'?'Tomate – Sorte unbekannt':'Tomato – variety unknown',exact:true}).click();
 assert.equal(await page.locator('#plantSpecies').inputValue(),'Solanum lycopersicum');
 await scanner.locator('summary').click();
 const switchLocale=lang=>page.evaluate(lang=>{window.__toolyaUILocale=lang;document.dispatchEvent(new Event('toolya:locale-change'));},lang);
 const opposite=locale==='de'?'en':'de';
 for(const [mode,de,en] of [['empty','Keine unterstützte Zimmerpflanze erkannt. Versuche ein anderes Foto.','No supported indoor plant found. Try another photo.'],['quota','Tageskontingent erreicht. Morgen erneut versuchen.','Daily quota reached. Try again tomorrow.'],['rate','Zu viele Anfragen. Kurz warten.','Too many requests. Try again shortly.'],['fail','Erkennung nicht verfügbar. Manuelle Artwahl bleibt möglich.','Identification unavailable. Manual species selection remains possible.']]){
  await input.setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(bytes)});
  await page.evaluate(m=>window.mode=m,mode);
  assert.equal(await consent.isChecked(),false);await consent.check();await button.click();
  await status.getByText(locale==='de'?de:en,{exact:true}).waitFor();
  const calls=await page.evaluate(()=>window.calls.length);
  await switchLocale(opposite);await status.getByText(opposite==='de'?de:en,{exact:true}).waitFor();
  await switchLocale(locale);await status.getByText(locale==='de'?de:en,{exact:true}).waitFor();
  assert.equal(await consent.isChecked(),false);assert.equal(await input.evaluate(el=>el.files.length),0);
  assert.equal(await page.evaluate(()=>window.calls.length),calls);
 }
 await input.setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(bytes)});
 await button.click();await status.getByText(/zuerst der Fotoübertragung|consent to photo transmission/).waitFor();
 await switchLocale(opposite);await status.getByText(/JPEG oder PNG|Choose JPEG or PNG/).waitFor();
 await switchLocale(locale);
 await input.setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(bytes)});
 await page.evaluate(()=>window.mode='pending');await consent.check();await button.click();
 await page.waitForFunction(()=>typeof window.finishIdentify==='function');
 const pendingCalls=await page.evaluate(()=>window.calls.length);
 await switchLocale(opposite);
 await status.getByText(/Bestimmung unterbrochen|Identification interrupted/).waitFor();
 await page.evaluate(()=>window.finishIdentify());
 await switchLocale(locale);
 await status.getByText(/Bestimmung unterbrochen|Identification interrupted/).waitFor();
 assert.equal(await page.evaluate(()=>window.calls.length),pendingCalls);
 assert.equal(await consent.isChecked(),false);
 assert.equal(await dialog.count(),0);
 console.log('PLANTS_SCANNER_STATUS_LOCALE_OK',locale);
 await consent.check();await input.setInputFiles({name:'second.png',mimeType:'image/png',buffer:Buffer.from(bytes)});assert.equal(await consent.isChecked(),false);
 await page.evaluate(()=>document.dispatchEvent(new Event('toolya:plants-cloud-reset')));assert.equal(await scanner.evaluate(el=>el.open),false);await scanner.locator('summary').click();assert.equal(await input.evaluate(el=>el.files.length),0);assert.equal(await scanner.getByRole('checkbox').isChecked(),false);console.log('PLANTS_SESSION_RESET_OK',locale);
 const camera=scanner.getByRole('button',{name:locale==='de'?'Kamera öffnen':'Open camera',exact:true});
 const choose=scanner.getByRole('button',{name:locale==='de'?'Foto auswählen':'Choose photo',exact:true});
 const shutter=scanner.getByRole('button',{name:locale==='de'?'Foto aufnehmen':'Take photo',exact:true});
 const fallback=scanner.getByRole('button',{name:locale==='de'?'Handykamera verwenden':'Use phone camera'});
 assert.equal(await input.isHidden(),true);
 assert.equal(await fallback.isHidden(),true);
 await page.evaluate(()=>{window.mode='';window.calls=[];});
 await camera.click();
 await shutter.waitFor();
 await page.waitForFunction(()=>document.querySelector('#plants-scanner video').videoWidth>0);
 assert.deepEqual(await page.evaluate(()=>window.cameraCalls),[{audio:false,video:{facingMode:{ideal:'environment'}}}]);
 assert.equal(await button.isHidden(),true);
 await shutter.click();
 await scanner.getByText(/Foto aufgenommen|Photo taken/).waitFor();
 assert.equal(await page.evaluate(()=>window.cameraTrack.readyState),'ended');
 assert.equal(await consent.isChecked(),false);
 await button.click();await status.getByText(/zuerst der Fotoübertragung|consent to photo transmission/).waitFor();
 assert.equal(await page.evaluate(()=>window.calls.length),0);
 await consent.check();await button.click();
 await dialog.getByText(/Solanum lycopersicum/).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.calls.map(({type,lang})=>[type,lang])),[['image/jpeg',locale]]);
 // Locale changes keep only completed result descriptors, not the photo or consent.
 const other=locale==='de'?'en':'de';
 for(const lang of [other,locale]){
  await page.evaluate(lang=>{window.__toolyaUILocale=lang;document.dispatchEvent(new Event('toolya:locale-change'));},lang);
  const currentScanner=page.locator('#plants-scanner');
  await dialog.getByRole('heading',{name:lang==='de'?'Vorschläge zur Pflanzenart':'Suggested species'}).waitFor();
  await dialog.getByText('Solanum lycopersicum · 91 %',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:lang==='de'?'In die Suche übernehmen':'Use in search'}).waitFor();
  assert.equal(await currentScanner.evaluate(el=>el.open),true);
  assert.equal(await currentScanner.getByRole('checkbox').isChecked(),false);
  assert.equal(await currentScanner.locator('#plants-scan-file').evaluate(el=>el.files.length),0);
  assert.equal(await page.evaluate(()=>window.calls.length),1);
  assert.equal(await page.evaluate(()=>window.cameraCalls.length),1);
 }
 await dialog.getByRole('button',{name:locale==='de'?'Schließen':'Close',exact:true}).click();
 await scanner.getByText(/Ergebnisse der letzten Bestimmung|Results from the last identification/).waitFor();
 await button.click();await status.getByText(/JPEG oder PNG|Choose JPEG or PNG/).waitFor();
 assert.equal(await page.evaluate(()=>window.calls.length),1);
 console.log('PLANTS_SCANNER_LOCALE_RESULTS_OK',locale);

 await page.evaluate(()=>{window.denyCamera=true;});
 await camera.click();
 await fallback.waitFor();
 const nativeChoice=page.waitForEvent('filechooser');
 await fallback.click();
 assert.equal(await (await nativeChoice).element().getAttribute('capture'),'environment');
 const existingChoice=page.waitForEvent('filechooser');
 await choose.click();
 assert.equal(await (await existingChoice).element().getAttribute('capture'),null);

 await page.evaluate(()=>{window.denyCamera=false;window.holdCamera=true;});
 await camera.click();
 await page.waitForFunction(()=>typeof window.releaseCamera==='function');
 await page.evaluate(()=>{
  document.dispatchEvent(new Event('toolya:plants-cloud-reset'));
  window.releaseCamera();
 });
 await page.waitForFunction(()=>window.cameraTrack.readyState==='ended');
 assert.equal(await scanner.evaluate(el=>el.open),false);
 assert.equal(await page.evaluate(()=>window.calls.length),1);
 console.log('PLANTS_CAMERA_BROWSER_OK',locale);
 console.log('PLANT_SCANNER_BROWSER_OK',locale);await page.close();
 }
}finally{await browser.close();}
