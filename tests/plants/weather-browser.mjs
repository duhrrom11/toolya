import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
try{
 for(const locale of ['de','en']){
 const page=await browser.newPage({viewport:{width:locale==='de'?320:1440,height:900}});
 await page.addInitScript(locale=>{window.__toolyaUILocale=locale;window.calls=[];window.locationCalls=0;Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(ok,fail){window.locationCalls++;if(window.deny)fail();else ok({coords:{latitude:49.12345,longitude:6.54321}});}}});window.toolyaGardenCloud={weather:async(a,b)=>{window.calls.push([a,b]);if(window.failWeather)throw Error();return {rain:8,temperature:-2,maximum:32,from:'2026-01-01T00:00:00Z',to:'2026-01-02T00:00:00Z'};}};},locale);
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://garden.invalid')return r.abort();if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<main id="garden-v2"></main><script type="module" src="/garden-ui.mjs"></script>'});if(!/^\/(garden-(ui|core|catalogue)|indoor-profiles)\.mjs$/.test(u.pathname))return r.abort();return r.fulfill({contentType:'text/javascript',body:await readFile(new URL('../../tools/plants'+u.pathname,import.meta.url))});});
 await page.goto('https://garden.invalid/');const weather=page.locator('#plants-weather');await weather.locator(':scope > summary').click();
 assert.equal(await weather.getByRole('link',{name:locale==='de'?'Datenschutz zur Wettervorhersage':'Weather forecast privacy notice'}).getAttribute('href'),(locale==='de'?'/privacy.html':'/en/privacy.html')+'#plants-weather-privacy');
 assert.deepEqual(await page.evaluate(()=>[window.locationCalls,window.calls.length]),[0,0]);
 const locate=weather.getByRole('button',{name:locale==='de'?'Standort verwenden & Wetter abrufen':'Use location & fetch weather'});
 await page.evaluate(()=>window.deny=true);await locate.click();await weather.getByRole('status').getByText(/nicht freigegeben|denied/).waitFor();
 await page.evaluate(()=>window.deny=false);await locate.click();await weather.getByRole('status').getByText(/übernommen|copied/).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.calls),[[49.12,6.54]]);
 assert.deepEqual(await weather.locator('.plants-weather-tile dd').allTextContents(),['-2 °C','32 °C','8 mm']);
 assert.equal(await weather.locator('.plants-weather-alerts li').count(),3);
 await weather.getByRole('button',{name:locale==='de'?'Zur Pflege für draußen':'Open outdoor care'}).click();
 const care=page.locator('details').filter({has:page.locator('summary',{hasText:locale==='de'?'Individuelle Pflanzenpflege':'Individual plant care'})});
 assert.equal(await care.getByLabel(locale==='de'?'Standort':'Location',{exact:true}).inputValue(),'outdoor');
 await care.getByRole('button',{name:locale==='de'?'Empfehlung berechnen':'Calculate advice'}).click();
 const dialog=page.getByRole('dialog');await dialog.waitFor();
 const output=await dialog.innerText();assert.match(output,/Frost|frost/);assert.match(output,/Hitzestress|heat stress/);assert.match(output,/Regen abwarten|Wait for rain/);
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await weather.locator('.plants-weather-manual summary').click();
 await weather.getByLabel(locale==='de'?'Breitengrad (gerundet)':'Latitude (rounded)').fill('91');
 await weather.getByRole('button',{name:locale==='de'?'Wetter abrufen':'Fetch weather',exact:true}).click();
 await weather.getByRole('status').getByText(/Ungültige Koordinaten|Invalid coordinates/).waitFor();
 assert.equal(await page.evaluate(()=>window.calls.length),1);
 await page.evaluate(()=>window.failWeather=true);await locate.click();await weather.getByRole('status').getByText(/nicht verfügbar|unavailable/).waitFor();assert.equal(await care.getByLabel(locale==='de'?'Höchsttemperatur (°C)':'Maximum temperature (°C)').inputValue(),'32');
 console.log('WEATHER_BROWSER_OK',locale);
 await page.close();
 }
}finally{await browser.close();}
