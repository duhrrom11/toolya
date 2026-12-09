const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const authFixture = [
  '(()=>{const mockAuth={getUser:async()=>({data:{user:{id:"isolated-fixture",is_anonymous:false}},error:null}),onAuthStateChange(){}};',
  'window.supabase={createClient:()=>({auth:mockAuth})};',
  'window.toolyaAuth={get:()=>({auth:mockAuth}),forClient:()=>mockAuth};})();'
].join('\n');

async function serve(request, response) {
  const requestPath = new URL(request.url, 'http://localhost').pathname;
  if (requestPath === '/assets/vendor/supabase-2.119.2.js' || requestPath === '/shared/toolya/supabase-client.js') {
    response.writeHead(200, {'Content-Type': 'text/javascript'});
    response.end(authFixture);
    return;
  }
  const file = path.resolve(root, '.' + requestPath + (requestPath.endsWith('/') ? 'index.html' : ''));
  if (!file.startsWith(root + path.sep)) {
    response.writeHead(403);
    response.end();
    return;
  }
  const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript', '.webp':'image/webp'};
  try {
    const bytes = await fs.readFile(file);
    response.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'});
    response.end(bytes);
  } catch {
    response.writeHead(404);
    response.end();
  }
}

async function eventCalls(page) {
  return page.evaluate(() => (window.dataLayer || []).map(x => Array.from(x)).filter(x => x[0] === 'event'));
}

async function exercise(browser, origin, language) {
  const german = language === 'de';
  const routePath = german ? '/backform-rechner/' : '/en/cake-pan-calculator/';
  const formId = german ? '#pan-calculator' : '#ty-en-pan-calculator';
  const source = german ? 'sourceSize' : 'sourceLength';
  const target = german ? 'targetSize' : 'targetLength';
  const expected = german ? /213,02/ : /213\.02/;
  const page = await browser.newPage({viewport: {width: 720, height: 1280}});
  const trackerRequests = [];
  try {
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (/googletagmanager|google-analytics|metricool/.test(url.hostname)) trackerRequests.push(url.hostname);
      if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
        return route.fulfill({contentType:'text/javascript', body:'/* isolated Google tag stub */'});
      }
      return route.abort();
    });
    await page.goto(origin + routePath + '?test=never_transmit#fixture');
    await page.waitForFunction(() => window.toolyaGuestAccess?.isVerified());
    const form = page.locator(formId);
    const submit = form.locator('button[type="submit"]');
    const output = form.locator('output');
    const sourceField = form.locator('[name="' + source + '"]');
    await sourceField.fill('26');
    await form.locator('[name="' + target + '"]').fill('24');
    await form.locator('[name="amount"]').fill('250');
    if (!german) await form.locator('[name="unit"]').selectOption('cm');

    assert.deepEqual(await eventCalls(page), []);
    await submit.click();
    assert.match(await output.textContent(), expected);
    assert.deepEqual(await eventCalls(page), []);
    assert.deepEqual(trackerRequests, []);

    const consent = page.locator('#toolya-consent-panel');
    await consent.locator('.reject').click();
    await submit.click();
    assert.deepEqual(await eventCalls(page), []);
    await page.locator('#toolya-consent-settings').click();
    await consent.locator('.accept').click();
    assert.deepEqual(await eventCalls(page), []);
    assert.deepEqual(trackerRequests, []);

    await sourceField.fill('0');
    await submit.click();
    assert.deepEqual(await eventCalls(page), []);
    await sourceField.fill('26');
    await page.evaluate(() => document.dispatchEvent(new Event('toolya:locale-change')));
    assert.deepEqual(await eventCalls(page), []);
    await submit.click();
    assert.match(await output.textContent(), expected);
    assert.deepEqual(await eventCalls(page), [[
      'event', 'backform_calculation_completed',
      {tool_name:'baking', page_location: origin + routePath, page_referrer:''}
    ]]);
    const initialization = await page.evaluate(() => (window.dataLayer || []).map(call => Array.from(call)));
    const guideConfig = {send_page_view:false, page_location:origin + routePath, page_referrer:'', ignore_referrer:true};
    const setIndex = initialization.findIndex(call => call[0] === 'set' && typeof call[1] === 'object');
    const configIndex = initialization.findIndex(call => call[0] === 'config');
    assert.ok(setIndex >= 0 && setIndex < configIndex);
    assert.deepEqual(initialization[setIndex][1], guideConfig);
    for (const [key, value] of Object.entries(guideConfig)) assert.equal(initialization[configIndex][2][key], value);
    await page.waitForFunction(() => !!document.querySelector('script[src*="googletagmanager.com/gtag/js"]'));
    assert.equal(trackerRequests.some(host => /metricool|google-analytics/.test(host)), false);

    // The vendor tag can also try to send runtime diagnostics. The guide
    // policy must keep both beacon-style requests and tracking pixels out.
    const directives = await page.evaluate(async () => {
      const blocked = new Set();
      const url = 'https://www.googletagmanager.com/a?test=isolated';
      const observe = event => {
        if (event.blockedURI.startsWith('https://www.googletagmanager.com')) {
          blocked.add(event.effectiveDirective);
        }
      };
      document.addEventListener('securitypolicyviolation', observe);
      try {
        await Promise.allSettled([
          fetch(url),
          new Promise(resolve => {
            const image = new Image();
            image.onload = image.onerror = resolve;
            image.src = url;
          })
        ]);
        return [...blocked].sort();
      } finally {
        document.removeEventListener('securitypolicyviolation', observe);
      }
    });
    assert.deepEqual(directives, ['connect-src', 'img-src']);

    if (!german && process.env.TOOLYA_BACKFORM_CAPTURE) {
      await page.locator('#calculator').screenshot({path: process.env.TOOLYA_BACKFORM_CAPTURE});
    }

    await page.locator('#toolya-consent-settings').click();
    await Promise.all([
      page.waitForNavigation(),
      consent.locator('.reject').click()
    ]);
    await page.waitForFunction(() => window.toolyaGuestAccess?.isVerified());
    await submit.click();
    assert.deepEqual(await eventCalls(page), []);
  } finally {
    await page.close();
  }
}

(async () => {
  const server = http.createServer(serve);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    const browser = await chromium.launch({executablePath: process.env.TOOLYA_CHROMIUM_PATH || undefined});
    try {
      for (const language of ['de', 'en']) {
        await exercise(browser, origin, language);
        console.log(language + ': calculation, consent and suppressed tracking passed');
      }
    } finally { await browser.close(); }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
