// Production read-only browser smoke: all state changes stay in an isolated browser profile.
// Never send POST/PUT/PATCH/DELETE or requests to third-party services.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const origin = 'https://toolya.app';
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH || '/usr/bin/google-chrome', args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:375,height:812},serviceWorkers:'block'});
    let blockedWrites = 0;
    await context.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (!['GET','HEAD'].includes(request.method())) {
        blockedWrites++;
        return route.abort();
      }
      if (url.origin !== origin) return route.abort();
      return route.continue();
    });
    const page = await context.newPage();
    const response = await page.goto(origin+'/dashboard/', {waitUntil:'domcontentloaded',timeout:30000});
    assert.equal(response.status(),200,'Dashboard must return HTTP 200');
    await page.locator('#welcome-heading').waitFor();
    assert.match(await page.locator('#welcome-heading').innerText(),/Dein Alltag|Mein Dashboard/);
    assert.equal(await page.locator('#task-count').innerText(),'0','Fresh isolated browser starts without tasks');

    // The deployed dashboard requires a verified account for personal writes.
    // Test the real guest gate without creating a task, reminder or account.
    await page.waitForFunction(() => window.toolyaGuestAccess?.isGuest() === true);
    // Calendar disclosures must be opened through their real UI before testing inputs.
    for (const id of ['calendar-legacy','calendar-create']) {
      const details=page.locator('#'+id);
      if(await details.count() && !(await details.evaluate(e=>e.open))) {
        await details.locator(':scope > summary').click();
        assert.equal(await details.evaluate(e=>e.open),true);
      }
    }
    for (const [field,count] of [['#task-text','#task-count'],['#reminder-text','#reminder-count']]) {
      const input=page.locator(field);
      const before=await input.inputValue();
      assert.equal(await page.locator(count).innerText(),'0');
      await input.click();
      const dialog=page.locator('dialog.toolya-soft-auth-dialog[open]');
      await dialog.waitFor({state:'visible'});
      assert.equal(await dialog.locator('#toolya-soft-email').isVisible(),true);
      assert.equal(await dialog.locator('#toolya-soft-password').isVisible(),true);
      assert.equal(await page.evaluate(()=>window.toolyaGuestAccess.isVerified()),false);
      await dialog.locator('[data-browse]').click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(await input.inputValue(),before,'Guest interaction must not modify the field');
      assert.equal(await page.locator(count).innerText(),'0','Guest must not create personal records');
    }
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.toolyaGuestAccess?.isGuest() === true);
    assert.equal(await page.locator('#task-count').innerText(),'0');
    assert.equal(await page.locator('#reminder-count').innerText(),'0');

    // Both deployed versions must preserve shared account settings and navigation.
    assert.equal(await page.locator('#settingsBtn').count(),1,'Dashboard settings are available');
    await page.locator('#settingsBtn').click();
    assert.equal(await page.locator('#settingsModal').isVisible(),true,'Settings dialog opens');
    await page.locator('#closeSettingsBtn').click();

    for (const width of [320,375,768,1280]) {
      await page.setViewportSize({width,height:900});
      const dimensions = await page.evaluate(() => ({viewport:innerWidth,document:document.documentElement.scrollWidth}));
      assert.ok(dimensions.document <= dimensions.viewport+1,'Dashboard horizontal overflow: '+JSON.stringify(dimensions));
    }
    assert.equal(blockedWrites,0,'Dashboard must not issue network writes');
    console.log('PASS: live dashboard guest gate, no personal mutations, settings and responsive smoke');
    await context.close();
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
