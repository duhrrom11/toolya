'use strict';

// Synthetic, local-only public Wishlist translation browser smoke.
// Production API traffic is blocked before it leaves Chromium.
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

const ROOT=path.resolve(__dirname,'../..');
const MIME={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
 '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.json':'application/json','.png':'image/png','.webp':'image/webp',
 '.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2'};
let server,browser;
const source='Für die Suche im öffentlichen Wunschlisten-Verzeichnis brauchst du ein kostenloses Toolya-Konto. Die Originallisten bleiben öffentlich.';
const translation='A free Toolya account is required to search the public wish list directory. Original lists remain public.';
const legalGerman='Werbung · Amazon-Partnerlinks. Als Amazon-Partner verdiene ich an qualifizierten Verkäufen.';
const legalEnglish='Advertisement · Amazon affiliate links. As an Amazon Associate, I earn from qualifying purchases.';

async function run(){
 server=http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
  let requestPath;
  try{requestPath=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}
  catch{res.writeHead(400);return res.end();}
  if(requestPath.includes('\\')||requestPath.split('/').includes('..')){
   res.writeHead(403);return res.end();
  }
  const filename=path.resolve(ROOT,'.'+requestPath);
  if(!filename.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end();}
  fs.readFile(filename,(error,data)=>{
   if(error){res.writeHead(404);return res.end();}
   res.writeHead(200,{'Content-Type':MIME[path.extname(filename)]||'application/octet-stream',
    'Cache-Control':'no-store'});
   if(req.method==='HEAD')res.end();else res.end(data);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,
  executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  args:['--no-sandbox']});

 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
  const external=[];
  const favoriteIds=new Set();
  // Synthetic directory data only, returned entirely inside the browser mock.
  const profile={user_id:'00000000-0000-4000-8000-000000000001',display_name:'Liste',bio:'Öffentliches Wunschprofil',city:'Berlin',country:'Deutschland',imported:true,source_url:'https://example.invalid/source',lists:[{id:'00000000-0000-4000-8000-000000000004',name:'Öffentliche Wunschliste bei Amazon',url:'https://www.amazon.de/hz/wishlist/ls/ABC123'}]};
  const other={...profile,imported:false,user_id:'00000000-0000-4000-8000-000000000002',display_name:'Private sample',bio:'',city:'',country:''};
  const third={...other,user_id:'00000000-0000-4000-8000-000000000003',display_name:'Another sample'};
  await context.route('**/*',route=>{
   const request=route.request();
   let target;try{target=new URL(request.url())}catch{return route.abort()}
   // Fulfil only explicit read-only directory operations with synthetic records.
   if(target.hostname.endsWith('.supabase.co')){
    const json=data=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'access-control-allow-origin':'*'}});
    if(target.pathname==='/rest/v1/wishlist_directory_favorites'){
     if(request.method()==='GET')return json([...favoriteIds].map(profile_id=>({profile_id})));
     if(request.method()==='POST'){for(const row of [request.postDataJSON()].flat())favoriteIds.add(row.profile_id);return json([]);}
     if(request.method()==='DELETE'){favoriteIds.delete(target.searchParams.get('profile_id')?.replace(/^eq\./,''));return json([]);}
    }
    if(request.method()==='GET'&&target.pathname==='/rest/v1/wishlist_directory')return json(target.searchParams.has('user_id')?profile:[profile,other,third]);
    if(request.method()==='POST'&&target.pathname==='/rest/v1/rpc/get_wishlist_public_profile')return json(request.postDataJSON().profile_id===profile.user_id?profile:other);
    if(request.method()==='POST'&&target.pathname==='/rest/v1/rpc/search_wishlist_directory')return json([profile]);
    if(request.method()==='POST'&&target.pathname==='/rest/v1/rpc/wishlist_directory_filters')return json({countries:[],occasions:[]});
   }
   if(target.origin!==origin||!['GET','HEAD'].includes(request.method())){
    external.push({url:target.hostname,method:request.method()});
    return route.abort();
   }
   return route.continue();
  });
  const user={id:'11111111-1111-4111-8111-111111111111',email:'synthetic@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{}};
  const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const token=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})+'.synthetic';
  await context.route('**/auth/v1/user',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(user)}));
  await context.addInitScript(session=>{
   localStorage.setItem('sb-yheogmeaosuigyaxkwth-auth-token',JSON.stringify(session));
  },{access_token:token,refresh_token:'synthetic-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user});
  await context.addInitScript(()=>{
   localStorage.setItem('toolya-locale-v1','en');
   localStorage.setItem('synthetic-private-wish','Meine private Notiz');
   localStorage.setItem('helferlein-toolya-preferences-v1',
    JSON.stringify({character:'purple',motion:'off'}));
  });
  const page=await context.newPage();
  try{
   await page.goto(origin+'/tools/wishes/public.html?lang=en',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(expected=>document.documentElement.lang==='en'&&
    !!document.querySelector('.ty-wishes-language')&&window.toolyaGuestAccess?.isVerified()&&
    document.querySelector('.ty-tool-hero-copy > p[data-wish-owned-copy]')?.textContent===expected,translation,{timeout:20000});
   assert.equal(await page.title(),'Find Amazon wish lists by name – no link needed | Toolya');
   assert.equal(await page.locator('.ty-tool-hero-copy > p[data-wish-owned-copy]').textContent(),translation);
   assert.equal(await page.locator('.wish-creation-adnote').textContent(),legalEnglish);
   assert.equal(await page.locator('#profile a[href*="wishes=add"]').textContent(),'Add an Amazon wish list');
   assert.equal(await page.locator('.wish-showcase-search').textContent(),'Search for a specific wish list ↗');
   for(const button of await page.locator('.wish-creation-button').all()){
    assert.match(await button.textContent(),/Create one now/);
    assert.match(await button.getAttribute('aria-label'),/affiliate link/);
    assert.match(await button.getAttribute('href'),/tag=duhrrom-21/);
   }
   // Some author-owned elements are removed or replaced when the wishlist app
   // initializes. The DOM unit test verifies 28 plain source nodes and three mixed FAQ answers.
   await page.locator('.wish-public-card').first().waitFor();
   const activeEditorial=await page.locator('p[data-wishes-copy],span[data-wishes-copy]').evaluateAll(nodes=>nodes.filter(node=>!node.closest('.toolya-auth-status,#toolyaAuthRequired')).length);
   assert.ok(activeEditorial===23,
    'Expected the majority of author-owned copy to remain visible, got '+activeEditorial);
   const faq=page.locator('.faq');
   for(const i of [0,3,4])await faq.locator('details').nth(i).locator('summary').click();
   assert.match(await faq.locator('details').nth(0).locator('p').textContent(),/In your dashboard, choose whether/);
   assert.match(await faq.locator('details').nth(3).locator('p').textContent(),/automatically discovered/);
   assert.match(await faq.locator('details').nth(4).locator('p').textContent(),/affiliate/);
   const before=await page.evaluate(()=>({
    private:localStorage.getItem('synthetic-private-wish'),
    mascot:localStorage.getItem('helferlein-toolya-preferences-v1')
   }));
   await page.locator('[data-wishes-locale="de"]').click();
   await page.waitForFunction(()=>document.documentElement.lang==='de');
   assert.equal(await page.locator('.ty-tool-hero-copy > p[data-wish-owned-copy]').textContent(),source);
   assert.equal(await page.locator('.wish-creation-adnote').textContent(),legalGerman);
   assert.equal(await page.locator('#profile a[href*="wishes=add"]').textContent(),'Amazon-Wunschliste hinzufügen');
   assert.equal(await page.locator('.wish-showcase-search').textContent(),'Wunschliste gezielt suchen ↗');
   await page.locator('[data-wishes-locale="en"]').click();
   await page.waitForFunction(()=>document.documentElement.lang==='en');
   assert.equal(await page.locator('.wish-creation-adnote').textContent(),legalEnglish);
   const after=await page.evaluate(()=>({
    private:localStorage.getItem('synthetic-private-wish'),
    mascot:localStorage.getItem('helferlein-toolya-preferences-v1')
   }));
   assert.deepEqual(after,before,'switching language must not modify saved user/mascot data');
   assert.ok(external.every(x=>x.url!=='127.0.0.1'&&x.url!=='localhost'),
    'external API requests must be blocked before network access');
   // Cards must also update when already present during a language change.
   const named=page.locator('.wish-public-card').filter({has:page.getByRole('heading',{name:'Liste',exact:true})});
   await named.first().waitFor();
   assert.equal(await named.first().locator('h3').textContent(),'Liste');
   assert.match(await named.first().locator('.wish-public-card-footer').textContent(),/Added by Toolya/);
   assert.equal(await named.first().locator('p').textContent(),'Öffentliches Wunschprofil');
   assert.equal(await named.first().getAttribute('aria-label'),'View public wish profile of Liste');
   const fallback=page.locator('.wish-public-card').filter({has:page.getByRole('heading',{name:'Private sample',exact:true})});
   assert.equal(await fallback.first().locator('p').textContent(),'View the public Amazon wish list and discover wishes.');
   await page.locator('[data-wishes-locale="de"]').click();
   await page.waitForFunction(()=>document.documentElement.lang==='de');
   assert.equal(await named.first().getAttribute('aria-label'),'Öffentliches Wunschprofil von Liste ansehen');
   assert.equal(await fallback.first().locator('p').textContent(),'Öffentliche Amazon-Wunschliste ansehen und Wünsche entdecken.');
   await page.locator('[data-wishes-locale="en"]').click();
   await page.waitForFunction(()=>window.toolyaGuestAccess?.isVerified());
   await page.locator('#search').fill('Liste');
   const result=page.locator('#results .profile-card');
   await result.first().waitFor();
   assert.equal(await result.locator('.profile-summary').textContent(),'1 public wish list');
   assert.match(await result.locator('.profile-open-link').textContent(),/View wish profile/);
   assert.equal(await result.locator('.favorite').getAttribute('aria-label'),'Save profile: Liste');
   await result.locator('.favorite').click();
   await result.locator('.favorite[aria-pressed="true"]').waitFor();
   assert.equal(await result.locator('.favorite').getAttribute('aria-label'),'Remove profile from favourites: Liste');
   await page.locator('[data-wishes-locale="de"]').click();
   assert.equal(await result.locator('.favorite').getAttribute('aria-label'),'Profil nicht mehr merken: Liste');
   assert.equal(await result.locator('.profile-summary').textContent(),'1 öffentliche Wunschliste');
   await page.locator('[data-wishes-locale="en"]').click();
   await page.goto(origin+'/tools/wishes/public.html?lang=en&profile='+profile.user_id+'#selectedProfile');
   const detail=page.locator('#profileDetail .profile-card');
   await detail.waitFor();
   assert.equal(await detail.locator('.profile-source-note').first().textContent(),'Name from a publicly linked source · Identity not verified by Toolya.');
   assert.equal(await detail.locator('.profile-wishlist-copy strong').textContent(),profile.lists[0].name);
   assert.match(await detail.locator('.profile-wishlist-link').getAttribute('href'),/\?list=00000000-0000-4000-8000-000000000004/);
   assert.equal(await detail.locator('.profile-list-count').textContent(),'1 List');
   assert.equal(await detail.locator('.profile-eyebrow').textContent(),'Added by Toolya');
   const claim=detail.locator('a[href^="mailto:info@toolya.app"]').first();
   assert.equal(await claim.textContent(),'Claim this profile – info@toolya.app');
   const email=new URL(await claim.getAttribute('href'));
   assert.equal(email.pathname,'info@toolya.app');
   assert.equal(email.searchParams.get('subject'),'Claim a Toolya wish profile');
   assert.ok(email.searchParams.get('body').includes('https://toolya.app/tools/wishes/public.html?profile='+profile.user_id));

   await page.locator('[data-wishes-locale="de"]').click();
   assert.equal(await detail.locator('.profile-list-count').textContent(),'1 Liste');
   assert.equal(await detail.locator('.profile-wishlist-copy strong').textContent(),profile.lists[0].name);
   assert.equal(await detail.locator('.profile-eyebrow').textContent(),'Von Toolya hinzugefügt');
   assert.equal(await claim.textContent(),'Profil beanspruchen – info@toolya.app');
   assert.equal(new URL(await claim.getAttribute('href')).searchParams.get('subject'),'Toolya-Wunschprofil beanspruchen');
   await page.goto(origin+'/tools/wishes/public.html?lang=de&profile='+other.user_id);
   await page.locator('#profileDetail h2').waitFor();
   assert.equal(await page.locator('#profileDetail .profile-eyebrow').textContent(),'Öffentliches Wunschprofil');
   assert.equal(await page.locator('#profileDetail a[href^="mailto:info@toolya.app"]').count(),0);
   console.log('PASS: synthetic public profile cards, favourites and editorial copy at '+width+'px');
  }finally{
   await context.close();
  }
 }
}

run().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{
 if(browser)await browser.close().catch(()=>{});
 if(server)await new Promise(resolve=>server.close(resolve));
});
