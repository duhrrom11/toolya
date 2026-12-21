const { test, expect } = require('playwright/test');
const { origin, isolated } = require('./tool-pages-fixtures.cjs');

const cases = [
  ['2028-02-29', '20280229/20280301'],
  ['2028-03-26', '20280326/20280327'],
  ['2028-12-31', '20281231/20290101'],
  ['2028-06-01T22:30:00Z', '20280601/20280602'],
];

for (const [locale, timezoneId] of [['de', 'Europe/Berlin'], ['en', 'America/Los_Angeles']]) {
  test.describe(locale, () => {
    test.use({ timezoneId, viewport: { width: 320, height: 840 } });
    for (const tool of ['car', 'pet-health']) {
      test(`${tool} passes one calendar day to Google`, async ({ page }) => {
        const isCar = tool === 'car';
        const title = 'Fixture / &';
        const person = 'Example +';
        const events = cases.map(([date], i) => ({
          id: i + 1, [isCar ? 'carId' : 'petId']: 9,
          type: isCar ? 'Inspektion' : 'Impfung', date, title: title + (i + 1)
        }));
        await isolated(page, true, true, isCar
          ? { cars: [{ id: 9, name: person, km: 100 }], events, tires: [] }
          : { pets: [{ id: 9, name: person, species: 'Katze' }], events, meds: [] });
        await page.goto(`${origin}/tools/${tool}/index.html?lang=${locale}`);
        const links = page.locator('a[href^="https://calendar.google.com/calendar/render?"]');
        await expect(links).toHaveCount(cases.length);
        const byTitle = new Map((await links.evaluateAll(nodes => nodes.map(node => node.href)))
          .map(href => new URL(href))
          .map(url => [url.searchParams.get('text'), url]));
        for (const [i, [, dates]] of cases.entries()) {
          const url = byTitle.get(`${title}${i + 1} (${person})`);
          expect(url).toBeDefined();
          expect(url.searchParams.get('dates')).toBe(dates);
          const de = locale === 'de';
          const prefix = isCar ? (de ? 'KFZ-Termin für ' : 'Vehicle appointment for ')
            : (de ? 'Haustier-Termin für ' : 'Pet appointment for ');
          expect(url.searchParams.get('details')).toBe(prefix + person);
        }
        expect(await page.evaluate(() => window.__toolyaMock.writes)).toEqual([]);
      });
    }
  });
}
