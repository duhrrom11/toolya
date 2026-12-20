const {test, expect} = require('playwright/test');
const {isolated, origin} = require('./tool-pages-fixtures.cjs');

for (const [locale, width] of [['de', 320], ['en', 390]]) {
  test('plants manual interval validation and optional watering date · '+locale, async ({page}) => {
    const en = locale === 'en';
    const fixture = {plants:[], monthWaterLiters:0, totalHarvestGrams:0,
      inventory:[], seeds:[], beetSlots:Array(16).fill(null), cisternMax:500, cisternCurrent:500};
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({width, height:844});
    await page.addInitScript(() => localStorage.setItem('toolya.analytics.consent.v1', 'no'));
    await isolated(page, true, true, fixture);
    await page.goto(origin+'/tools/plants/index.html?lang='+locale);
    await expect.poll(() => page.evaluate(() => typeof plantsCloudReady !== 'undefined' && plantsCloudReady)).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    const name = page.locator('#plantName');
    const date = page.locator('#plantLastWatered');
    const manual = page.locator('#plantManualCare');
    const interval = page.locator('#plantInterval');
    const water = page.locator('#plantWaterMl');
    const notice = page.getByRole('alertdialog');
    const save = page.getByRole('button', {name:en?'Save plant':'Pflanze speichern', exact:true});
    await name.fill('Fixture Blatt');
    await page.locator('#plantSpecies').fill('Fixture unknown specimen');
    await manual.locator(':scope > summary').click();
    await water.fill('250');

    for (const invalid of ['0', '3651', '1.5']) {
      await interval.fill(invalid);
      await save.click();
      await expect(notice).toContainText(en?'Enter a watering interval between 1 and 3650 days.':
        'Bitte ein Gießintervall zwischen 1 und 3650 Tagen eingeben.');
      await expect(date).toHaveValue('');
      await expect(name).toHaveValue('Fixture Blatt');
      await expect(interval).toHaveValue(invalid);
      expect(await page.evaluate(() => window.__toolyaMock.writes)).toEqual([]);
      await notice.getByRole('button', {name:'OK'}).click();
    }

    await interval.fill('14');
    await water.fill('');
    await save.click();
    await expect(notice).toContainText(en?'For a custom plan, enter the water amount.':
      'Gib beim eigenen Pflegeplan die Wassermenge an.');
    await expect(date).toHaveValue('');
    expect(await page.evaluate(() => window.__toolyaMock.writes)).toEqual([]);
    await notice.getByRole('button', {name:'OK'}).click();

    await water.fill('250');
    await save.click();
    await expect.poll(() => page.evaluate(() => window.__toolyaMock.writes.length)).toBe(1);
    const row = await page.evaluate(() => window.__toolyaMock.writes[0].p_data.plants[0]);
    expect(row).toMatchObject({name:'Fixture Blatt', interval:14, lastWatered:'',
      carePlan:{manual:true, waterMl:250}});
    expect(errors).toEqual([]);
  });
}
