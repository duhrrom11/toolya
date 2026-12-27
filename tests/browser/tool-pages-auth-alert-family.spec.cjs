// The legacy settings forms use their own auth handlers in addition to
// the shared guest dialog. Exercise the original handlers and DOM without
// network or account writes. The shared guest dialog has its own UI tests.
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const tools=[
 ['budget',false,true],
 ['car',false,true],
 ['loans',true,true],
 ['meters',false,true],
 ['parking',true,true],
 ['pet-health',false,true],
 ['baking',true,true],
 ['moving',false,true],
 ['plants',true,true],
 ['housemates',true,true,'Enter your email address and password.']
];
// One test and one annotation per handler: the runtime report accepts exactly one source-exact message per passing test.
for(const [tool,legacy,needsFailureGuard,emptyEn='Please enter your email and password.'] of tools)for(const [index,handler] of (legacy?['supabaseRegister','supabaseLogin']:['registerUser','loginUser']).entries())test('i18n runtime catalogue: '+tool+' '+handler+' legacy account validation and rejected requests',async({page},testInfo)=>{
 const file='tools/'+tool+'/index.html',emptyDe='Bitte E-Mail und Passwort eingeben.';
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

const signedIn={de:'Angemeldet. Dein Konto ist einsatzbereit.',en:'Signed in. Your account is ready.'};
const confirmation=en=>({de:'Anfrage verarbeitet. Falls eine Bestätigung erforderlich ist, prüfe dein E-Mail-Postfach und bestätige die Adresse. Melde dich danach an.',en});
const loggedIn={de:'Erfolgreich angemeldet!',en:'Signed in successfully!'};
// Named for the CI selection; without an annotation these tests never count as message evidence.
// `silent` sign-ins close the settings without a notice; `closes` lists the outcomes that close them.
const accountForms=[
 // Budget reports one registration outcome and leaves the password in place; only its missing exception handling changed.
 {tool:'budget',modal:'settingsModal',email:'loginEmail',password:'loginPassword',register:'registerUser',login:'loginUser',confirmation:{de:'Registrierung erfolgreich.',en:'Registration successful.'},session:{de:'Registrierung erfolgreich.',en:'Registration successful.'},silent:true,keepsPassword:true,closes:['register','login']},
 {tool:'housemates',modal:'settingsModal',email:'auth-email',password:'auth-password',register:'supabaseRegister',login:'supabaseLogin',confirmation:confirmation('Request processed. If confirmation is required, check your inbox and verify your email address, then sign in.'),session:signedIn,loggedIn,closes:['login']},
 {tool:'baking',modal:'settings-modal',email:'auth-email',password:'auth-password',register:'supabaseRegister',login:'supabaseLogin',confirmation:confirmation('Request processed. If confirmation is required, check your inbox, confirm your email address, then sign in.'),session:signedIn,loggedIn,closes:['login']},
 {tool:'moving',modal:'settingsModal',email:'loginEmail',password:'loginPassword',register:'registerUser',login:'loginUser',confirmation:confirmation('Request processed. If confirmation is required, check your inbox and confirm your email address. Then sign in.'),session:signedIn,silent:true,closes:['register','login']},
 {tool:'plants',modal:'settingsModal',email:'auth-email',password:'auth-password',register:'supabaseRegister',login:'supabaseLogin',confirmation:confirmation('Request processed. If confirmation is required, check your inbox, confirm your email address, then sign in.'),session:signedIn,loggedIn,closes:['login']},
];
for(const form of accountForms)test('i18n runtime catalogue: '+form.tool+' account handlers '+(form.keepsPassword?'catch failures':'clear the password')+', hide provider details and keep success and confirmation paths',async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await isolated(page,false);
 await page.goto(origin+'/tools/'+form.tool+'/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isGuest())).toBe(true);
 const notice=page.getByRole('alertdialog',{name:'Toolya'});
 const stored=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>key!=='toolya-locale-v1')));
 const before=await stored();
 const failed={
  register:{de:'Registrierung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen.',en:'Registration failed. Check your entries and try again.'},
  login:{de:'Anmeldung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen.',en:'Sign-in failed. Check your entries and try again.'}
 };
 const cases=[
  ['register','reject',failed.register],['register','throw',failed.register],['register','confirmation',form.confirmation],['register','session',form.session],
  ['login','reject',failed.login],['login','throw',failed.login],['login','session',form.loggedIn]
 ];
 for(const [action,outcome,message] of cases)for(const lang of ['de','en']){
  await page.locator('.ty-tool-language [data-tool-locale="'+lang+'"]').first().click();
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  // Only the provider answer is synthetic; no session is created in the fixture.
  const calls=await page.evaluate(async({handler,outcome,form,action})=>{
   const auth=window.toolyaAuth.get().auth;
   const calls=[];
   auth[action==='login'?'signInWithPassword':'signUp']=async args=>{
    calls.push(args);
    if(outcome==='throw')throw Error('SYNTHETIC_PROVIDER_DETAIL');
    if(outcome==='reject')return {data:null,error:{message:'SYNTHETIC_PROVIDER_DETAIL'}};
    return {data:{session:outcome==='session'?{user:{id:'fixture'}}:null},error:null};
   };
   document.getElementById(form.modal).classList.remove('hidden');
   document.getElementById(form.email).value='fixture@example.invalid';
   document.getElementById(form.password).value='fixture-password';
   await window[handler]();
   return calls;
  },{handler:form[action],outcome,form,action});
  expect(calls).toEqual([{email:'fixture@example.invalid',password:'fixture-password'}]);
  await expect(page.locator('#'+form.password)).toHaveValue(form.keepsPassword?'fixture-password':'');
  // Settings close only on the original success paths, never after a failure.
  const closes=!['reject','throw'].includes(outcome)&&form.closes.includes(action);
  expect(await page.evaluate(id=>document.getElementById(id).classList.contains('hidden'),form.modal)).toBe(closes);
  if(message){
   await expect(notice.locator('#hl-alert-message')).toHaveText(message[lang]);
   const ok=notice.getByRole('button',{name:'OK'});
   // Closing the settings returns focus to their opener; that existing success path is not changed here.
   if(!closes)await expect(ok).toBeFocused();
   await ok.press('Enter');
  }else expect(form.silent).toBe(true);
  await expect(notice).toBeHidden();
  await page.evaluate(id=>document.getElementById(id).classList.add('hidden'),form.modal);
  await expect(page.locator('#main-content')).toBeHidden();
  expect(await page.evaluate(()=>({writes:window.__toolyaMock.writes,signedIn:window.__toolyaMock.signedIn,verified:window.toolyaGuestAccess.isVerified()}))).toEqual({writes:[],signedIn:false,verified:false});
 }
 expect(await stored()).toEqual(before);
 expect(errors).toEqual([]);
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
