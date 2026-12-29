const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '../..');
const files = [
  '/labs/', '/labs/erste-nacht/', '/en/labs/', '/en/labs/first-night/',
  '/shared/toolya/i18n/marketing.css', '/shared/toolya/labs/labs.css',
  '/shared/toolya/labs/first-night.mjs', '/shared/toolya/tool-builder/blocks.mjs'
];
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost').pathname;
  if (!files.includes(url)) return res.writeHead(404).end();
  const file = path.join(root, url.endsWith('/') ? url + 'index.html' : url);
  const type = url.endsWith('/') ? 'text/html' : url.endsWith('.mjs') ? 'text/javascript' : 'text/css';
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
  fs.createReadStream(file).pipe(res);
});
(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const host = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
    const external = [];
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === host) return route.continue();
      external.push(route.request().url()); return route.abort();
    });
    for (const [url, skip] of [['/labs/', 'Zum Inhalt'], ['/en/labs/', 'Skip to content']]) {
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(host + url);
        await page.keyboard.press('Tab');
        assert.equal(await page.getByRole('link', {name: skip, exact: true}).evaluate(el => el === document.activeElement), true);
        await page.keyboard.press('Enter');
        assert.equal(await page.getByRole('main').evaluate(el => el === document.activeElement), true);
        const jumpLinks=await page.locator('.lab-jump a').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));
        assert.equal(jumpLinks.length,5);
        assert.ok(jumpLinks.every(height=>height>=44));
      }
    }
    await page.setViewportSize({ width: 320, height: 800 });
    for (const [url, pattern, print, add, remove] of [
      ['/en/labs/first-night/', /1 of 10 packed/, 'Print checklist', 'Add item', 'Remove'],
      ['/labs/erste-nacht/', /1 von 10 eingepackt/, 'Packliste drucken', 'Hinzufügen', 'Entfernen']
    ]) {
      await page.goto(host + url + '?example=1');
      await page.getByRole('button', { name: add, exact: true }).waitFor();
      let boxes = page.getByRole('checkbox');
      assert.equal(await boxes.count(), 10);
      await boxes.first().focus();
      await page.keyboard.press('Space');
      assert.match(await page.locator('#progress').innerText(), pattern);
      assert.deepEqual(await page.locator('#packing-progress').evaluate(el=>[el.value,el.max]), [1,10]);
      const entry = page.getByRole('textbox');
      await entry.fill('<b>not HTML</b>');
      await entry.press('Enter');
      assert.equal(await page.locator('#custom-items b').count(), 0);
      assert.equal(await boxes.count(), 11);
      assert.equal(await page.locator('#packing-progress').evaluate(el=>el.max),11);
      await page.getByRole('button', { name: remove + ': <b>not HTML</b>', exact: true }).click();
      assert.equal(await boxes.count(), 10);
      assert.equal(await entry.evaluate(el => el === document.activeElement), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.emulateMedia({ media: 'print' });
      assert.equal(await page.getByRole('button', { name: print }).count(), 0);
      assert.equal(await boxes.first().isVisible(), true);
      await page.emulateMedia({ media: 'screen' });
      await page.reload();
      assert.equal(await boxes.first().isChecked(), false);
      assert.equal(await boxes.count(), 10);
    }
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('Labs: DE/EN 320px, keyboard, example, add/remove, print, reset and no external network passed.');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
