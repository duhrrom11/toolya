// Account, receipt and Premium boundaries on the real budget page. Synthetic pass, account and cloud only.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';
const stored={entries:[{id:58,title:'Fixture receipt',date:'2026-10-04',price:5,entryType:'ausgabe',category:'Sonstiges',photos:[]}],budgets:{Sonstiges:12},goals:[]};
const open=async(page,lang='de')=>{
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await isolated(page,true,false,stored,{premium:'budget'});
 await page.goto(origin+'/tools/budget/index.html?lang='+lang);
 await expect.poll(()=>page.evaluate(()=>typeof toolyaCloudReady!=='undefined'&&toolyaCloudReady?toolyaCloudController.snapshot().entries.length:null)).toBe(1);
 await page.evaluate(photo=>{
  document.querySelector('#receiptTitle').value='Private draft';document.querySelector('#receiptDate').value='2026-11-15';
  document.querySelector('#receiptPrice').value='12.50';document.querySelector('#receiptLifespan').value='1';currentUploadedPhotos=[photo];
  window.__notices=[];window.toolyaNotice=(type,message)=>window.__notices.push([type,message]);
 },photo);
};
const draft=page=>page.evaluate(()=>({title:document.querySelector('#receiptTitle').value,price:document.querySelector('#receiptPrice').value,photos:[...currentUploadedPhotos]}));
const kept={title:'Private draft',price:'12.50',photos:[photo]};
// Holds the save until the test decides about its answer.
const holdSave=page=>page.evaluate(()=>{
 const original=window.supabaseClient.rpc.bind(window.supabaseClient);window.__saves=0;
 window.supabaseClient.rpc=(name,args)=>{
  if(name!=='toolya_save_snapshot')return original(name,args);
  const answer=original(name,args);
  return {async setHeader(...header){window.__saves++;const mode=await new Promise(resolve=>{window.__answer=resolve});
   if(mode==='throw')throw Error('SYNTHETIC_PROVIDER_DETAIL');
   if(mode==='reject')return {data:null,error:{code:'40001',message:'SYNTHETIC_PROVIDER_DETAIL'}};
   return answer.setHeader(...header);}};
 };
});
for(const outcome of ['reject','throw'])test('premium budget: an interrupted receipt save keeps the draft and existing bookings · '+outcome,async({page})=>{
 await open(page);await holdSave(page);
 await page.evaluate(()=>{window.__saving=saveReceipt()});
 await expect.poll(()=>page.evaluate(()=>window.__saves)).toBe(1);
 expect(await draft(page)).toEqual(kept);
 await page.evaluate(async outcome=>{window.__answer(outcome);await window.__saving},outcome);
 expect(await draft(page)).toEqual(kept);
 expect(await page.evaluate(()=>({writes:window.__toolyaMock.writes.length,ready:toolyaCloudReady,success:window.__notices.filter(([type])=>type==='success').length}))).toEqual({writes:0,ready:false,success:0});
 await expect(page.locator('#toolya-cloud-gate')).toBeVisible();
 await expect(page.locator('body')).not.toContainText('SYNTHETIC_PROVIDER_DETAIL');
 // Loading the cloud again shows the old bookings only; the kept draft can then be saved exactly once.
 await page.evaluate(async()=>{await toolyaCloudBoot('haushaltsbuch-kassenbon')});
 await expect.poll(()=>page.evaluate(()=>toolyaCloudReady)).toBe(true);
 expect(await page.evaluate(()=>toolyaCloudController.snapshot().entries.map(entry=>entry.title))).toEqual(['Fixture receipt']);
 expect(await draft(page)).toEqual(kept);
 await page.evaluate(()=>{window.__saving=saveReceipt()});
 await expect.poll(()=>page.evaluate(()=>window.__saves)).toBe(2);
 await page.evaluate(async()=>{window.__answer('save');await window.__saving});
 expect(await page.evaluate(()=>({writes:window.__toolyaMock.writes.length,entries:toolyaCloudController.snapshot().entries.map(entry=>entry.title).sort()}))).toEqual({writes:1,entries:['Fixture receipt','Private draft']});
 expect((await draft(page)).title).toBe('');
});
test('premium budget: a save finishing after an account switch neither confirms nor resets the draft',async({page})=>{
 await open(page);await holdSave(page);
 await page.evaluate(()=>{window.__saving=saveReceipt()});
 await expect.poll(()=>page.evaluate(()=>window.__saves)).toBe(1);
 await page.evaluate(async()=>{window.__toolyaMock.userId='ui-fixture-user-changed';window.__answer('late');await window.__saving});
 expect(await page.evaluate(()=>window.__notices.filter(([type])=>type==='success'))).toEqual([]);
 expect(await draft(page)).toEqual(kept);
 expect(await page.evaluate(()=>toolyaCloudReady)).toBe(false);
 await expect(page.locator('#toolya-cloud-gate')).toBeVisible();
});
for(const lang of ['de','en'])test('premium budget: failed sign-out keeps pass, bookings and draft, a confirmed sign-out locks the page · '+lang,async({page})=>{
 await open(page,lang);
 const snapshot=()=>page.evaluate(()=>JSON.stringify(toolyaCloudController.snapshot()));
 const before=await snapshot();
 await page.evaluate(async()=>{window.toolyaAuth.get().auth.signOut=async()=>({error:{message:'SYNTHETIC_PROVIDER_DETAIL'}});window.__out=logoutUser();await window.__out});
 const notice=page.getByRole('alertdialog',{name:'Toolya'});
 await expect(notice.locator('#hl-alert-message')).toHaveText(lang==='en'?'Sign-out failed. Try again.':'Abmeldung fehlgeschlagen. Bitte versuche es erneut.');
 await notice.getByRole('button',{name:'OK'}).press('Enter');
 expect(await snapshot()).toBe(before);expect(await draft(page)).toEqual(kept);
 expect(await page.evaluate(()=>({ready:toolyaCloudReady,verified:window.toolyaGuestAccess.isVerified(),writes:window.__toolyaMock.writes.length}))).toEqual({ready:true,verified:true,writes:0});
 // The confirmed sign-out sends the event; the page reloads into its gate instead of showing old bookings.
 const reloaded=page.waitForEvent('load');
 await page.evaluate(()=>{const mock=window.__toolyaMock;window.toolyaAuth.get().auth.signOut=async()=>{mock.signedIn=false;for(const listener of mock.authListeners)listener('SIGNED_OUT',null);return {error:null}};void logoutUser().catch(()=>{});});
 await reloaded;
});
