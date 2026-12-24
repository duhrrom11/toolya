const { test, expect } = require('playwright/test');
const { origin, isolated } = require('./tool-pages-fixtures.cjs');
const { readFile } = require('node:fs/promises');

for (const [locale, timezoneId] of [['de', 'Europe/Berlin'], ['en', 'America/Los_Angeles']]) {
  test.describe(locale, () => {
    test.use({ timezoneId, viewport: { width: 320, height: 840 } });
    for (const [months, googleDates, reminderStart, reminderEnd] of [
      [1, '20280229/20280301', '20280130', '20280131'],
      [2, '20280331/20280401', '20280301', '20280302']
    ]) {
      test(`budget distinguishes expiry from the 30-day reminder after ${months} months`, async ({ page }) => {
        await page.clock.setFixedTime(new Date('2028-02-15T12:00:00Z'));
        await isolated(page, true, true, { budgets: {}, goals: [], entries: [{
          id: 21, entryType: 'ausgabe', photos: [], date: '2028-01-31', title: 'Warranty fixture',
          price: 18, category: 'Haushalt', warrantyMonths: months
        }] });
        await page.addInitScript(() => {
          window.open = url => { window.__warrantyCalendarLink = url; return null; };
        });
        await page.goto(`${origin}/tools/budget/index.html?lang=${locale}`);
        await page.getByRole('button', { name: locale === 'de' ? /Ablaufdatum \(Google\)/ : /Expiry date \(Google\)/ }).click();
        const url = new URL(await page.evaluate(() => window.__warrantyCalendarLink));
        expect(url.searchParams.get('dates')).toBe(googleDates);
        const [download] = await Promise.all([
          page.waitForEvent('download'), page.getByRole('button', { name: locale === 'de' ? /Erinnerung 30 Tage vorher/ : /Reminder 30 days before/ }).click()
        ]);
        const ics = await readFile(await download.path(), 'utf8');
        expect(ics).toContain(`DTSTART;VALUE=DATE:${reminderStart}\r\nDTEND;VALUE=DATE:${reminderEnd}\r\n`);
        expect(ics).toContain(locale === 'de' ? 'Garantie läuft in 30 Tagen ab!' : 'Warranty expires in 30 days!');
        expect(await page.evaluate(() => window.__toolyaMock.writes)).toEqual([]);
      });
    }
  });
}
