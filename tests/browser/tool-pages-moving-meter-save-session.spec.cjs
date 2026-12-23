const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',viewport:{width:390,height:900}});
const states={
 moving:{locations:[],boxes:[]},
 meters:{readings:[],tarifs:{}}
};
const data={
 moving:{locations:[{id:7,name:'Confirmed fixture',icon:'📦'}],boxes:[]},
 meters:{readings:[{id:7,type:'Strom',name:'Confirmed fixture',date:'2026-12-01',value:1}],tarifs:{}}
};
for(const tool of Object.keys(states))for(const lang of ['de','en']){
 test(tool+' '+lang+' original page save does not invalidate a previously started controller write',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
  await isolated(page,true,true,states[tool]);
  await page.goto(origin+'/tools/'+tool+'/index.html?lang='+lang);
  await expect.poll(()=>page.evaluate(tool=>tool==='moving'?movingCloudReady:metersCloudReady,tool)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await page.evaluate(({tool,payload})=>{
   const ctrl=tool==='moving'?movingCloudController:metersCloudController;
   const client=tool==='moving'?window.supabaseClient:supabaseClient;
   window.saveNotices=[];
   window.toolyaNotice=(kind,message)=>window.saveNotices.push([kind,message]);
   const original=client.rpc.bind(client);
   let delay=true;
   client.rpc=(...args)=>{
    const req=original(...args),header=req.setHeader.bind(req);
    if(args[0]==='toolya_save_snapshot'&&delay){
     delay=false;
     req.setHeader=async(...headers)=>{
      const result=await header(...headers);
      await new Promise(resolve=>{window.releaseOriginalSave=()=>{window.releaseOriginalSave=null;resolve();};});
      return result;
     };
    }
    return req;
   };
   window.originalResult=ctrl.replace(payload).then(()=>true,()=>false);
  },{tool,payload:data[tool]});
  await expect.poll(()=>page.evaluate(()=>typeof window.releaseOriginalSave==='function')).toBe(true);
  const state=()=>page.evaluate(tool=>{
   const c=tool==='moving'?movingCloudController:metersCloudController;
   return {ready:c.ready,revision:c.revision,notices:window.saveNotices,writes:window.__toolyaMock.writes.map(w=>w.p_data),snapshot:c.ready?c.snapshot():null};
  },tool);
  const busy=lang==='en'?'A save is already in progress. Please wait.':'Ein Speichervorgang läuft bereits. Bitte warte.';
  try{
   expect(await page.evaluate(data=>saveData(data),states[tool])).toBe(false);
   expect((await state()).notices).toEqual([['error',busy]]);
   expect((await state()).writes).toEqual([data[tool]]);
  }finally{await page.evaluate(()=>window.releaseOriginalSave?.());}
  expect(await page.evaluate(()=>window.originalResult)).toBe(true);
  expect((await state()).ready).toBe(true);
  expect((await state()).revision).toBe(2);
  expect((await state()).snapshot).toEqual(data[tool]);
  expect(await page.evaluate(data=>saveData(data),states[tool])).toBe(true);
  const after=await state();
  expect(after.revision).toBe(3);expect(after.writes).toEqual([data[tool],states[tool]]);
  expect(after.snapshot).toEqual(states[tool]);
  expect(after.notices.at(-1)).toEqual(['success',lang==='en'?'Saved to Toolya Cloud.':'In Toolya Cloud gespeichert.']);
 });
}
