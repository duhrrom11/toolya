// The title of the shared notice stays readable in every tool and colour scheme.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
for(const tool of ['budget','moving','meters','car','pet-health','plants','loans','parking','baking','housemates','start-de','start-en'])test('notice title is readable in '+tool,async({page})=>{
 await isolated(page,true);await page.goto(origin+({'start-de':'/index.html','start-en':'/en/index.html'}[tool]||'/tools/'+tool+'/index.html'));
 if(tool.startsWith('start-'))await page.waitForLoadState('load');
 for(const colorScheme of ['light','dark']){
  await page.emulateMedia({colorScheme});await page.evaluate(()=>alert('Probe'));await expect(page.locator('.hl-alert-panel h2')).toBeVisible();
  const ratio=await page.evaluate(()=>{const l=c=>{const v=c.match(/[\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
   const p=document.querySelector('.hl-alert-panel'),a=l(getComputedStyle(p.querySelector('h2')).color),b=l(getComputedStyle(p).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)});
  expect(ratio).toBeGreaterThanOrEqual(4.5);await page.locator('.hl-alert-panel button').click();
 }
});
