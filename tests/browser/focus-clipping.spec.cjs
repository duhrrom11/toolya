// A keyboard focus ring must not be cut off by a clipping or scrolling container.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block'});
const guides=['cake-pan-calculator','digital-estate','everywhere','household-budget','lent-items','meter-readings','moving-boxes','parking-spot','pet-health','plant-care','publish-amazon-wishlist','roommate-organizer','toolya-dashboard','vehicle-costs'].map(name=>'/en/'+name+'/');
// Hidden width of the ring per side, against every clipping ancestor; up to 1 px is scroll rounding.
const clipped=(page,selector)=>page.locator(selector).evaluateAll(nodes=>nodes.filter(node=>node.getClientRects().length).map(node=>{
 node.focus();
 // A scrolling container brings the focused control into view; finish that without its animation.
 node.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
 const style=getComputedStyle(node),reach=parseFloat(style.outlineWidth)+parseFloat(style.outlineOffset),box=node.getBoundingClientRect();
 let hidden=0;
 for(let parent=node.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
  const overflow=getComputedStyle(parent);if(!/hidden|clip|auto|scroll/.test(overflow.overflowX+overflow.overflowY))continue;
  const edge=parent.getBoundingClientRect();
  hidden=Math.max(hidden,edge.left-box.left+reach,edge.top-box.top+reach,box.right+reach-edge.right,box.bottom+reach-edge.bottom);
 }
 return {text:node.textContent.trim(),visible:node.matches(':focus-visible')&&style.outlineStyle!=='none'&&parseFloat(style.outlineWidth)>=2,hidden:hidden>1?Math.round(hidden):0,same:style.outlineColor===style.backgroundColor};
}));
test('guide pages keep the DE/EN focus ring visible in every theme',async({page})=>{
 await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 for(const path of ['/everywhere/','/en/legal.html','/en/privacy.html',...guides])for(const theme of ['standard','light']){
  await page.setViewportSize({width:390,height:844});
  await page.goto(origin+path);
  if(theme==='light')await page.evaluate(()=>{document.documentElement.dataset.tyUxTheme='light'});
  await page.keyboard.press('Tab');
  const links=await clipped(page,'.lang a');
  expect(links.map(link=>link.text),path).toEqual(['DE','EN']);
  for(const link of links)expect(link,path+' '+theme).toMatchObject({visible:true,hidden:0,same:false});
 }
});
for(const tool of ['car','housemates','loans','meters','moving','parking','pet-health','plants'])test(tool+' keeps the focus ring visible in the scrolling mobile navigation',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await isolated(page,true);
 await page.goto(origin+'/tools/'+tool+'/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>window.toolyaGuestAccess?.isVerified())).toBe(true);
 await page.keyboard.press('Tab');
 const links=await clipped(page,'.b3-nav-links>a');
 expect(links.length).toBeGreaterThan(2);
 for(const link of links)expect(link,link.text).toMatchObject({visible:true,hidden:0});
});
