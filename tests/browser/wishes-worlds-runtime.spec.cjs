const {test, expect} = require('playwright/test');
test.use({serviceWorkers:'block'});
const origin='http://127.0.0.1:4173';

test('i18n runtime: community wish with unavailable price preserves original content', {annotation:{type:'toolya-runtime-message-v2',description:JSON.stringify({schemaVersion:2,id:'wishes.worlds.unavailable-price'})}}, async ({page}) => {
  const fixturePath='/tools/wishes/__worlds-runtime-fixture.html';
  const privateTitle='Gaming Öl – Private Wunschbezeichnung';
  const productUrl='https://www.amazon.de/dp/B000000001';
  const errors=[],writes=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*', async route => {
    const url=new URL(route.request().url());
    if(!['GET','HEAD'].includes(route.request().method())){writes.push(route.request().method());return route.abort();}
    if(url.origin!==origin)return route.abort();
    if(url.pathname===fixturePath) return route.fulfill({contentType:'text/html',body:`<!doctype html>
      <html lang="de"><head><meta charset="utf-8"><title>Worlds fixture</title></head><body><header></header>
      <div id="wishWorldsTopics"></div><input id="wishWorldsSearch">
      <select id="wishWorldsSort"><option value="relevant">Relevant</option><option value="az">A-Z</option></select>
      <button id="wishWorldsShuffle">Shuffle</button><div id="wishWorldsGrid"></div><p id="wishWorldsStatus"></p>
      <div id="feed"><div class="item"><strong>${privateTitle}</strong><p>Private Notiz Öl</p><a href="${productUrl}">Amazon</a></div></div>
      <script type="module" src="/shared/toolya/i18n/wishes-entry.mjs"></script>
      <script type="module" src="/tools/wishes/wish-worlds.mjs"></script></body></html>`});
    return route.continue();
  });
  await page.goto(origin+fixturePath+'?lang=de');
  const card=page.locator('#wishWorldsGrid .wish-world-card');
  await expect(card).toHaveCount(1);
  const original=await page.locator('#feed .item').evaluate(el=>({title:el.querySelector('strong').textContent,note:el.querySelector('p').textContent,url:el.querySelector('a').getAttribute('href')}));
  for(const lang of ['de','en','de']){
    await page.locator('[data-wishes-locale="'+lang+'"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('#wishWorldsTopics button').first()).toHaveText(lang==='en'?'✨ All ideas':'✨ Alle Ideen');
    await expect(card.locator('.wish-world-tag')).toHaveText(lang==='en'?'Gaming & technology':'Gaming & Technik');
    await expect(card.locator('a')).toHaveText(lang==='en'?'Discover product ↗':'Produkt entdecken ↗');
    await expect(page.locator('#wishWorldsStatus')).toHaveText(lang==='en'?'1 ideas found in “All ideas” · 1 visible.':'1 Ideen in „Alle Ideen“ gefunden · 1 sichtbar.');
    // Trigger the real module's renderer, including fresh DOM nodes in English.
    await page.locator('#wishWorldsSearch').fill('no-match-fixture');
    await expect(card).toHaveCount(0);
    await page.locator('#wishWorldsSearch').fill('Gaming');
    await expect(card).toHaveCount(1);
    await expect(card.locator('[data-wish-owned-copy]')).toHaveText(lang==='en'?'Public community wish · Price unavailable':'Öffentlicher Wunsch aus der Community · Preis nicht verfügbar');
    await expect(card.locator('strong')).toHaveText(privateTitle);
    await expect(card.locator('a')).toHaveAttribute('href',productUrl);
    expect(await page.locator('#feed .item').evaluate(el=>({title:el.querySelector('strong').textContent,note:el.querySelector('p').textContent,url:el.querySelector('a').getAttribute('href')}))).toEqual(original);
    await page.locator('#wishWorldsSearch').fill('');
  }
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
});
