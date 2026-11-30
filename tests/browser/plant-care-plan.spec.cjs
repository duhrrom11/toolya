const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');

test('automatic plant care saves a plan and reschedules after watering and feeding',async({page})=>{
 await isolated(page,true,true);
 await page.setViewportSize({width:320,height:860});
 await page.goto(origin+'/tools/plants/index.html');
 await expect.poll(()=>page.evaluate(()=>plantsCloudReady)).toBe(true);
 if(await page.locator('#toolya-consent-panel').isVisible())
  await page.getByRole('button',{name:'Ablehnen',exact:true}).click();

 await page.locator('#plantName').fill('Balkontomate');
 await expect(page.locator('.b3-more-content')).not.toContainText(/Zisterne|Garten-ROI|Saatgut/);
 const search=page.locator('#plants-search');
 await search.getByRole('searchbox').fill('Tomate');
 await search.getByRole('button',{name:'Suchen',exact:true}).click();
 await search.getByRole('button',{name:'Tomate – Sorte unbekannt',exact:true}).click();
 await expect(page.locator('#plantSpecies')).toHaveValue('Solanum lycopersicum');
 await page.locator('#plantPotSize').fill('18');
 await expect(page.locator('#waterMlHint')).toContainText('Etwa alle 3 Tage gießen');
 await page.locator('#plantGrowth').selectOption('young');
 await expect(page.locator('#waterMlHint')).toContainText('Derzeit kein fester Düngetermin.');
 await page.locator('#plantGrowth').selectOption('active');
 await expect(page.locator('#waterMlHint')).toContainText('Tomatendünger');
 await expect(page.locator('#plantInterval')).toHaveValue('');
 await expect(page.locator('#plantLastWatered')).toHaveValue('');
 page.on('dialog',dialog=>dialog.accept());
 await page.locator('button[onclick="savePlant()"]').click();

 const card=page.locator('#plantsList');
 const calendar=page.locator('#plantCareCalendar');
 await expect(card).toContainText('0,475 L');
 await expect(search.getByRole('searchbox')).toHaveValue('');
 await expect(calendar).toContainText('Noch keine Einträge.');
 await expect(calendar.locator('time')).toHaveCount(2);
 await page.locator(".hl-alert-overlay button").click();
 await page.locator('#plantsList button[onclick^="waterPlant("]').click();
 await expect(calendar.locator('time')).toHaveCount(3);
 await card.getByRole('button',{name:'Düngung eintragen'}).click();
 await expect(calendar.locator('time')).toHaveCount(4);
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(3);
 await page.locator('[data-tool-locale="en"]').evaluate(button=>button.click());
 await expect(card).toContainText('Water about every 3 days');
 await expect(calendar).toContainText('Feed if the plant is growing');
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(3);
});
