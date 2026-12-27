// Original sign-out handlers with a synthetic provider answer. No network, account or database.
const {test,expect}=require('playwright/test');
const {origin,isolated,isolatedEstate}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const failed={de:'Abmeldung fehlgeschlagen. Bitte versuche es erneut.',en:'Sign-out failed. Try again.'};
const signedOut={de:'Abgemeldet.',en:'Signed out.'};
const tools=[['baking','supabaseLogout',signedOut],['budget','logoutUser'],['car','logoutUser'],['housemates','supabaseLogout',signedOut],['loans','supabaseLogout',signedOut],
 ['meters','logoutUser'],['moving','logoutUser'],['parking','supabaseLogout',signedOut],['pet-health','logoutUser'],['plants','supabaseLogout',signedOut]];
const answer=outcome=>{
 window.__signOutCalls=0;
 window.toolyaAuth.get().auth.signOut=async()=>{
  window.__signOutCalls++;
  if(outcome==='throw')throw Error('SYNTHETIC_PROVIDER_DETAIL');
  if(outcome==='reject')return {error:{message:'SYNTHETIC_PROVIDER_DETAIL'}};
  window.__toolyaMock.signedIn=false;return {error:null};
 };
};
for(const [tool,handler,success] of tools)test('i18n runtime catalogue: '+tool+' sign-out reports failures, keeps local data and works on retry',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await isolated(page,true);
 await page.goto(origin+'/tools/'+tool+'/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isVerified())).toBe(true);
 await page.evaluate(()=>localStorage.setItem('synthetic-local-draft','unchanged'));
 // Initial cloud/bootstrap work is not part of the sign-out result.
 await page.waitForLoadState('networkidle');
 const state=()=>page.evaluate(()=>({local:Object.fromEntries(Object.entries(localStorage).filter(([key])=>key!=='toolya-locale-v1')),writes:window.__toolyaMock.writes.length,signedIn:window.__toolyaMock.signedIn,verified:window.toolyaGuestAccess.isVerified()}));
 const notice=page.getByRole('alertdialog',{name:'Toolya'});
 for(const lang of ['de','en'])for(const outcome of ['reject','throw']){
  await page.locator('.ty-tool-language [data-tool-locale="'+lang+'"]').first().click();
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  const before=await state();
  await page.evaluate(answer,outcome);
  await page.evaluate(name=>window[name](),handler);
  await expect(notice.locator('#hl-alert-message')).toHaveText(failed[lang]);
  await notice.getByRole('button',{name:'OK'}).press('Enter');
  await expect(notice).toBeHidden();
  expect(await page.evaluate(()=>window.__signOutCalls)).toBe(1);
  expect(await state()).toEqual(before);
  await expect(page.locator('body')).not.toContainText('SYNTHETIC_PROVIDER_DETAIL');
 }
 // Same page, next attempt succeeds.
 const before=await state();
 await page.evaluate(answer,'success');
 await page.evaluate(name=>window[name](),handler);
 if(success){await expect(notice.locator('#hl-alert-message')).toHaveText(success.en);await notice.getByRole('button',{name:'OK'}).press('Enter');}
 await expect(notice).toBeHidden();
 expect(await state()).toEqual({...before,signedIn:false});
 expect(errors).toEqual([]);
});
test('i18n runtime catalogue: estate sign-out closes the vault first, reports failures and works on retry',async({page})=>{
 await isolatedEstate(page,false);
 await page.goto(origin+'/tools/estate/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>Boolean(window.toolyaAuth?.get()&&document.getElementById('logout').onclick))).toBe(true);
 await page.evaluate(()=>{window.__toolyaMock={};document.getElementById('logout').hidden=false;document.getElementById('owner-app').hidden=false;document.getElementById('account-label').textContent='owner@example.invalid';});
 for(const outcome of ['reject','throw']){
  await page.evaluate(answer,outcome);
  await page.locator('#logout').click();
  await expect(page.locator('#message')).toHaveText(failed.de);
  await expect(page.locator('#owner-app')).toBeHidden();
  await expect(page.locator('#logout')).toBeVisible();
  await expect(page.locator('#account-label')).toHaveText('owner@example.invalid');
 }
 await page.evaluate(answer,'success');
 await page.locator('#logout').click();
 await expect(page.locator('#logout')).toBeHidden();
 await expect(page.locator('#account-label')).toBeEmpty();
});
