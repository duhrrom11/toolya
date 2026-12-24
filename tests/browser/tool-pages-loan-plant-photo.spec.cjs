const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',viewport:{width:390,height:900}});

const states={
 loans:{items:[],contacts:[{id:7,name:'Fixture contact',phone:''}],inventory:[{id:8,title:'Fixture tool',category:'Werkzeug',serial:'',gpsLink:''}]},
 plants:{plants:[{id:7,name:'Fixture fern',species:'Fern',location:'Room',interval:7,lastWatered:'2026-12-01',waterHistory:[],diary:[],harvestLog:[],galleryPhotos:[],photo:''}],inventory:[],seeds:[],beetSlots:Array(16).fill(null),monthWaterLiters:0,totalHarvestGrams:0,cisternMax:500,cisternCurrent:500}
};
for(const tool of Object.keys(states))for(const lang of ['de','en']){
 test(tool+' '+lang+' native photo callback cannot save across changed session or newer revision',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,states[tool]);
  await page.goto(origin+'/tools/'+tool+'/index.html?lang='+lang);
  await expect.poll(()=>page.evaluate(tool=>tool==='loans'?loansCloudReady:plantsCloudReady,tool)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  const png=await page.evaluate(tool=>{
   window.photoNotices=[];window.photoCompletions=0;window.alert=()=>{};
   window.toolyaNotice=(kind,message)=>window.photoNotices.push([kind,message]);
   const original=window.FileReader;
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
   // Observe the actual form handler completing; no replacement of the save implementation.
   const save=tool==='loans'?saveItem:addGalleryPhoto;
   const observed=async(...args)=>{try{return await save(...args);}finally{window.photoCompletions++;}};
   if(tool==='loans')saveItem=observed;else addGalleryPhoto=observed;
   const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;
   canvas.getContext('2d').fillRect(0,0,2,2);
   return canvas.toDataURL('image/png').split(',')[1];
  },tool);
  const img={name:'fixture-protected.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
  if(tool==='loans'){
   await page.locator('#itemInventorySelect').selectOption('Fixture tool');
   await page.locator('#itemPersonSelect').selectOption('Fixture contact');
   await page.locator('#itemDate').fill('2026-12-01');
  }else await page.evaluate(()=>openGalleryModal(7));
  const photo=page.locator(tool==='loans'?'#itemPhotoInput':'#newGalleryPhoto');
  const save=page.locator(tool==='loans'?'[onclick="saveItem()"]':'[onclick="addGalleryPhoto()"]');
  const state=()=>page.evaluate(tool=>{
   const c=tool==='loans'?loansCloudController:plantsCloudController;
   return {ready:c.ready,revision:c.revision,notices:window.photoNotices,writes:window.__toolyaMock.writes.map(w=>w.p_data),snapshot:c.ready?c.snapshot():null,completions:window.photoCompletions};
  },tool);
  const begin=async()=>{await photo.setInputFiles(img);await save.click();await expect.poll(()=>page.evaluate(()=>typeof window.finishFixturePhoto==='function')).toBe(true);};
  const finish=async count=>{await page.evaluate(()=>window.finishFixturePhoto());await expect.poll(async()=> (await state()).completions).toBe(count);};
  await begin();
  await page.evaluate(async tool=>{const c=tool==='loans'?loansCloudController:plantsCloudController;c.invalidate();await c.load();},tool);
  await finish(1);
  expect((await state()).writes).toHaveLength(0);
  expect((await state()).notices).toEqual([]);
  expect((await state()).snapshot).toEqual(states[tool]);
  expect(await photo.evaluate(el=>el.files[0]?.name)).toBe(img.name);
  await begin();
  await page.evaluate(async tool=>{const c=tool==='loans'?loansCloudController:plantsCloudController;await c.replace(c.snapshot());},tool);
  await finish(2);
  const stale=lang==='en'?'Cloud data changed. Please check and save again.':'Cloud-Datenstand geändert. Bitte prüfen und erneut speichern.';
  expect((await state()).notices).toEqual([['error',stale]]);
  expect((await state()).writes).toEqual([states[tool]]);
  expect(await photo.evaluate(el=>el.files[0]?.name)).toBe(img.name);
  await begin();await finish(3);
  const result=await state();
  expect(result.ready).toBe(true);expect(result.revision).toBe(3);
  expect(result.writes).toHaveLength(2);expect(result.snapshot).toEqual(result.writes[1]);
  expect(result.notices.at(-1)).toEqual(['success',lang==='en'?'Saved to Toolya Cloud.':'In Toolya Cloud gespeichert.']);
  if(tool==='loans'){
   expect(result.snapshot.items[0].title).toBe('Fixture tool');
   expect(result.snapshot.items[0].photo).toMatch(/^data:image\/jpeg;base64,/);
   await expect(page.locator('#itemsList')).toContainText('Fixture tool');
  }else{
   expect(result.snapshot.plants[0].id).toBe(7);
   expect(result.snapshot.plants[0].galleryPhotos).toHaveLength(1);
   expect(result.snapshot.plants[0].galleryPhotos[0]).toMatch(/^data:image\/jpeg;base64,/);
   await expect(page.locator('#galleryGrid img')).toHaveCount(1);
  }
  expect(await photo.evaluate(el=>el.files.length)).toBe(0);
 });
}
