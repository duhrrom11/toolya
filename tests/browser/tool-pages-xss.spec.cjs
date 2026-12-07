// Stored user data must render as text in the car and pet-health tools.
// Isolated Chromium with mocked cloud; no external network or real account.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');

const payload=field=>`X${field}"'><img src=x data-xss="${field}" onerror="window.__toolyaXss=(window.__toolyaXss||[]).concat('${field}')">`;
const soon=new Date(Date.now()+5*864e5).toISOString().slice(0,10);
const image='data:image/png;base64,AA';

const cases=[
 {path:'/tools/car/index.html',snapshot:{
  cars:[{id:1,name:payload('car.name'),plate:payload('car.plate'),km:payload('car.km'),insurance:payload('car.insurance'),
   emergency:payload('car.emergency'),photo:image,papers:image+payload('car.papers')}],
  tires:[{id:2,carId:1,type:'Sommerreifen',location:payload('tire.location'),dot:payload('tire.dot'),tread:payload('tire.tread')}],
  events:[{id:3,carId:1,type:'TÜV / HU',date:soon,title:payload('event.title'),cost:10,km:payload('event.km'),receipt:image+payload('event.receipt')}]},
  visible:['Xcar.name','Xcar.insurance','Xtire.location','Xevent.title']},
 {path:'/tools/pet-health/index.html',snapshot:{
  pets:[{id:1,name:payload('pet.name'),species:'Hund',chip:payload('pet.chip'),food:payload('pet.food'),allergies:payload('pet.allergies'),
   tasso:true,photo:image,passport:image+payload('pet.passport'),
   vet:{name:payload('vet.name'),address:payload('vet.address'),tel:payload('vet.tel'),email:'vet@example.invalid'}}],
  meds:[{id:2,name:payload('med.name'),stock:payload('med.stock')}],
  events:[{id:3,petId:1,type:'Impfung',date:soon,title:payload('event.title'),cost:5,weight:payload('event.weight'),receipt:image+payload('event.receipt')}]},
  visible:['Xpet.name','Xpet.allergies','Xvet.address','Xmed.name','Xevent.title']}
];

for(const {path,snapshot,visible} of cases){
 test(`${path} renders stored user data as text only`,async({page})=>{
  const outbound=await isolated(page,true,false,snapshot);
  await page.goto(origin+path);
  await expect(page.locator('body')).toContainText(visible[0],{timeout:15000});
  for(const text of visible)await expect(page.locator('body')).toContainText(text);
  // Inline handlers receive the original value as one JSON string argument.
  const result=await page.evaluate(()=>({
   injected:document.querySelectorAll('img[data-xss]').length,
   executed:window.__toolyaXss||[],
   handlers:[...document.querySelectorAll('[onclick*="zoomImage("]')].map(e=>e.getAttribute('onclick'))
  }));
  expect(result.injected).toBe(0);
  expect(result.executed).toEqual([]);
  for(const handler of result.handlers.filter(h=>h.includes('data:image')))expect(handler).toMatch(/^zoomImage\(".*"\)$/s);
  expect(outbound.filter(url=>!url.startsWith("https://cdn.jsdelivr.net/npm/i18next@"))).toEqual([]);
 });
}
