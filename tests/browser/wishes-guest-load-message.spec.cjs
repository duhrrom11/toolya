// Guests have no right to read public lists. The pages must ask for a sign-in; real outages keep the retry text.
const {test,expect}=require('playwright/test');
const {origin}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const hint={de:'Bitte melde dich bei Toolya Wishes an, um öffentliche Sammlungen und Profile zu sehen.',en:'Please sign in to Toolya Wishes to see public collections and profiles.'};
const pages={discover:['','#status'],feed:['','#status'],collection:['&id=b0000000-0000-4000-8000-000000000001','#notice'],profile:['&handle=probe_1','#status']};
for(const [name,[query,target]] of Object.entries(pages))for(const lang of ['de','en'])for(const denied of [true,false])test('Wishes '+name+' '+lang+(denied?' asks guests to sign in':' reports an outage'),async({page})=>{
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());if(url.origin===origin)return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  if(url.pathname.endsWith('/wishlist_profiles')&&denied)return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify([{user_id:'a0000000-0000-4000-8000-000000000001',handle:'probe_1',display_name:'Probe'}])});
  return r.fulfill({status:denied?401:400,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({code:denied?'42501':'XX000',message:'test'})});
 });
 await page.goto(origin+'/tools/wishes/'+name+'.html?lang='+lang+query);
 const status=page.locator(target);await expect(status).toBeVisible();
 if(denied)await expect(status).toHaveText(hint[lang]);
 else await expect(status).toHaveText(lang==='de'?/konnten? nicht geladen werden/:/could not be loaded/i);
});
