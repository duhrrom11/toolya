const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',viewport:{width:390,height:900}});

const empty={parking:{sessions:[],activeEndTime:null},'pet-health':{pets:[],events:[],meds:[]}};
for(const tool of Object.keys(empty))for(const lang of ['de','en']){
 test(tool+' '+lang+' native GPS/photo completion cannot save across a changed session or revision',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,empty[tool]);
  await page.goto(origin+'/tools/'+tool+'/index.html?lang='+lang);
  await expect.poll(()=>page.evaluate(tool=>tool==='parking'?parkingCloudReady:petCloudReady,tool)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  const png=await page.evaluate(()=>{
   window.photoNotices=[];window.alert=()=>{};
   window.toolyaNotice=(kind,message)=>window.photoNotices.push([kind,message]);
   const original=window.FileReader;
   // Read real synthetic PNG bytes and delay delivery of the native load event only.
   window.FileReader=class extends original{
    readAsDataURL(file,...args){
     if(file.name==='fixture-protected.png'){
      const deliver=this.onload;
      this.onload=event=>{
       window.finishFixturePhoto=()=>{window.finishFixturePhoto=null;deliver.call(this,event);};
      };
     }
     return super.readAsDataURL(file,...args);
    }
   };
   // Never request a real physical location.
   Object.defineProperty(navigator.geolocation,'getCurrentPosition',{configurable:true,value:ok=>{
    window.finishFixtureGps=()=>{window.finishFixtureGps=null;ok({coords:{latitude:0,longitude:0}});};
   }});
   const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;
   canvas.getContext('2d').fillRect(0,0,2,2);
   return canvas.toDataURL('image/png').split(',')[1];
  });
  const image={name:'fixture-protected.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
  const save=page.locator(tool==='parking'?'#saveParkingGpsBtn':'[onclick="savePet()"]');
  const field=page.locator(tool==='parking'?'#parkDesc':'#petName');
  const photo=page.locator(tool==='parking'?'#parkPhotoInput':'#petPhotoInput');
  const state=()=>page.evaluate(tool=>{
   const c=tool==='parking'?parkingCloudController:petCloudController;
   return {ready:c.ready,revision:c.revision,notices:window.photoNotices,writes:window.__toolyaMock.writes.map(w=>w.p_data),snapshot:c.ready?c.snapshot():null};
  },tool);
  const waitCallback=name=>expect.poll(()=>page.evaluate(name=>typeof window[name]==='function',name)).toBe(true);
  const release=name=>page.evaluate(name=>window[name](),name);
  await field.fill('Obsolete fixture');
  await photo.setInputFiles(image);
  await save.click();
  const gate=tool==='parking'?'finishFixtureGps':'finishFixturePhoto';
  await waitCallback(gate);
  await page.evaluate(async tool=>{const c=tool==='parking'?parkingCloudController:petCloudController;c.invalidate();await c.load();},tool);
  await release(gate);
  await expect(save).toBeEnabled();
  expect((await state()).writes).toHaveLength(0);
  expect((await state()).snapshot).toEqual(empty[tool]);
  expect((await state()).notices).toEqual([]);
  await expect(field).toHaveValue('Obsolete fixture');
  // A second acquired record is also stale if an unrelated confirmed write advances the revision.
  await save.click();
  await waitCallback(gate);
  await page.evaluate(async tool=>{const c=tool==='parking'?parkingCloudController:petCloudController;await c.replace(c.snapshot());},tool);
  await release(gate);
  await expect(save).toBeEnabled();
  const stale=lang==='en'?'Cloud data changed. Please check and save again.':'Cloud-Datenstand geändert. Bitte prüfen und erneut speichern.';
  expect((await state()).notices).toEqual([['error',stale]]);
  expect((await state()).writes).toEqual([empty[tool]]);
  await expect(field).toHaveValue('Obsolete fixture');
  // Fresh click, fresh capture, real image decoding and a confirmed write.
  await field.fill('Fresh fixture');
  await save.click();await waitCallback(gate);await release(gate);
  if(tool==='parking'){await waitCallback('finishFixturePhoto');await release('finishFixturePhoto');}
  await expect(save).toBeEnabled();
  await expect.poll(async()=> (await state()).revision).toBe(3);
  const result=await state();
  expect(result.writes).toHaveLength(2);
  expect(result.notices.at(-1)).toEqual(['success',lang==='en'?'Saved to Toolya Cloud.':'In Toolya Cloud gespeichert.']);
  expect(result.snapshot).toEqual(result.writes[1]);
  const item=tool==='parking'?result.snapshot.sessions[0]:result.snapshot.pets[0];
  expect(tool==='parking'?item.desc:item.name).toBe('Fresh fixture');
  expect(item.photo).toMatch(/^data:image\/(?:png|jpeg);base64,/);
  if(tool==='parking')expect(item.gps).toEqual({lat:0,lng:0});
  await expect(page.locator(tool==='parking'?'#parkingList':'#petsList')).toContainText('Fresh fixture');
 });
}
