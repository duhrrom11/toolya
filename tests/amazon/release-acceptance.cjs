// Isolated acceptance: local HTML, synthetic Supabase client, no production requests or writes.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=process.cwd(),server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!p.startsWith(root+'/'))return res.writeHead(403).end();try{res.setHeader('content-type',/\.m?js$/.test(p)?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.webp')?'image/webp':p.endsWith('.png')?'image/png':'text/html');res.end(fs.readFileSync(p))}catch{res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const origin='http://127.0.0.1:'+server.address().port,context=await browser.newContext({viewport:{width:375,height:812}});
  await context.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin)&&url.endsWith('/assets/vendor/supabase-2.119.2.js'))return route.fulfill({body:'',contentType:'text/javascript'});return url.startsWith(origin)?route.continue():route.fulfill({body:'',contentType:'text/javascript'});});
  await context.addInitScript(()=>{
   const user={id:'offline-user',email:'offline@example.invalid'};let loggedIn=sessionStorage.getItem('offline-auth')==='1';window.__authCalls=[];
   const rows=[{user_id:'11111111-1111-4111-8111-111111111111',display_name:'Ada Muster',country:'Schweiz',city:'Zürich',bio:'Bücher und Garten',interests:['Bücher'],lists:[{name:'Meine Wünsche',url:'https://www.amazon.de/hz/wishlist/ls/ABC123?tag=duhrrom-21',occasion:'Geburtstag'}]}];
   const db={auth:{getUser:async()=>({data:{user:loggedIn?user:null}}),onAuthStateChange:callback=>{queueMicrotask(()=>callback('INITIAL_SESSION',null));return {data:{subscription:{unsubscribe(){}}}}},signInWithPassword:async()=>{loggedIn=true;sessionStorage.setItem('offline-auth','1');window.__authCalls.push('login');return {data:{user,session:{user,access_token:'offline-token'}},error:null}},signUp:async()=>{window.__authCalls.push('signup');return {data:{session:null},error:null}},signOut:async()=>{loggedIn=false;sessionStorage.removeItem('offline-auth');window.__authCalls.push('logout');return {error:null}}},rpc:async(name)=>({data:name==='wishlist_profile_filters'?{countries:['Schweiz'],interests:['Bücher'],occasions:['Geburtstag']}:rows,error:null}),from:table=>{let q;q=new Proxy({}, {get(_t,k){if(k==='then')return resolve=>Promise.resolve({data:table==='wishlist_directory'?rows:table==='wishlist_amazon_publication_products'?[{publication_id:'offline-list',title:'Beispielprodukt',description:'Produktbeschreibung',image_url:'https://m.media-amazon.com/fixture.jpg',product_url:'https://www.amazon.de/dp/B012345678'}]:[],count:table==='wishlist_directory'?rows.length:0,error:null}).then(resolve);if(k==='maybeSingle')return ()=>Promise.resolve({data:null,error:null});return ()=>q}});return q}};
   window.__publicClientCount=0;
   window.supabase={createClient:(_url,_key,options)=>{
    if(options?.accessToken){
     window.__publicClientCount++;
     return {from:db.from,rpc:db.rpc,get auth(){throw Error('Public client must not access account auth')}};
    }
    return db;
   }};
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/tools/wishes/public.html');await page.locator('#toolyaAuthRequired').waitFor({state:'visible'});
  assert.equal(await page.locator('#homeNewWish,#homeNewList,#createList').count(),0);
  assert.equal(await page.locator('#search').count(),1);assert.equal(await page.locator('#profile a[href*="wishes=add"]').count(),1);assert.doesNotMatch(fs.readFileSync('tools/wishes/public-amazon.mjs','utf8'),/renderIdeas|rankProducts|amazonSearchUrl/,'removed Amazon recommendations must stay removed');
  assert.equal(await page.locator('#countryFilter').count(),1);
  assert.equal(await page.locator('#bio,#interests,#interestFilter').count(),0,'old biography and interest controls removed');
  assert.equal(await page.locator('#wishPublicTrack .wish-public-card').count(),0,'guest cannot load published profiles before sign-in');
  assert.equal(await page.evaluate(()=>window.__publicClientCount),1,'public directory uses independent lock-free read client');
  assert.equal(await page.locator('#settingsModal details[data-settings-section="account"]').count(),1,'no duplicate account accordion even before platform initializes');
  assert.equal(await page.locator('#results .profile-card').count(),0);
  assert.equal(await page.locator('#favorites').isVisible(),false,'saved favorites stay hidden until sign-in');
  assert.equal(await page.locator('#wishCreateSection .wish-creation-tile').count(),3,'three creation cards');
  // Wishlist remains the only gift-themed role; header and Ko-fi share the selected outfit atlas.
  const outfitManifest='assets/toolya/optimized/outfits-q85.json';
  const expectedAtlas=fs.existsSync(outfitManifest)?'/'+JSON.parse(fs.readFileSync(outfitManifest,'utf8')).output:'/assets/toolya/outfits.webp';
  const verifyOutfit=async character=>{
   await page.waitForFunction(({character,expectedAtlas})=>{
    const hero=document.querySelector('.ty-tool-hero');
    const headerFrame=hero?.querySelector(':scope>.ty-tool-hero-inner>.ty-sprite-wrap>.ty-frame');
    const kofiFrame=document.querySelector('.ty-kofi-action>.ty-sprite-wrap>.ty-frame');
    const expected=character==='purple'?100/7:0;
    return hero?.dataset.character===character&&[headerFrame,kofiFrame].every(frame=>
     frame&&!frame.hidden&&frame.style.backgroundImage.includes(expectedAtlas)&&
     Math.abs(parseFloat(frame.style.getPropertyValue('--ty-a'))-expected)<.01&&
     parseFloat(frame.style.getPropertyValue('--ty-y'))===0);
   },{character,expectedAtlas});
   assert((await page.locator('.ty-tool-hero-mascot').getAttribute('src')).startsWith('data:image/gif;'),
    'the header avatar must not load a hard-coded gift image');
   assert((await page.locator('.ty-kofi-button-mascot').getAttribute('src')).startsWith('data:image/gif;'),
    'the support avatar must not load a hard-coded gift image');
  };
  await verifyOutfit('turquoise');
  // Wishlist must use the same shared Toolya settings surface, not a minimal fallback.
  assert.equal(await page.locator('#toolya-display-settings').count(),0,'no standalone fallback settings');
  await page.locator('.ty-tool-hero-actions #userInfo').click();
  assert.equal(await page.locator('#settingsModal').isVisible(),true,'real Wishlist settings open');
  assert.equal(await page.locator('#accountSettings > summary').textContent(),'Toolya-Konto');
  assert.equal(await page.locator('#wishlistBackupSettings > summary').textContent(),'Datensicherung');
  assert.equal(await page.locator('#settingsModal .toolya-preferences').count(),0);
  assert.equal(await page.locator('#settingsModal details.toolya-appearance > summary').textContent(),'Darstellung');
  assert.equal(await page.locator('#settingsModal details.toolya-appearance').evaluate(e=>e.open),false,'appearance section collapsed by default');
  assert.equal(await page.locator('#settingsModal .ty-settings-kofi-button').count(),1,'Ko-fi at end of settings');
  assert.equal(await page.locator('#settingsModal .ty-settings-kofi-button').getAttribute('href'),'https://ko-fi.com/toolya');
  assert.equal(await page.locator('#signedOutControls').isVisible(),true);
  // Language changes must translate the same open account dialog without replacing its auth state.
  assert.equal(await page.locator('#userInfo').textContent(),'Nicht angemeldet');
  const beforeAccount=await page.evaluate(()=>window.toolyaAccountState);
  await page.evaluate(()=>document.querySelector('[data-wishes-locale="en"]').click());
  await page.waitForFunction(()=>document.querySelector('#cloudStatus')?.textContent==='Not signed in');
  assert.equal(await page.locator('#settingsTitle').textContent(),'⚙️ Settings');
  assert.equal(await page.locator('#accountSettings > summary').textContent(),'Toolya account');
  assert.equal(await page.locator('#settingsModal details.toolya-appearance > summary').textContent(),'Appearance');
  assert.equal(await page.locator('#loginEmail').getAttribute('placeholder'),'Email address');
  assert.equal(await page.locator('#signedOutControls').isVisible(),true);
  assert.deepEqual(await page.evaluate(()=>window.toolyaAccountState),beforeAccount);
  assert.equal(await page.locator('#userInfo').textContent(),'Not signed in');
  await page.evaluate(()=>document.querySelector('[data-wishes-locale="de"]').click());
  await page.waitForFunction(()=>document.querySelector('#cloudStatus')?.textContent==='Nicht angemeldet');
  assert.equal(await page.locator('#settingsTitle').textContent(),'⚙️ Einstellungen');

  await page.locator('#forgotPassword').click();
  assert.match(await page.locator('#loginMessage').textContent(),/E-Mail-Adresse/);
  await page.locator('#loginEmail').fill('offline@example.invalid');
  await page.locator('#loginPassword').fill('offline-password');
  await page.locator('#loginSubmit').click();
  await page.waitForFunction(()=>!!window.toolyaAccountState?.user);
  assert.equal(await page.locator('#settingsModal').isVisible(),false,'shared login closes settings');
  assert.equal(await page.locator('#userInfo').textContent(),'Angemeldet');
  await page.locator('#userInfo').click();
  assert.equal(await page.locator('#signedOutControls').isVisible(),false,'account panel responds to sign-in');
  assert.equal(await page.locator('#logoutUser').isVisible(),true);
  await page.locator('#logoutUser').click();
  await page.waitForFunction(()=>document.querySelector('#cloudStatus')?.textContent?.includes('Nicht angemeldet'));
  assert.equal(await page.locator('#profileForm').count(),0);
  assert.equal(await page.locator('#wishPublicTrack .wish-public-card').count(),0,'guest cannot reload published profiles after logout');
  await page.locator('details.toolya-appearance summary').click();
  await page.getByLabel('Farbschema',{exact:true}).waitFor({state:'visible'});
  await page.locator('#cancelSettingsBtn').click();
  assert.equal(await page.locator('#settingsModal').isVisible(),false,'close button works');
  await page.locator('#settingsBtn').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#settingsModal').isVisible(),false,'native Escape closes settings');

  for(const character of ['turquoise','purple']){
   await page.evaluate(character=>{
    const key='helferlein-toolya-preferences-v1';
    const preferences=JSON.parse(localStorage.getItem(key)||'{}');
    localStorage.setItem(key,JSON.stringify({...preferences,character}));
    window.dispatchEvent(new StorageEvent('storage',{key}));
   },character);
   await verifyOutfit(character);
  }
  await page.waitForFunction(()=>window.toolyaGuestAccess?.isGuest());
  for(const character of ['turquoise','purple']){
   await page.evaluate(character=>{const key='helferlein-toolya-preferences-v1';localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||'{}'),character}));},character);
   await page.locator('#toolyaAuthStart').click();
   const gate=page.locator('.toolya-soft-auth-dialog');
   await gate.waitFor({state:'visible'});
   assert.match(await gate.locator('img').getAttribute('src'),new RegExp('_'+character+'_'));
   await page.waitForFunction(()=>{const img=document.querySelector('.toolya-soft-auth-dialog img');return img?.complete&&img.naturalWidth>0;});
   assert.equal(await page.locator('#results .profile-card').count(),0,'guest cannot initiate protected search');
   await gate.locator('[data-browse]').click();
   await gate.waitFor({state:'hidden'});
  }
  await page.locator('#toolyaAuthStart').click();
  await page.locator('#toolya-soft-email').fill('offline@example.invalid');
  await page.locator('#toolya-soft-password').fill('offline-password');
  await page.locator('.toolya-soft-auth-dialog [data-login]').click();
  await page.waitForFunction(()=>window.toolyaGuestAccess?.isVerified());
  await page.locator('#search').fill('Ada');await page.locator('#results .profile-card').waitFor();
  assert.equal(await page.locator('#results .profile-card').count(),1);
  await page.locator('#resetFilters').click();await page.locator('#wishPublicTrack .wish-public-card').waitFor();
  assert.equal(await page.locator('#profile input[type=checkbox]').count(),0);
  assert.equal(await page.locator('#amazonDiscovery,#mainAmazonSearch').count(),0);
  for(const width of [320,375,768,1440]){await page.setViewportSize({width,height:900});const dims=await page.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(dims.s<=dims.w+1,'Public wishlist overflow '+JSON.stringify(dims));const account=page.locator('.ty-tool-hero-actions #userInfo');assert.equal(await account.isVisible(),true);const b=await account.boundingBox();assert.ok(b.x>=0&&b.x+b.width<=width+1);fs.mkdirSync('test-results',{recursive:true});await page.locator('.ty-tool-hero').screenshot({path:`test-results/wishlist-header-${width}.png`});await account.click();const backup=page.locator('#wishlistBackupSettings');if(await backup.evaluate(e=>e.open))await backup.locator('summary').click();await backup.locator('summary').click();await backup.locator('.ty-unified-settings-content').waitFor({state:'visible'});assert.equal(await backup.evaluate(e=>e.open),true,'backup opens at '+width);await page.locator('#settingsModal').screenshot({path:`test-results/wishlist-settings-${width}.png`});await page.locator('#cancelSettingsBtn').click();}
  assert.equal(await page.locator('#email,#password,#login,#signup,#logoutPublic').count(),0);
  assert.equal(await page.locator('#loginEmail,#loginPassword,#loginSubmit,#registerUser,#logoutUser').count(),5);
  assert.equal(await page.locator('#profileForm').count(),0);
  await page.locator('#settingsBtn').click();
  const guide=page.getByRole('link',{name:'Wunschlisten-Anleitung',exact:true});
  const help=page.locator('details[data-settings-section="help"]');if(!(await help.evaluate(e=>e.open)))await help.locator('summary').click();
  await guide.waitFor({state:'visible'});
  await guide.click();
  await page.waitForURL(origin+'/amazon-wunschliste-veroeffentlichen/');
  await page.locator('#link-kopieren').waitFor();
  assert.equal(await page.locator('a[href="/tools/wishes/public.html#wishCreateSection"]').count(),1);
  assert.deepEqual(errors,[],'no JavaScript exceptions');
  console.log('PASS Amazon-only public UI, safe image integration, mobile widths, auth controls; no production data');

  // Real, locally vendored Supabase SDK against intercepted HTTP only.
  // A separate tab holds the old SDK's Web Lock indefinitely: this reproduces
  // the blocked startup case without creating users or touching production.
  const real=await browser.newContext({viewport:{width:375,height:812},serviceWorkers:'block'});
  real.setDefaultTimeout(15000);
  const owner={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'sdk-fixture@example.invalid',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-01-01T00:00:00Z',is_anonymous:false};
  const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const token=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:owner.id,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.'+Buffer.from('offline-fixture').toString('base64url');
  const fixtureSession={access_token:token,refresh_token:'offline-refresh-token',token_type:'bearer',expires_in:3600,user:owner};
  let passwordRequests=0,privateReads=0;
  const unexpected=[];
  await real.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),method=req.method();
   if(u.origin===origin&&u.pathname==='/__lock_fixture__')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated legacy lock holder</title>'});
   if(u.origin===origin)return route.continue();
   if(u.hostname!=='yheogmeaosuigyaxkwth.supabase.co')return route.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
   const json=(body,status=200)=>route.fulfill({status,headers,body:JSON.stringify(body)});
   if(method==='OPTIONS')return route.fulfill({status:204,headers});
   if(method==='POST'&&u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='password'){passwordRequests++;return json(fixtureSession)}
   if(method==='GET'&&u.pathname==='/auth/v1/user'){const h=await req.allHeaders();return h.authorization==='Bearer '+token?json(owner):json({message:'Unauthorized'},401)}
   if(method==='POST'&&u.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers});
   if(method==='GET'&&u.pathname==='/rest/v1/wishlist_directory_favorites'){const h=await req.allHeaders();if(h.authorization!=='Bearer '+token){unexpected.push('unauthorized private read');return json({message:'Unauthorized'},401)}privateReads++;return json([])}
   if(method==='GET'&&u.pathname==='/rest/v1/wishlist_directory')return json([]);
   if(method==='POST'&&u.pathname==='/rest/v1/rpc/wishlist_directory_filters')return json({countries:[],occasions:[]});
   if(method==='POST'&&u.pathname==='/rest/v1/rpc/search_wishlist_directory')return json([]);
   unexpected.push(method+' '+u.pathname);return json({message:'Blocked by isolated fixture'},403);
  });
  const holder=await real.newPage();
  await holder.goto(origin+'/__lock_fixture__');
  await holder.evaluate(()=>{void navigator.locks.request('lock:sb-yheogmeaosuigyaxkwth-auth-token',()=>new Promise(resolve=>{window.releaseLegacyLock=resolve;window.legacyLockHeld=true}))});
  await holder.waitForFunction(()=>window.legacyLockHeld===true);
  const actual=await real.newPage();
  await actual.goto(origin+'/tools/wishes/public.html?lang=de');
  await actual.waitForFunction(()=>document.querySelector('#cloudStatus')?.textContent==='Nicht angemeldet');
  await actual.locator('#settingsBtn').click();
  await actual.locator('#loginEmail').fill(owner.email);
  await actual.locator('#loginPassword').fill('offline-password');
  await actual.locator('#loginSubmit').click();
  await actual.waitForFunction(()=>!!window.toolyaAccountState?.user);
  assert.equal(passwordRequests,1,'real SDK completes exactly one password exchange despite old Web Lock');
  await actual.waitForFunction(()=>document.querySelector('#userInfo')?.textContent==='Angemeldet');
  for(let i=0;i<50&&!privateReads;i++)await new Promise(resolve=>setTimeout(resolve,25));
  assert.ok(privateReads>0,'verified token reaches private favorites');
  await actual.reload();
  await actual.waitForFunction(()=>!!window.toolyaAccountState?.user);
  assert.equal(passwordRequests,1,'shared session survives reload without another login');
  await actual.locator('#settingsBtn').click();
  await actual.locator('#logoutUser').click();
  await actual.waitForFunction(()=>window.toolyaAccountState?.user===null);
  await actual.waitForFunction(()=>document.querySelector('#cloudStatus')?.textContent==='Nicht angemeldet');
  assert.deepEqual(unexpected,[],'no unexpected requests or private mutations');
  assert.equal(await holder.evaluate(()=>window.legacyLockHeld),true,'legacy lock remained held during the test');
  await holder.evaluate(()=>window.releaseLegacyLock());
  await real.close();
  console.log('PASS real vendored SDK: startup, password login, session restore, sign-out under legacy Web Lock; all network mocked');

 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
