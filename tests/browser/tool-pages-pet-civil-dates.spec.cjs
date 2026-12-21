const {test, expect} = require('playwright/test');
const {origin, isolated} = require('./tool-pages-fixtures.cjs');

test.use({timezoneId: 'America/Los_Angeles', viewport: {width: 320, height: 840}});

for (const locale of ['de', 'en']) {
  test(`pet history and reminders keep the recorded calendar day (${locale})`, async ({page}) => {
    // February 29, 17:00 in Los Angeles; past midnight UTC and across DST from expiry.
    await page.clock.setFixedTime(new Date('2028-03-01T01:00:00Z'));
    await isolated(page, true, true, {
      pets: [{id: 3, name: 'Fixture pet', species: 'Katze'}],
      events: [
        {petId: 3, id: 1, type: 'Impfung', title: 'Fixture vaccine', date: '2028-02-29', expiryDate: '2028-03-26'},
        {petId: 3, id: 2, type: 'Tagebuch', title: 'Fixture legacy timestamp', date: '2028-02-29T02:00:00Z'},
        {petId: 3, id: 3, type: 'Entwurmung', title: 'Fixture follow-up', date: '2028-02-29', followUpDate: '2028-05-29'},
        {petId: 3, id: 4, type: 'Entwurmung', title: 'Fixture no follow-up', date: '2028-02-29'}
      ],
      meds: [],
    });
    await page.goto(origin + '/tools/pet-health/index.html?lang=de');
    if (locale === 'en') await page.locator('[data-tool-locale="en"]').click();

    const en = locale === 'en';
    const leapDay = en ? '29/02/2028' : '29.2.2028';
    const expiry = en ? '26/03/2028' : '26.3.2028';
    const history = page.locator('#eventsList .b3-pet-event-card');
    const vaccination = history.filter({hasText: 'Fixture vaccine'});
    await expect(vaccination.getByText(`${en ? 'Date' : 'Datum'}: ${leapDay}`, {exact: true})).toBeVisible();
    await expect(vaccination.getByText(`${en ? 'Valid until' : 'Gültig bis'}: ${expiry}`)).toBeVisible();

    const deadline = page.locator('#deadlinesList');
    await expect(deadline.getByText(`${en ? 'Due today!' : 'Heute fällig!'} (${leapDay})`).first()).toBeVisible();
    await expect(deadline.getByText(`${en ? 'Vaccination valid until' : 'Impf-Gültigkeit bis'}: ${expiry} (in 26 ${en ? 'days' : 'Tagen'})`)).toBeVisible();
    await expect(deadline.getByText(en ? 'Agreed follow-up: 29 May 2028' : 'Vereinbarter Folgetermin: 29.05.2028')).toBeVisible();
    await expect(deadline.getByText(en ? 'No follow-up recorded.' : 'Kein Folgetermin eingetragen.')).toBeVisible();
    await expect(deadline.getByText(en ? 'Next deworming' : 'Nächste Entwurmung')).toHaveCount(0);
    await expect(vaccination.getByText(en ? '(🟡 Due today)' : '(🟡 Heute fällig)', {exact: true})).toBeVisible();

    const legacy = history.filter({hasText: 'Fixture legacy timestamp'});
    await expect(legacy.getByText(en ? 'Date: 28/02/2028' : 'Datum: 28.2.2028', {exact: true})).toBeVisible();
    expect(await page.evaluate(() => window.__toolyaMock.writes)).toEqual([]);
  });
}
