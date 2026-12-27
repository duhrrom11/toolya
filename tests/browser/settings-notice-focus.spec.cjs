// Keyboard focus between the settings dialog and the shared notice. Real pages, synthetic provider answers.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const forms=[
 {tool:'housemates',modal:'settingsModal',email:'auth-email',password:'auth-password',handler:'supabaseLogin',method:'signInWithPassword',notice:true},
 {tool:'plants',modal:'settingsModal',email:'auth-email',password:'auth-password',handler:'supabaseLogin',method:'signInWithPassword',notice:true},
 {tool:'baking',modal:'settings-modal',email:'auth-email',password:'auth-password',handler:'supabaseLogin',method:'signInWithPassword',notice:true},
 {tool:'loans',modal:'settingsModal',email:'auth-email',password:'auth-password',handler:'supabaseLogin',method:'signInWithPassword',notice:true},
 {tool:'parking',modal:'settingsModal',email:'auth-email',password:'auth-password',handler:'supabaseLogin',method:'signInWithPassword',notice:true},
 {tool:'moving',modal:'settingsModal',email:'loginEmail',password:'loginPassword',handler:'registerUser',method:'signUp',notice:true},
 {tool:'budget',modal:'settingsModal',email:'loginEmail',password:'loginPassword',handler:'registerUser',method:'signUp',notice:true},
 {tool:'car',modal:'settingsModal',email:'loginEmail',password:'loginPassword',handler:'registerUser',method:'signUp',notice:true},
 {tool:'meters',modal:'settingsModal',email:'loginEmail',password:'loginPassword',handler:'registerUser',method:'signUp',notice:true},
 {tool:'pet-health',modal:'settingsModal',email:'loginEmail',password:'loginPassword',handler:'registerUser',method:'signUp',notice:true},
 {tool:'moving',modal:'settingsModal',email:'loginEmail',password:'loginPassword',handler:'loginUser',method:'signInWithPassword',notice:false}
];
const openSettings=async(page,form)=>{
 const opener=page.locator('.ty-tool-hero-settings,.b3-settings-trigger').filter({visible:true}).first();
 await opener.focus();await opener.press('Enter');
 const password=page.locator('#'+form.password);
 await expect(page.locator('#'+form.modal)).toBeVisible();
 if(!await password.isVisible())await page.locator('#'+form.modal+' details').filter({has:password}).first().locator('summary').first().press('Enter');
 await expect(password).toBeVisible();
 return {opener,password};
};
const visibleFocus=page=>page.evaluate(()=>{const node=document.activeElement;return Boolean(node&&node!==document.body&&node.getClientRects().length&&!node.closest('[inert]'));});
for(const form of forms)test('i18n runtime catalogue: '+form.tool+' '+form.handler+' keeps keyboard focus in the notice and returns it to the settings button',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await isolated(page,true);
 await page.goto(origin+'/tools/'+form.tool+'/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isVerified())).toBe(true);
 await page.waitForLoadState('networkidle');
 const notice=page.getByRole('alertdialog',{name:'Toolya'}),ok=notice.getByRole('button',{name:'OK'});
 for(const [lang,key] of [['de','Enter'],['en','Escape'],['de','click']]){
  await page.locator('.ty-tool-language [data-tool-locale="'+lang+'"]').first().click();
  for(const outcome of ['reject','success']){
   const {opener,password}=await openSettings(page,form);
   await page.locator('#'+form.email).fill('fixture@example.invalid');await password.fill('fixture-password');
   await page.evaluate(({method,outcome})=>{window.toolyaAuth.get().auth[method]=async()=>outcome==='reject'?{data:null,error:{message:'SYNTHETIC'}}:{data:{session:null},error:null};},{method:form.method,outcome});
   const submit=page.locator('#'+form.modal+' [onclick^="'+form.handler+'("]').first();
   await submit.focus();await submit.press('Enter');
   if(outcome==='reject'||form.notice){
    await expect(notice).toBeVisible();
    await expect(ok).toBeFocused();
    await page.keyboard.press('Tab');await expect(ok).toBeFocused();
    await page.keyboard.press('Shift+Tab');await expect(ok).toBeFocused();
    if(key==='click')await ok.click();else await page.keyboard.press(key);
    await expect(notice).toBeHidden();
   }
   if(outcome==='reject'){
    // The form stays open below the notice; focus returns to the control that was used.
    await expect(submit).toBeFocused();
    await page.keyboard.press('Escape');
   }
   await expect(page.locator('#'+form.modal)).toBeHidden();
   await expect(opener).toBeFocused();
   expect(await visibleFocus(page)).toBe(true);
  }
 }
 expect(errors).toEqual([]);
});
test('i18n runtime catalogue: two queued notices keep the focus until the last one is closed',async({page})=>{
 await isolated(page,true);await page.goto(origin+'/tools/plants/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isVerified())).toBe(true);
 const {opener}=await openSettings(page,forms[1]);
 await page.evaluate(()=>{alert('Erster Hinweis');alert('Zweiter Hinweis');document.getElementById('settingsModal').classList.add('hidden');});
 const text=page.locator('#hl-alert-message'),ok=page.locator('.hl-alert-panel button');
 for(const message of ['Erster Hinweis','Zweiter Hinweis']){await expect(text).toHaveText(message);await expect(ok).toBeFocused();await page.keyboard.press('Enter');}
 await expect(text).toHaveCount(0);await expect(opener).toBeFocused();
 // Reopening afterwards must work as before, without a stale return target.
 await page.keyboard.press('Enter');await expect(page.locator('#settingsModal')).toBeVisible();
 await page.keyboard.press('Escape');await expect(opener).toBeFocused();
});
test('i18n runtime catalogue: a native dialog above the settings owns Escape and Tab',async({page})=>{
 await isolated(page,true);await page.goto(origin+'/tools/loans/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isVerified())).toBe(true);
 await openSettings(page,forms[3]);
 await page.evaluate(()=>{const d=document.createElement('dialog');d.id='native';d.innerHTML='<button>eins</button><button>zwei</button>';document.body.append(d);d.showModal();});
 const native=page.locator('#native'),settings=page.locator('#settingsModal');
 await expect(native.getByText('eins')).toBeFocused();
 await page.keyboard.press('Tab');await expect(native.getByText('zwei')).toBeFocused();
 await page.keyboard.press('Escape');await expect(native).toBeHidden();await expect(settings).toBeVisible();
 await page.keyboard.press('Escape');await expect(settings).toBeHidden();
});
