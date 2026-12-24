const { test, expect } = require('playwright/test');
const { origin, isolated } = require('./tool-pages-fixtures.cjs');

test.use({ timezoneId: 'America/Los_Angeles', viewport: { width: 320, height: 840 } });

for (const locale of ['de', 'en']) {
  test(`car calendar days remain local calendar days in ${locale}`, async ({ page }) => {
    // February 29 at 17:00 in Los Angeles, already March 1 in UTC.
    await page.clock.setFixedTime(new Date('2028-03-01T01:00:00Z'));
    await isolated(page, true, true, {
      cars: [{ id: 3, name: 'Fixture car', km: 1000 }],
      events: [
        { carId: 3, id: 1, type: 'Inspektion', title: 'Fixture inspection', date: '2028-02-29', cost: 3 },
        { carId: 3, id: 2, type: 'Wartung', title: 'Fixture timestamp', date: '2028-02-29T02:00:00Z', cost: 3 },
        { carId: 3, id: 4, type: 'Tanken', title: 'Fixture first of month', date: '2028-02-01', cost: 20, litres: 10 }
      ],
      tires: []
    });
    await page.goto(`${origin}/tools/car/index.html?lang=${locale}`);
    const de = locale === 'de';
    await expect(page.locator('#deadlinesList')).toContainText(de ? 'Heute fällig! (29.2.2028)' : 'Due today! (29/02/2028)');
    await expect(page.getByRole('heading', { name: /Fixture inspection/ }).locator('..')).toContainText(de ? 'Datum: 29.2.2028' : 'Date: 29/02/2028');
    await expect(page.getByRole('heading', { name: /Fixture timestamp/ }).locator('..')).toContainText(de ? 'Datum: 28.2.2028' : 'Date: 28/02/2028');
    await expect(page.locator('#fuelStatsBox')).toBeVisible();
    await expect(page.locator('#fuelStatsContent')).toContainText('20');
    expect(await page.evaluate(() => window.__toolyaMock.writes)).toEqual([]);
  });
}
