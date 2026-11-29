import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
try{
 for(const locale of ['de','en']){
 const page=await browser.newPage({viewport:{width:locale==='de'?320:1440,height:900}});
 await page.addInitScript(locale=>{window.__toolyaUILocale=locale;window.calls=[];window.toolyaGardenCloud={identify:async(blob,lang)=>{window.calls.push({type:blob.type,size:blob.size,lang,isFile:blob instanceof File});if(window.mode==='quota')throw Object.assign(Error(),{code:'provider_limit'});if(window.mode==='empty')return [];if(window.mode==='fail')throw Error();return [{name:'Monstera deliciosa',common:'Monstera',score:0.91}];}};},locale);
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://garden.invalid')return r.abort();if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><input id="plantSpecies"><input id="plantName"><input id="plantLight"><main id="garden-v2"></main><script type="module" src="/garden-ui.mjs"></script>'});if(u.pathname==='/assets/plantnet-logo.png')return r.fulfill({contentType:'image/png',body:await readFile(new URL('../../tools/plants/assets/plantnet-logo.png',import.meta.url))});if(!/^\/(garden-(ui|core)|plant-photo)\.mjs$/.test(u.pathname))return r.abort();return r.fulfill({contentType:'text/javascript',body:await readFile(new URL('../../tools/plants'+u.pathname,import.meta.url))});});
 await page.goto('https://garden.invalid/');
 const scanner=page.locator('details').filter({has:page.locator('summary',{hasText:locale==='de'?'Pflanzenscanner':'Plant scanner'})});
 await scanner.locator('summary').click();
 const logo=scanner.getByRole('img',{name:'Powered by Pl@ntNet'});await logo.scrollIntoViewIfNeeded();await logo.waitFor({state:'visible'});await page.waitForFunction(()=>{const img=document.querySelector('img[alt="Powered by Pl@ntNet"]');return img?.complete&&img.naturalWidth===859&&img.naturalHeight===236;});assert.equal(await logo.getAttribute('src'),'https://garden.invalid/assets/plantnet-logo.png');console.log('PLANTNET_LOCAL_LOGO_OK',locale);
 const input=scanner.locator('input[type=file]'),button=scanner.getByRole('button',{name:locale==='de'?'Foto bestimmen':'Identify photo'}),status=scanner.getByRole('status');
 await button.click();await status.getByText(/JPEG oder PNG|Choose JPEG or PNG/).waitFor();
 const bytes=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=32;c.height=32;const ctx=c.getContext('2d');ctx.fillStyle='green';ctx.fillRect(0,0,32,32);return Array.from(atob(c.toDataURL('image/png').split(',')[1]),x=>x.charCodeAt(0));});
 await input.setInputFiles({name:'private-name.png',mimeType:'image/png',buffer:Buffer.from(bytes)});
 assert.equal(await page.evaluate(()=>window.calls.length),0);
 const privacyLink=scanner.getByRole('link',{name:locale==='de'?'Datenschutz zur Fotoerkennung':'Photo identification privacy notice'});assert.equal(await privacyLink.getAttribute('href'),(locale==='de'?'/privacy.html':'/en/privacy.html')+'#plants-photo-privacy');
 const consent=scanner.getByRole('checkbox');assert.equal(await consent.isChecked(),false);await button.click();await status.getByText(/zuerst der Fotoübertragung|consent to photo transmission/).waitFor();assert.equal(await page.evaluate(()=>window.calls.length),0);await consent.check();
 await button.click();await status.getByText(/Monstera deliciosa/).waitFor();assert.deepEqual(await page.evaluate(()=>window.calls.map(({type,lang,isFile})=>({type,lang,isFile}))),[{type:'image/jpeg',lang:locale,isFile:false}]);
 const dialog=page.getByRole('dialog');await dialog.getByText(/Monstera deliciosa/).waitFor();
 await dialog.getByRole('button',{name:locale==='de'?'Art übernehmen':'Use species'}).click();assert.equal(await page.locator('#plantSpecies').inputValue(),'Monstera deliciosa');
 for(const [mode,re] of [['empty',/Keine passenden|No matching/],['quota',/Tageskontingent|Daily quota/],['fail',/nicht verfügbar|unavailable/]]){await page.evaluate(m=>window.mode=m,mode);assert.equal(await consent.isChecked(),false);await consent.check();await button.click();await status.getByText(re).waitFor();}
 await consent.check();await input.setInputFiles({name:'second.png',mimeType:'image/png',buffer:Buffer.from(bytes)});assert.equal(await consent.isChecked(),false);
 await page.evaluate(()=>document.dispatchEvent(new Event('toolya:plants-cloud-reset')));assert.equal(await scanner.evaluate(el=>el.open),false);await scanner.locator('summary').click();assert.equal(await scanner.locator('input[type=file]').evaluate(el=>el.files.length),0);assert.equal(await scanner.getByRole('checkbox').isChecked(),false);console.log('PLANTS_SESSION_RESET_OK',locale);
 console.log('PLANT_SCANNER_BROWSER_OK',locale);await page.close();
 }
}finally{await browser.close();}
