// The 3D pan must start from the local module without any request to another host.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');

for(const lang of ['de','en'])test('Backstudio 3D pan starts locally in '+lang,async({page})=>{
 await isolated(page,true);const modules=[];
 page.on('request',r=>{if(/three@|three-0|jsdelivr/.test(r.url()))modules.push(r.url())});
 await page.goto(origin+'/tools/baking/index.html?lang='+lang);
 await page.waitForFunction(()=>!!document.getElementById('bsp-3d-status'));
 await page.evaluate(()=>[...document.getElementById('bsp-3d').parentElement.querySelectorAll('.bsp-actions button')][0].click());
 await expect.poll(()=>page.evaluate(()=>document.getElementById('bsp-3d-status').textContent)).toMatch(/Drehe die Form mit dem Finger|Rotate the pan/);
 expect(await page.evaluate(()=>!!document.querySelector('#bsp-3d canvas'))).toBe(true);
 expect(modules).toEqual([origin+'/assets/vendor/three-0.170.0.module.min.js']);
});
test('Backstudio stays usable when the 3D module is missing',async({page})=>{
 await isolated(page,true);await page.route('**/three-0.170.0.module.min.js',r=>r.abort());
 await page.goto(origin+'/tools/baking/index.html');
 await page.waitForFunction(()=>!!document.getElementById('bsp-3d-status'));
 await page.evaluate(()=>[...document.getElementById('bsp-3d').parentElement.querySelectorAll('.bsp-actions button')][0].click());
 await expect.poll(()=>page.evaluate(()=>document.getElementById('bsp-3d-status').textContent)).toContain('3D konnte nicht gestartet werden');
});
