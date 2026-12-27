// The eight legacy settings forms use their own auth handlers in addition to
// the shared guest dialog. Exercise the original handlers and DOM without
// network or account writes. The shared guest dialog has its own UI tests.
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const tools=[
 ['baking',true,false],['car',false,true],['loans',true,true],
 ['meters',false,true],['moving',false,false],['parking',true,true],
 ['pet-health',false,true],['plants',true,false]
];
// One test and one annotation per handler: the runtime report accepts exactly one source-exact message per passing test.
for(const [tool,legacy,needsFailureGuard] of tools)for(const [index,handler] of (legacy?['supabaseRegister','supabaseLogin']:['registerUser','loginUser']).entries())test('i18n runtime catalogue: '+tool+' '+handler+' legacy account validation and rejected requests',async({page},testInfo)=>{
 const file='tools/'+tool+'/index.html',emptyDe='Bitte E-Mail und Passwort eingeben.',emptyEn='Please enter your email and password.';
 const {resolveStaticAlertLine}=await import('./runtime-alert-source.mjs');
 const line=resolveStaticAlertLine(readFileSync(resolve(__dirname,'../..',file),'utf8'),{file,handler,de:emptyDe,en:emptyEn});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await isolated(page,false);
 await page.goto(origin+'/tools/'+tool+'/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isGuest())).toBe(true);
 await expect(page.locator('#main-content')).toBeHidden();
 await page.evaluate(()=>{
  window.__authFixtureAttempts=[];
  const auth=window.toolyaAuth.get().auth;
  for(const method of ['signInWithPassword','signUp'])auth[method]=async args=>{
   window.__authFixtureAttempts.push({method,args});
   if(window.__authFixtureThrow)throw Error('SYNTHETIC_PROVIDER_DETAIL');
   return {data:null,error:{message:'SYNTHETIC_PROVIDER_DETAIL'}};
  };
 });
 const emailId=legacy?'auth-email':'loginEmail',passwordId=legacy?'auth-password':'loginPassword';
 const notice=page.getByRole('alertdialog',{name:'Toolya'});
 for(const lang of ['de','en','de']){
  await page.locator('.ty-tool-language [data-tool-locale="'+lang+'"]').first().click();
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  const count=await page.evaluate(()=>window.__authFixtureAttempts.length);
  await page.evaluate(({emailId,passwordId,handler})=>{
   document.getElementById(emailId).value='';
   document.getElementById(passwordId).value='';
   return window[handler]();
  },{emailId,passwordId,handler});
  await expect(notice.locator('#hl-alert-message')).toHaveText(lang==='en'?emptyEn:emptyDe);
  await notice.getByRole('button',{name:'OK'}).press('Enter');
  await expect(notice).toBeHidden();
  expect(await page.evaluate(()=>window.__authFixtureAttempts.length)).toBe(count);
  if(needsFailureGuard){
   for(const rejected of [false,true]){
    await page.evaluate(({emailId,passwordId,handler,rejected})=>{
     document.getElementById(emailId).value='fixture@example.invalid';
     document.getElementById(passwordId).value='fixture-password';
     window.__authFixtureThrow=rejected;
     return window[handler]();
    },{emailId,passwordId,handler,rejected});
    const de=index?'Anmeldung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen.':'Registrierung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen.';
    const en=index?'Sign-in failed. Check your entries and try again.':'Registration failed. Check your entries and try again.';
    await expect(notice.locator('#hl-alert-message')).toHaveText(lang==='en'?en:de);
    await notice.getByRole('button',{name:'OK'}).press('Enter');
    await expect(notice).toBeHidden();
    expect(await page.evaluate(()=>window.__authFixtureAttempts.at(-1))).toEqual({method:index?'signInWithPassword':'signUp',args:{email:'fixture@example.invalid',password:'fixture-password'}});
   }
   expect(await page.evaluate(()=>window.__authFixtureAttempts.length)).toBe(count+2);
  }
  await expect(page.locator('#main-content')).toBeHidden();
  expect(await page.evaluate(()=>({writes:window.__toolyaMock.writes,verified:window.toolyaGuestAccess.isVerified()}))).toEqual({writes:[],verified:false});
 }
 expect(errors).toEqual([]);
 testInfo.annotations.push({type:'toolya-runtime-message',description:JSON.stringify({file,handler,kind:'alert',line,de:emptyDe,en:emptyEn})});
});

test('guest car: acknowledging the original legacy account notice does not open sign-in',async({page})=>{
 await isolated(page,false);
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v1','no'));
 await page.goto(origin+'/tools/car/index.html?lang=en');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isGuest())).toBe(true);
 // Unified settings intentionally hide the obsolete input controls. Invoke
 // their real validation handlers, just as the other legacy catalogue specs do.
 for(const [handler,keyboard] of [['loginUser',true],['registerUser',false]]){
  await page.evaluate(handler=>{document.getElementById('loginEmail').value='';document.getElementById('loginPassword').value='';return window[handler]();},handler);
  const notice=page.getByRole('alertdialog',{name:'Toolya'});
  await expect(notice.locator('#hl-alert-message')).toHaveText('Please enter your email and password.');
  const ok=notice.getByRole('button',{name:'OK'});
  await expect(ok).toBeFocused();
  if(keyboard)await ok.press('Enter');else await ok.click();
  await expect(notice).toBeHidden();
  await expect(page.locator('.toolya-soft-auth-dialog')).toBeHidden();
  await expect(page.locator('#main-content')).toBeHidden();
 }
 // The real guest sign-in button still opens the genuine protected-account dialog.
 await page.locator('[data-toolya-guest-open-auth]').click();
 await expect(page.locator('.toolya-soft-auth-dialog')).toBeVisible();
 await expect(page.locator('#main-content')).toBeHidden();
 expect(await page.evaluate(()=>({writes:window.__toolyaMock.writes,signIn:window.__toolyaMock.signInCalls||0,signUp:window.__toolyaMock.signUpCalls||0,verified:window.toolyaGuestAccess.isVerified()}))).toEqual({writes:[],signIn:0,signUp:0,verified:false});
});
