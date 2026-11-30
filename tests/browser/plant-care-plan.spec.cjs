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
 await page.locator('#plantNote').fill('Eigene Notiz zur Balkontomate');
 await expect(page.locator('#waterMlHint')).toContainText('Etwa alle 3 Tage gießen');
 await page.locator('#plantGrowth').selectOption('young');
 await expect(page.locator('#waterMlHint')).toContainText('Derzeit kein fester Düngetermin.');
 await page.locator('#plantGrowth').selectOption('active');
 await expect(page.locator('#waterMlHint')).toContainText('Tomatendünger');
 await page.getByText('Aktuellen Zustand ergänzen (optional)',{exact:true}).click();
 await page.locator('#plantSoil').selectOption('wet');
 await page.locator('#plantNutrients').selectOption('rich');
 await expect(page.locator('#waterMlHint')).toContainText('Derzeit kein fester Düngetermin.');
 await expect(page.locator('#waterMlHint')).toContainText('bei der letzten Einschätzung feucht');
 await page.locator('#plantNutrients').selectOption('');
 await page.locator('#plantSoil').selectOption('');
 await expect(page.locator('#plantInterval')).toHaveValue('');
 await expect(page.locator('#plantLastWatered')).toHaveValue('');
 await page.evaluate(()=>{
  window.__plantSaveNotices=[];
  const notify=window.toolyaNotice;
  window.toolyaNotice=(type,...args)=>{
   if(type==='success')window.__plantSaveNotices.push(args[0]);
   return notify(type,...args);
  };
 });
 page.on('dialog',dialog=>dialog.accept());
 await page.locator('button[onclick="savePlant()"]').click();

 const card=page.locator('#plantsList');
 const calendar=page.locator('#plantCareCalendar');
 await expect(card).toContainText('0,475 L');
 await expect(page.locator('#statTotalHarvest')).toHaveCount(0);
 await expect(card.locator('button[onclick^="openHarvestModal("]')).toHaveCount(0);
 await expect(page.locator('#plants-search #plants-scanner')).toHaveCount(1);
 await expect(page.locator('#plants-care')).toHaveCount(0);
 await expect(card).toContainText('Eigene Notiz zur Balkontomate');
 await expect(page.locator('#hl-alert-message')).toHaveText('Gespeichert');
 expect(await page.evaluate(()=>window.__plantSaveNotices)).toEqual([]);
 await page.locator(".hl-alert-overlay button").click();
 const info=card.locator('details').filter({hasText:'Pflanzenwissen'});
 await info.locator('summary').click();
 await expect(info).toContainText('Solanum lycopersicum');
 await expect(info).toContainText('Erde leicht feucht halten');
 expect(await page.evaluate(()=>window.__toolyaMock.writes[0].p_data.plants[0].catalogueNote.scientific)).toBe('Solanum lycopersicum');
 await expect(search.getByRole('searchbox')).toHaveValue('');
 await expect(calendar).toContainText('Noch keine Einträge.');
 await expect(calendar.locator('.plant-calendar-day li')).toHaveCount(2);
 await expect(calendar.locator('.plant-calendar-day').first()).toBeVisible();
 await page.locator('#plantsList button[onclick^="waterPlant("]').click();
 await expect(calendar.locator('.plant-calendar-day li')).toHaveCount(3);
 const feed=card.getByRole('button',{name:'Düngen',exact:true});
 await expect(feed).toHaveCSS('background-color','rgb(104, 65, 146)');
 await feed.click();
 await expect(calendar.locator('.plant-calendar-day li')).toHaveCount(4);
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(3);
 await page.locator('[data-tool-locale="en"]').evaluate(button=>button.click());
 await expect(card).toContainText('Water about every 3 days');
 await expect(card.getByText('Plant information',{exact:true})).toBeVisible();
 await expect(calendar).toContainText('Feed if the plant is growing');
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(3);

 await card.getByRole('button',{name:'Plant doctor',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Plant doctor · Balkontomate'});
 await dialog.getByRole('button',{name:'Check possible causes'}).click();
 await dialog.getByRole('button',{name:'Confirm observation'}).click();
 await expect(dialog.getByText('Add to the diary?')).toBeVisible();
 expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(3);
 await dialog.getByRole('button',{name:'Yes, add to diary'}).click();
 await expect(page.locator('#diaryText')).toHaveValue(/Observation: Yellow leaves/);
 await page.locator('button[onclick="saveDiaryEntry()"]').click();
 await expect(card).toContainText('Observation: Yellow leaves');

 await expect(card.getByRole('button',{name:'Growth comparison',exact:true})).toHaveCount(0);
 await expect(card.getByTitle('Gallery',{exact:true})).toBeVisible();
 await expect(card.getByRole('button',{name:'Feed',exact:true})).toBeVisible();
 await expect(page.locator('#b3-recommendations, #plants-assistant-title')).toHaveCount(0);
 const article=card.getByRole('article',{name:'Balkontomate'});
 await expect(article.getByRole('heading',{name:'Care plan'})).toBeVisible();
 for(const width of [320,1440]){
  await page.setViewportSize({width,height:860});
  expect(await article.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  const notes=article.locator('.b3-plant-card-notes');
  const plan=article.locator('.b3-plant-card-plan');
  const [notesBox,planBox]=await Promise.all([notes.boundingBox(),plan.boundingBox()]);
  if(width===320)expect(notesBox.y).toBeGreaterThan(planBox.y);
  else expect(notesBox.x).toBeGreaterThan(planBox.x);
 }
 await article.getByRole('button',{name:'Open gallery',exact:true}).click();
 await expect(page.locator('#galleryModal')).toBeVisible();
});

test('houseplant search fills the species and an unknown plant can use a custom plan',async({page})=>{
 await isolated(page,true,true);
 await page.goto(origin+'/tools/plants/index.html?lang=de');
 await expect.poll(()=>page.evaluate(()=>plantsCloudReady)).toBe(true);
 if(await page.locator('#toolya-consent-panel').isVisible())
  await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
 const search=page.locator('#plants-search').getByRole('searchbox');
 await search.fill('Orchidee');
 await search.press('Enter');
 await page.getByRole('button',{name:'Schmetterlingsorchidee – Sorte unbekannt',exact:true}).click();
 await expect(page.locator('#plantSpecies')).toHaveValue('Phalaenopsis');
 await expect(page.locator('#plantName')).toHaveValue('Schmetterlingsorchidee');
 await expect(page.locator('#plantManualCare')).toBeHidden();
 await page.locator('#plantPotSize').fill('12');
 await expect(page.locator('#waterMlHint')).toContainText('Orchideendünger');
 await search.fill('Unbekannte Testpflanze');
 await search.press('Enter');
 await page.getByRole('button',{name:'Pflanze manuell anlegen'}).click();
 await expect(page.locator('#plantSpecies')).toHaveValue('Unbekannte Testpflanze');
 await page.locator('#plantInterval').fill('7');
 await page.locator('#plantWaterMl').fill('125');
 await page.locator('#plantFeedDays').fill('21');
 await page.locator('#plantFertilizer').fill('Eigener Flüssigdünger');
 await page.locator('button[onclick="savePlant()"]').click();
 await expect(page.locator('#plantsList')).toContainText('Eigener Flüssigdünger');
 await expect(page.locator('#plantCareCalendar time')).toHaveCount(2);
 await expect.poll(()=>page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(1);
});
