// Isolated real B3 layout engine; synthetic inputs only, no production requests.
const {test,expect}=require('playwright/test');
const origin='http://127.0.0.1:4173';
const ids=['expense','history','stats'];
const html='<!doctype html><html lang="de"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/helferlein-b3.css"></head><body><main id="main-content"><p id="before">Notice</p><section data-b3-panel="stats"><button id="s">Stats</button></section><p id="between">Help</p><section data-b3-panel="history"><button id="h">History</button></section><section data-b3-panel="expense"><button id="e">Expense</button></section></main><div id="settingsModal"><div></div></div><script src="/fixture-config.js"></script><script defer src="/assets/helferlein-b3-core.js"></script></body></html>';
const config='window.HELFERLEIN_B3={key:"order-fixture",name:"Order fixture",alignDomOrder:true,panels:['+ids.map(id=>JSON.stringify({id,name:id,size:'l'})).join(',')+'],navigation:[],extra:[]};';
for(const saved of [false,true])test('task ordering: '+(saved?'saved user order preserved':'new task-first default'),async({page})=>{
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
  if(u.pathname==='/order-fixture')return route.fulfill({contentType:'text/html',body:html});
  if(u.pathname==='/fixture-config.js')return route.fulfill({contentType:'text/javascript',body:config});
  return route.continue();
 });
 if(saved)await page.addInitScript(()=>localStorage.setItem('helferlein_ui_layout_order-fixture_v1',JSON.stringify([{id:'stats',order:0,visible:true,size:'l'},{id:'expense',order:1,visible:true,size:'l'},{id:'history',order:2,visible:true,size:'l'}])));
 await page.goto(origin+'/order-fixture');
 await expect(page.locator('main')).toHaveClass(/b3-dom-order/);
 const expected=saved?['stats','expense','history']:ids;
 const panels=page.locator('main > [data-b3-panel]');
 expect(await panels.evaluateAll(nodes=>nodes.map(n=>n.dataset.b3Panel))).toEqual(expected);
 expect(await page.locator('#before').evaluate(el=>el.nextElementSibling.dataset.b3Panel)).toBe(expected[0]);
 expect(await page.locator('#between').evaluate(el=>el.nextElementSibling.dataset.b3Panel)).toBe(expected[1]);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  const tops=await panels.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
  expect(tops).toEqual([...tops].sort((a,b)=>a-b));
  const buttons=panels.locator('button');await buttons.first().focus();
  for(let i=0;i<expected.length;i++){await expect(buttons.nth(i)).toBeFocused();if(i<expected.length-1)await page.keyboard.press('Tab')}
 }
 // Layout editor preview changes DOM order, cancel restores it and does not store a change.
 const initial=await page.evaluate(()=>localStorage.getItem('helferlein_ui_layout_order-fixture_v1'));
 await page.locator('#b3-edit-open').click();
 await page.locator('#b3-editor .b3-editor-row').nth(1).locator('button').first().click();
 expect(await panels.evaluateAll(nodes=>nodes.map(n=>n.dataset.b3Panel))).toEqual([expected[1],expected[0],expected[2]]);
 await page.locator('#b3-editor').getByRole('button',{name:'Abbrechen',exact:true}).click();
 expect(await panels.evaluateAll(nodes=>nodes.map(n=>n.dataset.b3Panel))).toEqual(expected);
 expect(await page.evaluate(()=>localStorage.getItem('helferlein_ui_layout_order-fixture_v1'))).toBe(initial);
});
