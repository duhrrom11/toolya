const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const root = path.join(__dirname, '../..');
const lab = path.join(root, 'docs/ai/prototypes/toolya-next');
const original = path.join(root, 'assets/toolya/originals');
const source = fs.readFileSync(path.join(lab, 'index.html'), 'utf8');
const expected = {turquoise:'59afe9ffa454f3f1b43e89041d1bf1cbd04d2be096d9d38a53089d95364e26ed',purple:'f61155a63d35521e8e8984a51a1886105793e2ff2971ecdaa76237b5af729ace'};
const image = {};
for(const key of ['turquoise','purple']){
  const bytes=fs.readFileSync(path.join(original,`toolya_wishlist_${key}_welcome_1024.png`));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected[key]);
  image[key]='data:image/png;base64,'+bytes.toString('base64');
}
const chars=fs.readFileSync(path.join(lab,'characters.svg'),'utf8').match(/href="(data:image\/webp;base64,[A-Za-z0-9+/=]+)"/)[1];
const from="document.querySelectorAll('.mascot').forEach(img=>img.src='../../../../assets/toolya/originals/toolya_wishlist_'+key+'_welcome_1024.png')";
assert.ok(source.includes(from));
const html=source.replaceAll('./characters.svg',chars).replace(from,`document.querySelectorAll('.mascot').forEach(img=>{img.src=(key==='purple'?'${image.purple}':'${image.turquoise}');img.dataset.companion=key})`);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true,reducedMotion:'reduce'});
  const errors=[],network=[];page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});await page.route('http**',r=>r.abort());await page.setContent(html,{waitUntil:'load'});
  let count=0;
  for(const width of [1440,390,320]){
   await page.setViewportSize({width,height:width===1440?1000:844});
   for(const design of ['atelier','forge','gallery']){
    await page.locator(`[data-design-choice="${design}"]`).click();
    for(const screen of ['home','basic','pro','reveal','shop']){
     await page.locator(`nav [data-go="${screen}"]`).click();assert.ok(await page.locator('#'+screen).isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${width} ${design} ${screen} overflow`);assert.equal(await page.evaluate(()=>document.activeElement.tagName),'H1');assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('img')).every(i=>i.complete&&i.naturalWidth>0)));count++;
    }
   }
  }
  await page.locator('nav [data-go="home"]').click();await page.locator('#buddy').selectOption('purple');await page.locator('[data-design-choice="atelier"]').click();await page.waitForFunction(()=>Array.from(document.querySelectorAll('.mascot')).every(i=>i.complete&&i.naturalWidth>0&&i.dataset.companion==='purple'));
  await page.locator('nav [data-go="basic"]').click();assert.match(await page.locator('#basicResult').innerText(),/118,3/);await page.locator('#to').fill('26');assert.match(await page.locator('#basicResult').innerText(),/200 g/);await page.locator('#to').fill('0');assert.equal(await page.locator('#basicResult').innerText(),'—');await page.locator('#to').fill('20');
  await page.locator('nav [data-go="pro"]').click();assert.match(await page.locator('#resultA').innerText(),/117,00/);assert.match(await page.locator('#resultB').innerText(),/85,00/);assert.match(await page.locator('#comparisonSummary').innerText(),/Variante B/);await page.locator('[data-offer="A"]').click();assert.match(await page.locator('#offerText').innerText(),/117,00/);assert.match(await page.locator('#priceStatus').innerText(),/überschritten/);await page.locator('#manualPrice').fill('90');assert.match(await page.locator('#offerText').innerText(),/90,00/);assert.match(await page.locator('#priceStatus').innerText(),/Ziel nicht erreicht/);await page.locator('#manualPrice').fill('-1');assert.ok(await page.locator('#save').isDisabled());assert.ok(await page.locator('#print').isDisabled());await page.locator('#suggested').click();assert.ok(await page.locator('#save').isEnabled());
  await page.locator('nav [data-go="pro"]').click();await page.locator('[data-offer="B"]').click();const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);const txt=fs.readFileSync(await download.path(),'utf8');assert.match(txt,/85,00/);assert.doesNotMatch(txt,/Stundenlohn|Mindestpreis|Gemeinkosten/);
  await page.setViewportSize({width:1440,height:1000});for(const design of ['atelier','forge','gallery']){await page.locator(`[data-design-choice="${design}"]`).click();await page.emulateMedia({media:'print'});assert.ok(await page.locator('#customer').isVisible());assert.ok(!(await page.locator('#internal').isVisible()));assert.ok(!(await page.locator('#manualPrice').isVisible()));const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});assert.equal(pdf.subarray(0,4).toString(),'%PDF');await page.emulateMedia({media:'screen'});}
  // Signature decision compass and real shop document previews.
  await page.locator('nav [data-go="home"]').click();await page.locator('#openCompass').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'compassTitle');
  assert.match(await page.locator('#sigWindowA').innerText(),/32,00/);assert.match(await page.locator('#sigWindowB').innerText(),/85,00/);
  await page.locator('#sigPrice').fill('100');assert.match(await page.locator('#sigDetailA').innerText(),/15,75/);assert.match(await page.locator('#sigDetailB').innerText(),/26,25/);assert.match(await page.locator('#sigStatusB').innerText(),/über Budget/);assert.equal(await page.locator('#budget').inputValue(),'85');assert.equal(await page.locator('#minB').inputValue(),'144');
  await page.locator('#sigMinA').click();assert.equal(await page.locator('#sigPrice').inputValue(),'117.00');await page.locator('#sigReset').click();await page.locator('#sigRange').focus();await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('#sigPrice').inputValue(),'84.99');
  await page.locator('#sigPrice').fill('-1');assert.ok(await page.locator('[data-sig-offer="B"]').isDisabled());await page.locator('#sigReset').click();await page.locator('[data-sig-offer="B"]').click();assert.match(await page.locator('#offerText').innerText(),/85,00/);assert.match(await page.locator('#sigReveal').innerText(),/Einkommensziel erreicht/);
  await page.locator('nav [data-go="shop"]').click();assert.match(await page.locator('#studioText').innerText(),/PRIVAT/);assert.match(await page.locator('#studioText').innerText(),/Mindestpreis: 117,00/);
  const [privateDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#studioDownload').click()]);assert.equal(privateDownload.suggestedFilename(),'PRIVAT-cake-kalkulation.txt');assert.match(fs.readFileSync(await privateDownload.path(),'utf8'),/Zielstundenlohn/);
  await page.locator('[data-preview="customer"]').click();const [customerDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#studioDownload').click()]);const customerText=fs.readFileSync(await customerDownload.path(),'utf8');assert.match(customerText,/85,00/);assert.doesNotMatch(customerText,/Stundenlohn|Mindestpreis|Gemeinkosten|PRIVAT/);
  await page.locator('nav [data-go="pro"]').click();await page.locator('#minB').fill('0');assert.ok(await page.locator('[data-offer="B"]').isDisabled());await page.locator('nav [data-go="reveal"]').click();assert.ok(await page.locator('#save').isDisabled());await page.locator('nav [data-go="shop"]').click();assert.ok(await page.locator('#studioDownload').isDisabled());await page.locator('[data-preview="private"]').click();assert.ok(await page.locator('#studioDownload').isDisabled());await page.locator('nav [data-go="basic"]').focus();await page.keyboard.press('Enter');assert.ok(await page.locator('#basic').isVisible());assert.equal(await page.evaluate(()=>document.activeElement.tagName),'H1');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'from');assert.deepEqual(errors,[]);assert.deepEqual(network,[]);console.log(`Toolya Next: ${count}/45 real Chromium layout checks, original assets, calculation, text export, print isolation and keyboard passed.`);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
