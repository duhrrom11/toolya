const {test,expect}=require('playwright/test');
const {readFile}=require('node:fs/promises');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});

// Shared backup protocol is used in both budget and car. Exercise the
// actual car handler and native confirmations without ever replacing data.
for(const lang of ['de','en'])test('car: all three backup confirmation cancellations are safe in '+lang,async({page})=>{
 const fixture={cars:[{id:1,name:'Original fictional vehicle',plate:'TEST',km:1000}],events:[],tires:[]};
 await isolated(page,true,true,fixture);
 await page.setViewportSize({width:320,height:800});
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await page.goto(origin+'/tools/car/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>toolyaCloudReady&&toolyaCloudController?.ready)).toBe(true);
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 const original=await page.evaluate(()=>getData());
 const incoming={cars:[{id:2,name:'Incoming fictional vehicle',plate:'NEW',km:2000}],events:[],tires:[]};
 const messages=lang==='en'?[
  'Import replaces existing cloud data. Download a backup first?',
  'Confirm that the cloud backup has been downloaded and stored safely.',
  'Have you checked the backup? Replace existing cloud data now?'
 ]:[
  'Import ersetzt vorhandene Cloud-Daten. Zuerst eine Sicherung herunterladen?',
  'Bitte bestätigen, dass die Cloud-Sicherung tatsächlich heruntergeladen und sicher gespeichert wurde.',
  'Sicherung kontrolliert? Vorhandene Cloud-Daten jetzt wirklich ersetzen?'
 ];
 for(const cancelAt of [1,2,3]){
  const dialogs=[],downloads=[];
  const onDialog=async dialog=>{dialogs.push({type:dialog.type(),message:dialog.message()});if(dialogs.length<cancelAt)await dialog.accept();else await dialog.dismiss();};
  const onDownload=download=>downloads.push(download);
  page.on('dialog',onDialog);page.on('download',onDownload);
  try{
   const result=await page.evaluate(async data=>{
    try{return {confirmed:await toolyaSafeCloudImport(data)};}
    catch(error){return {rejected:error.message};}
   },incoming);
   expect(result).toEqual(cancelAt===2?{rejected:'Cloud-Sicherung nicht bestätigt. Import abgebrochen.'}:{confirmed:false});
   expect(dialogs).toEqual(messages.slice(0,cancelAt).map(message=>({type:'confirm',message})));
   if(cancelAt===1)expect(downloads).toHaveLength(0);
   else{
    await expect.poll(()=>downloads.length).toBe(1);
    const download=downloads[0];
    expect(download.suggestedFilename()).toBe(lang==='en'?'toolya-cloud-before-import-vehicle-costs.json':'toolya-cloud-vor-import-autokosten.json');
    expect(await download.failure()).toBeNull();
    expect(JSON.parse(await readFile(await download.path(),'utf8'))).toEqual(original);
   }
   expect(await page.evaluate(()=>({data:getData(),writes:window.__toolyaMock.writes}))).toEqual({data:original,writes:[]});
  }finally{page.off('dialog',onDialog);page.off('download',onDownload);}
 }
});
