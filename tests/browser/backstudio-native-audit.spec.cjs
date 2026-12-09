const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
const crypto=require('node:crypto');
test('Backstudio native focus and actual WebGL rendering, without production writes',async({browser},testInfo)=>{
 test.setTimeout(90000);
 const page=await browser.newPage({viewport:{width:768,height:1000},reducedMotion:'reduce'});
 try{
  await isolated(page,true,true,{recipes:[]});
  // Allow only the exact pinned rendering modules, never production APIs.
  await page.route(/^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/build\/three\.(?:module|core)\.js$/,r=>r.continue());
  await page.goto(origin+'/tools/baking/index.html?lang=de');
  await expect.poll(()=>page.evaluate(()=>typeof bakingCloudReady!=='undefined'&&bakingCloudReady&&!!bakingCloudController?.ready)).toBe(true);
  if(await page.locator('#toolya-consent-panel').isVisible())await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
  await page.locator('#btn-tab-rechner').click();
  await page.evaluate(()=>{window.toolyaBackstudioState.pans.splice(0,Infinity,{shape:'round',a:24.125},{shape:'round',a:18.5})});
  await page.locator('#bsui-recommendations .bsui-return').click();
  const finder=page.locator('#bsp-compare-results');
  await finder.locator('xpath=..').getByRole('button',{name:'Passende Formen finden',exact:true}).click();
  await expect(finder.locator('button')).toHaveCount(5);
  const button=finder.getByRole('button',{name:'Diese Form nehmen',exact:true}).first();
  await button.focus();
  const handle=await button.elementHandle();
  await expect(button).toBeFocused();
  await page.evaluate(()=>document.querySelector('[data-tool-locale="en"]').click());
  await expect(finder.getByRole('button',{name:'Use this pan',exact:true}).first()).toBeFocused();
  expect(await handle.evaluate(e=>e.isConnected&&document.activeElement===e)).toBe(true);
  await page.evaluate(()=>document.querySelector('[data-tool-locale="de"]').click());
  expect(await handle.evaluate(e=>e.isConnected&&document.activeElement===e)).toBe(true);
  await page.keyboard.press('Tab');
  expect(await handle.evaluate(e=>document.activeElement!==e)).toBe(true);
  console.log('NATIVE_FOCUS_PASS: DE/EN/DE same button and native Tab navigation');
  await page.locator('[data-view="finder"] .bsui-return').click();
  await page.locator('#bsui-webgl .bsp-actions button').first().click();
  const canvas=page.locator('#bsp-3d canvas');
  await expect(canvas).toBeVisible({timeout:30000});
  expect(await canvas.evaluate(c=>!!c.getContext('webgl2'))).toBe(true);
  const set=async(id,value)=>page.evaluate(({id,value})=>{const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));},{id,value});
  await set('combinator-mode','single');await set('target-shape','rect');await set('target-l','20');await set('target-w','10');await set('bs-form-height','5');await set('bs-volume','0.8');
  await expect(page.locator('#bsp-3d-status')).toContainText('80 %');
  const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
  for(const width of [320,768]){
   await page.setViewportSize({width,height:1000});
   await expect(canvas).toBeVisible();
   await canvas.scrollIntoViewIfNeeded();
   const box=await canvas.boundingBox();expect(box.width).toBeGreaterThan(100);expect(box.width).toBeLessThanOrEqual(width+1);
   const before=await canvas.screenshot({path:testInfo.outputPath('webgl-'+width+'-before.png')});
   await page.locator('#bsp-3d').focus();
   await expect(page.locator('#bsp-3d')).toBeFocused();
   await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowUp');
   const after=await canvas.screenshot({path:testInfo.outputPath('webgl-'+width+'-rotated.png')});
   expect(digest(after)).not.toBe(digest(before));
   console.log('WEBGL_RENDER_PASS width='+width+' before='+digest(before)+' rotated='+digest(after));
   const jpeg=(await canvas.screenshot({type:'jpeg',quality:45})).toString('base64');
   for(let i=0;i<jpeg.length;i+=10000)console.log('WEBGL_REVIEW|'+width+'|'+i/10000+'|'+Math.ceil(jpeg.length/10000)+'|'+jpeg.slice(i,i+10000));
  }
  expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
 }finally{await page.close()}
});
