const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',viewport:{width:390,height:900}});

const recipes=[{name:'Fixture cake',text:'200 g flour',factor:1,note:'',date:'2026-12-01'},{name:'Fixture bread',text:'300 g flour',factor:1,note:'',date:'2026-12-02'}];
const cases=[
 {tool:'baking',data:{recipes}},
 {tool:'loans',data:{items:[],inventory:[],contacts:[{id:7,name:'Existing contact',phone:''}]}},
 {tool:'parking',data:{sessions:[],activeEndTime:null}},
 {tool:'plants',data:{plants:[],inventory:[],seeds:[],beetSlots:Array(16).fill(null),monthWaterLiters:0,totalHarvestGrams:0,cisternMax:500,cisternCurrent:500}}
];

for(const {tool,data} of cases)for(const lang of ['de','en']){
 test(tool+' '+lang+' real controls reject overlapping save without invalidating confirmed first write',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,data);
  await page.goto(origin+'/tools/'+tool+'/index.html?lang='+lang);
  await expect.poll(()=>page.evaluate(tool=>tool==='baking'?bakingCloudReady:tool==='loans'?loansCloudReady:tool==='parking'?parkingCloudReady:plantsCloudReady,tool)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await page.evaluate(()=>{
   window.saveNotices=[];
   window.alert=()=>{};
   window.toolyaNotice=(kind,message)=>window.saveNotices.push([kind,message]);
   const original=supabaseClient.rpc.bind(supabaseClient);
   let delay=true;
   supabaseClient.rpc=(...args)=>{
    const request=original(...args),header=request.setHeader.bind(request);
    if(args[0]==='toolya_save_snapshot'&&delay){
     delay=false;
     request.setHeader=async(...headers)=>{
      const result=await header(...headers);
      await new Promise(resolve=>{window.releaseFirstSave=()=>{window.releaseFirstSave=null;resolve();};});
      return result;
     };
    }
    return request;
   };
  });
  const button=selector=>page.locator(selector);
  if(tool==='baking'){
   await button('#btn-tab-rezepte').click();
   await button('[onclick="deleteRecipe(0)"]').click();
  }else if(tool==='loans'){
   await button('#contactName').fill('Fixture contact');
   await button('[onclick="saveContact()"]').click();
  }else if(tool==='parking'){
   await button('[onclick="startTimer(30)"]').click();
  }else{
   await page.evaluate(()=>openSeedsModal());
   await button('#seedName').fill('Fixture seeds');
   await button('#seedYear').fill('2026');
   await button('[onclick="addSeedItem()"]').click();
  }
  await expect.poll(()=>page.evaluate(()=>typeof window.releaseFirstSave==='function')).toBe(true);
  const state=()=>page.evaluate(tool=>{
   const c=tool==='baking'?bakingCloudController:tool==='loans'?loansCloudController:tool==='parking'?parkingCloudController:plantsCloudController;
   return {ready:c.ready,revision:c.revision,notices:window.saveNotices,writes:window.__toolyaMock.writes.map(w=>w.p_data),snapshot:c.ready?c.snapshot():null,timer:tool==='parking'?activeEndTime:null};
  },tool);
  const before=await state();
  expect(before.writes).toHaveLength(1);
  expect(before.notices).toEqual([]);
  if(tool==='parking')expect(before.timer).toBeNull();
  try{
   if(tool==='baking'){
    await button('[onclick="deleteRecipe(1)"]').click();
   }else if(tool==='loans'){
    await button('[onclick="saveContact()"]').click();
   }else if(tool==='parking'){
    await button('[onclick="startTimer(60)"]').click();
   }else{
    await button('[onclick="addSeedItem()"]').click();
   }
   const busy=lang==='en'?'A save is already in progress. Please wait.':'Ein Speichervorgang läuft bereits. Bitte warte.';
   await expect.poll(async()=> (await state()).notices).toEqual([['error',busy]]);
   expect((await state()).writes).toHaveLength(1);
   if(tool==='parking')expect((await state()).timer).toBeNull();
  }finally{await page.evaluate(()=>window.releaseFirstSave?.());}
  const success=lang==='en'?'Saved to Toolya Cloud.':'In Toolya Cloud gespeichert.';
  await expect.poll(async()=> (await state()).notices.at(-1)).toEqual(['success',success]);
  const after=await state();
  expect(after.ready).toBe(true);
  expect(after.revision).toBe(2);
  expect(after.snapshot).toEqual(before.writes[0]);
  if(tool==='baking'){
   expect(after.snapshot.recipes).toEqual([recipes[1]]);
   await expect(button('#saved-recipes-list')).toContainText('Fixture bread');
   await expect(button('#saved-recipes-list')).not.toContainText('Fixture cake');
   const note=button('[data-recipe-note-input]');
   await note.fill('Fixture note');
   await note.press('Tab');
  }else if(tool==='loans'){
   expect(after.snapshot.contacts.map(c=>c.name)).toEqual(['Existing contact','Fixture contact']);
   await expect(button('#contactName')).toHaveValue('');
   await button('#contactName').fill('Fresh contact');
   await button('[onclick="saveContact()"]').click();
  }else if(tool==='parking'){
   expect(after.timer).toBe(after.snapshot.activeEndTime);
   await expect(button('#timerStatus')).toContainText(lang==='en'?'Parking time is running':'Parkzeit läuft');
   await button('[onclick="startTimer(60)"]').click();
  }else{
   expect(after.snapshot.seeds).toEqual([{name:'Fixture seeds',year:2026}]);
   await expect(button('#seedList')).toContainText('Fixture seeds');
   await button('#seedName').fill('Fresh seeds');
   await button('#seedYear').fill('2026');
   await button('[onclick="addSeedItem()"]').click();
  }
  await expect.poll(async()=> (await state()).revision).toBe(3);
  const final=await state();
  expect(final.ready).toBe(true);
  expect(final.writes).toHaveLength(2);
  expect(final.notices.filter(n=>n[0]==='success')).toEqual([['success',success],['success',success]]);
  expect(final.snapshot).toEqual(final.writes[1]);
  if(tool==='baking')expect(final.snapshot.recipes[0].note).toBe('Fixture note');
  if(tool==='loans')expect(final.snapshot.contacts.map(c=>c.name)).toEqual(['Existing contact','Fixture contact','Fresh contact']);
  if(tool==='parking'){expect(final.timer).toBe(final.snapshot.activeEndTime);expect(final.timer).toBeGreaterThan(after.timer);}
  if(tool==='plants')expect(final.snapshot.seeds.map(x=>x.name)).toEqual(['Fixture seeds','Fresh seeds']);
 });
}
