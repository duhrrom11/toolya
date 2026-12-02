// Isolated local dashboard smoke: exercises the PR's actual browser modules without touching Supabase.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'../..');
  const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
  const server=http.createServer(async(req,res)=>{
    const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/\/$/,'/index.html'));
    if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return}
    try{const data=await fs.readFile(p);res.writeHead(200,{'content-type':mime[path.extname(p)]||'application/octet-stream'});res.end(data)}
    catch{res.writeHead(404).end()}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
    const context=await browser.newContext({viewport:{width:375,height:812}});
    await context.route('**/*',route=>{
      const request=route.request();
      if(new URL(request.url()).origin!==origin)return route.abort();
      return route.continue();
    });
    const fixtures={
      toolya_dashboard_tasks_v1:JSON.stringify([{id:'private-task',text:'Private offline task',done:false}]),
      toolya_dashboard_reminders_v1:JSON.stringify([{id:'private-reminder',text:'Private offline reminder',date:'2026-11-25T12:00'}]),
      hub_favorites:JSON.stringify(['kassenbon']),
      toolya_recent_tools_v1:JSON.stringify(['pflanzen'])
    };
    await context.addInitScript(fixtures=>{
      if(!sessionStorage.getItem('dashboard-fixtures')){
        for(const [key,value] of Object.entries(fixtures))localStorage.setItem(key,value);
        sessionStorage.setItem('dashboard-fixtures','1');
      }
    },fixtures);
    const page=await context.newPage();
    const response=await page.goto(origin+'/dashboard/',{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    await page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent==='Bitte anmelden',null,{timeout:15000});
    await page.waitForFunction(()=>window.toolyaGuestAccess?.isGuest());
    async function verifyPrivate(){
      for(const id of ['task-count','reminder-count','fav-count','recent-count'])assert.equal(await page.locator('#'+id).innerText(),'0');
      assert.equal(await page.getByText('Private offline task',{exact:true}).count(),0);
      assert.equal(await page.getByText('Private offline reminder',{exact:true}).count(),0);
      assert.equal(await page.locator('#import-local').isHidden(),true);
      assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(fixtures)),fixtures);
    }
    await verifyPrivate();
    await page.locator('#calendar-legacy > summary').click();
  await page.locator('#calendar-create > summary').click();
    for(const selector of ['#task-text','#reminder-text']){
      await page.locator(selector).click();
      const gate=page.locator('.toolya-soft-auth-dialog');
      await gate.waitFor({state:'visible'});
      await gate.locator('[data-browse]').click();
      await gate.waitFor({state:'hidden'});
    }
    await page.evaluate(()=>{
      document.querySelector('#task-text').value='Blocked guest task';
      document.querySelector('#task-form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    });
    await verifyPrivate();
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.toolyaGuestAccess?.isGuest());
    await verifyPrivate();
    await page.locator('#calendar-delivery > summary').click();
    assert.equal(await page.locator('#ics-sources input').count(),11);
    assert.equal(await page.locator('#push-sources input').count(),8);
    assert.equal(await page.locator('#calendar-delivery input:checked').count(),0);
    await page.locator('#ics-sources input[value="plants"]').check();
    await page.locator('[data-dashboard-locale="en"]').click();
    await page.waitForFunction(()=>document.querySelector('#ics-sources legend')?.textContent==='Additional ICS sources (optional)');
    assert.match(await page.locator('#push-sources').innerText(),/Plant care/);
    assert.equal(await page.locator('#ics-sources input[value="plants"]').isChecked(),true);
    assert.equal(await page.locator('#push-sources input[value="plants"]').isChecked(),false);
    await page.locator('[data-dashboard-locale="de"]').click();
    await page.waitForFunction(()=>document.querySelector('#ics-sources legend')?.textContent==='Weitere Quellen für ICS (optional)');
    assert.match(await page.locator('#push-sources').innerText(),/Pflanzenpflege/);
    for(const width of [320,375,768,1280]){
      await page.setViewportSize({width,height:900});
      const scroll=await page.evaluate(()=>document.documentElement.scrollWidth);
      assert.ok(scroll<=width+1,'Horizontal overflow at '+width+': '+scroll);
      const bounds=await page.locator('#ics-sources input[value="plants"]').boundingBox();
      assert.ok(bounds&&bounds.width>=16&&bounds.width<=30,'checkbox width '+width);
      const field=await page.locator('#ics-sources').boundingBox();
      assert.ok(field&&field.x>=0&&field.x+field.width<=width+1,'source field overflow '+width);
    }
    console.log('PASS: dashboard guest gate, private local data preserved, blocked mutations and responsive widths');
    // Capture actual candidate UI with both persisted mascot preferences.
    const out=process.env.DASHBOARD_VISUAL_DIR;
    if(out){
      await fs.mkdir(out,{recursive:true});
      for(const character of ['turquoise','purple']){
        await page.evaluate(character=>{
          const key='helferlein-toolya-preferences-v1';
          const prefs=JSON.parse(localStorage.getItem(key)||'{}');
          localStorage.setItem(key,JSON.stringify({...prefs,character,hidden:false}));
        },character);
        await page.reload({waitUntil:'domcontentloaded'});
        const frame=page.locator('.calendar-mascot .ty-frame');
        await frame.waitFor({state:'visible'});
        await page.waitForFunction(()=>getComputedStyle(document.querySelector('.calendar-mascot .ty-frame')).backgroundImage.includes('outfits-q85'));
        for(const [name,width,height] of [['phone',375,812],['tablet',768,1024],['desktop',1440,1000]]){
          await page.setViewportSize({width,height});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          assert.ok(await page.locator('#calendar-grid').isVisible());
          const bounds=await frame.boundingBox();
          assert.ok(bounds&&bounds.width>0&&bounds.height>0&&bounds.x>=0&&bounds.x+bounds.width<=width+1);
          await page.screenshot({path:path.join(out,character+'-'+name+'.png'),fullPage:true,animations:'disabled'});
        }
      }
    }
    await context.close();
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1});
