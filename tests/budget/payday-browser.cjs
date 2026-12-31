const {assertPdfText}=require('../pdf-text-check.cjs');
const {recordPdfVisual}=require('../pdf-visual-check.cjs');
const { chromium } = require('playwright');
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  crypto = require('node:crypto'),
  {pathToFileURL} = require('node:url'),
  {tmpdir} = require('node:os'),
  {join} = require('node:path');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
    page.setDefaultTimeout(4000);
    const errors = [],
      requests = [];
    // Mitte des Monats: Ein späterer Kauftag liegt nur dann noch im geprüften Zeitraum.
    await page.clock.setFixedTime(new Date(2026, 11, 10, 12));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url()),
        path = url.pathname.slice(1);
      if (url.origin === 'https://isolated.invalid') {
        if (!path)
          return route.fulfill({
            contentType: 'text/html',
            body: '<meta charset="utf-8"><main></main><div id="planning"></div>',
          });
        if (path === 'shared/toolya/premium.css')
          return route.fulfill({ contentType: 'text/css', body: fs.readFileSync(path) });
        if (/^(shared\/toolya|tools\/budget)\/[a-z-]+\.mjs$/.test(path))
          return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path) });
      }
      requests.push(url.href);
      return route.abort();
    });
    const hash = crypto.createHash('sha256').update('reviewed').digest('hex');
    for (const lang of ['de', 'en']) {
      await page.goto('https://isolated.invalid/');
      await page.evaluate(
        async ({ lang, hash }) => {
          const { mountPass } = await import('/shared/toolya/premium.mjs');
          const { mountPlanning } = await import('/tools/budget/budget-planning-ui.mjs');
          const d = new Date();
          const today = [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, '0'),
            String(d.getDate()).padStart(2, '0'),
          ].join('-');
          const dateNext = new Date(d.getFullYear(), d.getMonth(), d.getDate()+1);
          const next = [dateNext.getFullYear(),String(dateNext.getMonth()+1).padStart(2,'0'),String(dateNext.getDate()).padStart(2,'0')].join('-');
          const ctx = { user: 'test', controller: { revision: 1 } };
          const api = {
            context: () => ctx,
            sameContext: (c) => c === ctx,
            accounts: () => [{id:'test-pot',name:'SECRET ACCOUNT',openingCents:102100}],
            entries: () => [
              { date: today, id: 1, title: 'Hidden detail', price: 21, photos: ['SECRET'] },
              { date: next, id: 2, title:'Expected income', entryType:'einnahme', price: 123 },
            ],
            planning: () => ({
              bills: [
                { id: 'a', title: 'Rent <img src=x>', cents: 42000, due: today },
                { id: 'b', title: 'Paid', cents: 2100, due: today, paidBookingId: 1 },
              ],
              plans: [
                {
                  id: 'c',
                  title: 'Bonus',
                  start: today,
                  interval: 'monthly',
                  direction: 'income',
                  cents: 10000,
                },
              ],
            }),
          };
          window.active = true;
          window.toolyaBudgetPlanning = mountPlanning(document.querySelector('#planning'), api);
          const client = {
            auth: {
              getUser: async () => ({
                data: { user: { id: 'test', email_confirmed_at: 'confirmed' } },
              }),
              onAuthStateChange: (fn) => {
                window.logout = () => fn('SIGNED_OUT', null);
                return { data: { subscription: { unsubscribe() {} } } };
              },
            },
            rpc: async () => ({ data: { active: window.active, lifetime: true } }),
            functions: { invoke: async () => ({ data: new Blob(['reviewed']) }) },
          };
          window.toolyaAuth = { get: () => client };
          mountPass(document.querySelector('main'), 'budget', () => lang, {
            enabled: true,
            downloads: [],
            plans: { budget: hash },
          });
        },
        { lang, hash },
      );
      await page.click('main summary');
      const open = page.locator('main button').first();
      await open.click();
      const field = (s) => page.locator('[data-field=' + s + ']');
      assert.equal(await field('opening').inputValue(),'');
      await page.getByRole('button',{name:/Use account total|Kontensumme übernehmen/}).click();
      assert.equal(await field('opening').inputValue(),lang==='en'?'1000.00':'1000,00');
      assert.doesNotMatch(await page.locator('dialog').innerText(),/SECRET ACCOUNT/);
      await field('buffer').fill('100');
      const output = page.locator('dialog [role=status]');
      await field('unavailable').fill('120');
      assert.match(await output.innerText(), /880[.,]00/);
      assert.match(await output.innerText(), /360[.,]00/);
      assert.equal(await field('opening').inputValue(),lang==='en'?'1000.00':'1000,00');
      await field('unavailable').fill('-1');
      assert.match(await output.innerText(), /Nur der Kontostand darf negativ sein|Only the opening balance may be negative/);
      assert.equal(await field('download-report').count(),0);
      await field('unavailable').fill('0');
      for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 740 });
        assert.match(await output.innerText(), /Höchstbetrag am gewählten Kaufdatum|Purchase limit on the selected date/);
        assert.match(await output.innerText(), /480[.,]00/);
        assert(await page.locator('dialog').evaluate((e) => e.scrollWidth <= e.clientWidth));
      }
      await page.setViewportSize({ width: 320, height: 740 });
      await field('cost').fill('86');
      assert.match(await output.innerText(), /394[.,]00/);
      assert.match(await output.innerText(), /480[.,]00/);
      assert.equal(await page.locator('dialog img,dialog iframe').count(), 0);
      assert(!/SECRET|Hidden detail|Paid/.test(await page.locator('dialog').textContent()));
      assert(await page.locator('dialog').evaluate((e) => e.scrollWidth <= e.clientWidth));
      const [report] = await Promise.all([page.waitForEvent('download'),field('download-report').click()]);
      assert.equal(report.suggestedFilename(),lang==='en'?'Toolya-Purchase-Preview.html':'Toolya-Kaufvorschau.html');
      const html=fs.readFileSync(await report.path(),'utf8');
      assert.match(html,lang==='en'?/Remaining after purchase<\/th><td>€394\.00/:/Nach Testkauf am Ende übrig<\/th><td>394,00/);
      assert.doesNotMatch(html,/SECRET|Hidden detail|Expected income<\/th>|Rent|<img|<script|<iframe/);
      const dir=fs.mkdtempSync(join(tmpdir(),'toolya-purchase-print-'));
      const offline=await browser.newPage({offline:true,viewport:{width:320,height:740}});
      const outbound=[];
      offline.on('request',req=>{if(/^https?:/.test(req.url()))outbound.push(req.url());});
      try{
        const path=join(dir,report.suggestedFilename());await report.saveAs(path);
        await offline.goto(pathToFileURL(path).href);
        await offline.getByRole('heading',{name:lang==='en'?'My purchase preview':'Meine Kaufvorschau'}).waitFor();
        assert(await offline.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        for(const format of ['A4','Letter']){
          const pdf=await offline.pdf({format,margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'},printBackground:true});
          assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
          assert(pdf.length>3000);
          assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,format+' one-page preview');
          const markers=lang==='en'?['My purchase preview','Expected income is not yet available','Remaining after purchase','394.00','Purchase limit on selected date','480.00','No transactions were changed.']:['Meine Kaufvorschau','Erwartete Einnahmen sind noch nicht verfügbar','Nach Testkauf am Ende übrig','394,00','Höchstbetrag am gewählten Datum','480,00','Keine Buchung wurde geändert.'];
          assertPdfText(pdf,markers,/SECRET|Hidden detail|Rent/);
          recordPdfVisual(pdf,'purchase-preview-'+lang,format);
          console.log('PREMIUM_PURCHASE_PDF_TEXT_PASS '+lang+' '+format);
        }
        assert.deepEqual(outbound,[]);
      }finally{await offline.close();fs.rmSync(dir,{recursive:true,force:true});}
      if (process.env.TOOLYA_SCREEN_DIR) {
        await page
          .locator('dialog > div')
          .last()
          .evaluate((e) => (e.scrollTop = 0));
        await page.screenshot({ path: process.env.TOOLYA_SCREEN_DIR + '/payday-' + lang + '.png' });
      }
      await field('cost').fill('500');
      assert.match(await output.innerText(), /-€?20[.,]00/);
      await page.locator('dialog section button').first().click();
      assert.match(await output.innerText(), /Höchstbetrag|purchase limit/i);
      await page.locator('dialog details summary').first().click();
      assert.equal(await field('later-purchase').count(),0);
      const earlier = await field('when').inputValue();
      const income = page.locator('dialog label').filter({hasText:'Expected income'}).getByRole('checkbox');
      await income.check();
      assert.match(await output.innerText(),lang==='en'?/If expected income does not arrive:.*-€20\.00/:/Wenn erwartete Einnahmen nicht kommen:.*-20,00/);
      const [selectedReport]=await Promise.all([page.waitForEvent('download'),field('download-report').click()]);
      const selectedHtml=fs.readFileSync(await selectedReport.path(),'utf8');
      assert.match(selectedHtml,lang==='en'?/Expected income \(not yet available\)<\/th><td>€123\.00/:/Erwartete Einnahmen \(noch nicht verfügbar\)<\/th><td>123,00/);
      assert.doesNotMatch(selectedHtml,/SECRET|Rent|Hidden detail/);
      assert.match(selectedHtml,lang==='en'?/Without expected income at end<\/th><td>-€20\.00/:/Ohne erwartete Einnahmen am Ende<\/th><td>-20,00/);
      console.log('PREMIUM_PAYDAY_NO_INCOME_PASS '+lang);
      const limitLabel=lang==='en'?'Limit without expected income':'Kaufgrenze ohne erwartete Einnahmen';
      assert((await output.innerText()).includes(limitLabel));
      const comparison=await browser.newPage({offline:true,viewport:{width:320,height:740}});
      const external=[];
      comparison.on('request',req=>{if(/^https?:/.test(req.url()))external.push(req.url());});
      try{
        await comparison.setContent(selectedHtml);
        assert(await comparison.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        for(const format of ['A4','Letter']){
          const pdf=await comparison.pdf({format,margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'}});
          const markers=lang==='en'?['103.00','20.00',limitLabel,'480.00']:['103,00','20,00',limitLabel,'480,00'];
          assert.equal(assertPdfText(pdf,markers,/SECRET|Hidden detail|Rent|<img/).length,1);
          console.log('PREMIUM_PAYDAY_COMPARISON_PDF_PASS '+lang+' '+format);
        }
        assert.deepEqual(external,[]);
      }finally{await comparison.close();}
      await field('later-purchase').click();
      assert(await field('when').inputValue() > await field('payday').getAttribute('min'));
      assert.match(await output.innerText(), /Rücklage bleibt erhalten|reserve stays intact/);
      await field('when').fill(earlier);
      await income.uncheck();
      await page.locator('dialog label').filter({hasText:'Bonus'}).getByRole('checkbox').check();
      const next = await field('payday').getAttribute('min');
      await field('suggested-payday').selectOption(next);
      assert.equal(await field('payday').inputValue(), next);
      assert.match(await output.innerText(), /80[.,]00/);
      assert.doesNotMatch(await output.innerText(), /203[.,]00/);
      await page.evaluate(() => window.toolyaBudgetPlanning.clear());
      await page.waitForFunction(() => !document.querySelector('dialog'));
      await page.evaluate(() => (window.active = false));
      await open.click();
      await page.waitForFunction(
        () => !document.querySelector('dialog') && !document.querySelector('main button').disabled,
      );
      assert.equal(await field('opening').count(), 0);
      await page.evaluate(() => (window.active = true));
      await open.click();
      await field('opening').waitFor();
      await page.evaluate(() => window.logout());
      await page.waitForFunction(() => !document.querySelector('dialog'));
      assert.equal(await field('download-report').count(),0);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('PASS DE/EN 320–1440px, purchase limit, existing plans, cashflow, private purchase report, offline A4/Letter PDF, expiry, logout and no outbound data');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
