// Run with TOOLYA_FAMILY_HTML pointing to a private, extracted copy. Never commit that copy.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
async function run() {
  const url = pathToFileURL(process.env.TOOLYA_FAMILY_HTML).href;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--no-sandbox'],
  });
  try {
    for (const en of [false, true]) {
      const ctx = await browser.newContext({
        offline: true,
        viewport: { width: en ? 390 : 320, height: 740 },
      });
      const requests = [],
        errors = [];
      ctx.on('request', (req) => {
        if (/^https?:/.test(req.url())) requests.push(req.url());
      });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(4000);
      const click = (id) =>
        page
          .locator('[data-do="' + id + '"]:visible')
          .first()
          .click();
      const download = async (id) => {
        const [file] = await Promise.all([
          page.waitForEvent('download'),
          click(id),
        ]);
        return fs.readFile(await file.path());
      };
      const open = async () => {
        await page.goto(url);
        if (en) await page.click('#lang');
      };
      const marker = 'PRIVATE-SYNTHETIC-ü-123',
        pw = 'synthetic local test phrase';
      await open();
      await click('cover');
      await page.fill('#note0', marker);
      await page.click('#lang');
      assert.equal(await page.inputValue('#note0'), marker);
      await page.click('#lang');
      await page.check('[data-share="0"]');
      await click('save');
      await page.fill('#pass', pw);
      await page.fill('#again', pw);
      const bytes = await download('write');
      assert(!bytes.includes(marker) && !bytes.includes(pw));
      await click('confirm');
      await click('preview');
      const card = await download('card');
      assert(
        card.length > 1000 && !card.includes(marker) && !card.includes(pw),
      );
      await open();
      await click('cover');
      await page.fill('#note0', 'unsaved');
      await page.click('#files');
      await click('load');
      await click('discard');
      const damaged = Buffer.from(bytes);
      damaged[damaged.length - 1] ^= 1;
      for (const [buffer, password] of [
        [bytes, pw + '!'],
        [damaged, pw],
        [bytes, pw],
      ]) {
        await page.setInputFiles('#upload', {
          name: 'test.toolya',
          mimeType: 'application/octet-stream',
          buffer,
        });
        await page.fill('#pass', password);
        await click('read');
        if (buffer === damaged || password !== pw) {
          await page.waitForFunction(() =>
            /incorrect|stimmt nicht/.test(
              document.querySelector('#msg')?.textContent,
            ),
          );
          assert.equal(await page.inputValue('#note0'), 'unsaved');
        }
      }
      await page.locator('#pass').waitFor({ state: 'detached' });
      await click('cover');
      assert.equal(await page.inputValue('#note0'), marker);
      assert.deepEqual(errors, []);
      assert.deepEqual(requests, []);
      console.log(
        en ? 'EN' : 'DE',
        'offline restore, language, rejection, redaction passed',
      );
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
