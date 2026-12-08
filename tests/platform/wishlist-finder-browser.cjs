/* Isolated admin flow. The browser uses only local pages and intercepted API responses. */
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const root = process.cwd();
  const mime = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
  const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + req.url.split('?')[0]);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader('Content-Type', mime[path.extname(file)] || 'text/html');
    res.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/google-chrome',
      args: ['--no-sandbox']
    });
    const page = await browser.newPage();
    const calls = [];
    let status = 'new';
    let allowAdmin = true;
    let searchConfigured=false;
    const searchRequests=[];
    const discoveryActions=[];
    let runNumber=0,steps=0,run;
    const row = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Isolierter Verein',
      wishlist_url: 'https://www.amazon.de/hz/wishlist/ls/ABC?tag=duhrrom-21',
      logo_url: '',
      email: 'fixture@example.org',
      source_url: 'https://example.org/',
      country: 'Luxemburg',
      found_at: '2026-11-17T00:00:00Z'
    };
    await page.addInitScript(() => {
      Object.defineProperty(window, 'supabase', {
        configurable: true,
        value: {
          createClient: () => ({
            auth: {
              getSession: async () => ({ data: { session: { access_token: 'isolated-fixture' } } }),
              onAuthStateChange: () => {}
            }
          })
        },
        writable: false
      });
    });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if(url.href==='https://example.org/fixture-image.svg')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="160" height="120" fill="#4669aa"/></svg>'});
      if (url.origin !== 'https://yheogmeaosuigyaxkwth.supabase.co') return route.abort();
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
      };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (!allowAdmin) return route.fulfill({ status: 403, headers, json: { error: 'Zugriff verweigert.' } });
      if (url.pathname.endsWith('/admin-stats')) return route.fulfill({ headers, json: { sources: [], metrics: [] } });
      const body = JSON.parse(route.request().postData() || '{}');
      calls.push(body);
      if(body.action==='guided_snapshot_get')return route.fulfill({headers,json:{snapshot:null}});
      if(body.action==='guided_preview_targets')return route.fulfill({headers,json:{targets:[{kind:'homepage',url:'https://example.org/'},{kind:'amazon',url:row.wishlist_url}]}});
      if(body.action==='guided_snapshot_save'||body.action==='guided_feedback')return route.fulfill({headers,json:{ok:true}});
      if(body.action==='guided_start'){
        discoveryActions.push('start');searchRequests.push(body.filters);steps=0;
        run={id:'fixture-'+ ++runNumber,status:'active',planned:1,filters:{countries:body.filters.countries||[]},
          counts:{queries:0,sources:0,lists:0,match:0,failed:0,category:0,countryUnknown:0}};
        return route.fulfill({headers,json:{run}});
      }
      if(body.action==='guided_step'){
        discoveryActions.push('step');
        if(++steps===2){
          run.status='complete';
          Object.assign(run.counts,{sources:2,lists:2,match:1,countryUnknown:1});
        }
        run.counts.queries=1;
        return route.fulfill({headers,json:{run}});
      }
      if(body.action==='guided_view'){
        const data={key:'ABC',name:'Isolierter Verein',reason:'match',countryEvidence:{value:'Luxemburg',source:row.source_url},
          platform:'Amazon',health:'public',countryCode:'LU',source:row.source_url,url:row.wishlist_url,
          sources:[{url:row.source_url,evidence:'Hier ist unsere Beispiel-Wunschliste'}],categories:['creator'],occasions:[],candidate:{...row,status}};
        return route.fulfill({headers,json:{run,offset:0,total:1,rows:[body.view==='unknown'?{...data,reason:'countryUnknown',countryEvidence:null}:data]}});
      }
      if (body.action === 'dismiss') {
        status = 'dismissed';
        return route.fulfill({ headers, json: { ok: true, dismissed: 1 } });
      }
      if (body.action === 'restore') {
        status = 'new';
        return route.fulfill({ headers, json: { ok: true } });
      }
      if (body.action === 'publish') {
        status = 'published';
        return route.fulfill({ headers, json: { published: 1, duplicates: 0 } });
      }
      return route.fulfill({ headers, json: { configured: searchConfigured, quota:{remaining:677}, rows: body.status === status || body.status === 'all' && status !== 'dismissed' ? [{ ...row, status }] : [], health: { total: 66, http_reachable: 4, review: 1, unknown: 2, not_checked: 59 }, healthReview: [{ profile_id: row.id, name: 'Isolierter Verein', http_status: 404 }] } });
    });

    const checkNavigation = async (linkName, evidence, extraLinkName) => {
      const backLink = page.getByRole('link', { name: linkName, exact: true });
      for (const width of [320, 768, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        const layout = await page.evaluate(() => ({
          width: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          overflowing: [...document.querySelectorAll('body *')]
            .filter(element => !element.closest('.indexing-scroll') && element.getBoundingClientRect().right > innerWidth + 1)
            .slice(0, 10)
            .map(element => element.id || element.className || element.tagName)
        }));
        assert.ok(layout.scrollWidth <= width, evidence + ': ' + JSON.stringify(layout));
        assert.ok((await backLink.boundingBox()).height >= 44, 'admin navigation has a 44 px target');
        if (extraLinkName) {
          const source = page.getByRole('link', { name: extraLinkName, exact: true });
          assert.ok((await source.boundingBox()).height >= 44, 'source link has a 44 px target');
        }
        await backLink.focus();
        assert.equal(await backLink.evaluate(link => getComputedStyle(link).outlineStyle), 'solid');
        await page.screenshot({ path: 'test-results/' + evidence + '-' + width + '.png' });
      }
    };

    await page.goto(origin + '/admin-stats-dashboard/wishlist-finder.html');
    await page.locator('#finder').waitFor({ state: 'visible' });
    await page.getByText('Suchdienst und Linkprüfung',{exact:true}).click();
    assert.match(await page.locator('#healthStatus').innerText(), /66 erfasst.*1 zur manuellen Prüfung/);
    assert.match(await page.locator('#healthReview a').innerText(), /Isolierter Verein.*HTTP 404/);
    assert.equal(await page.locator('#start').isDisabled(), true);
    await page.locator('.finder-row > img').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const src = document.querySelector('.finder-row > img')?.getAttribute('src') || '';
      return src.includes('toolya_wishlist_turquoise');
    });
    await checkNavigation('← Admin-Dashboard', 'finder-navigation', 'Quelle ↗');
    await page.getByRole('button', {name:'Fund ausblenden: Isolierter Verein'}).click();
    await page.locator('.finder-row').waitFor({state:'detached'});
    assert.equal(calls.filter(call => call.action === 'dismiss').length,1);
    await page.locator('#filter').selectOption('dismissed');
    await page.getByRole('button', {name:'Fund wieder anzeigen: Isolierter Verein'}).click();
    await page.waitForFunction(() => document.getElementById('result').textContent === 'Fund wieder zu den neuen Funden verschoben.');
    await page.locator('#filter').selectOption('new');
    await page.locator('.finder-row').waitFor({state:'visible'});
    assert.equal(calls.filter(call => call.action === 'restore').length,1);
    await page.locator('#publish').click();
    assert.match(await page.locator('#result').innerText(), /Noch keine Wunschlisten ausgewählt/);
    await page.locator('#selectAll').click();
    assert.match(await page.locator('#selection').innerText(), /1 von 1 sichtbaren neuen Wunschlisten ausgewählt/);

    // Actual selected-row downloads, no discovery API writes or private fixture mutation.
    const {parseCsv}=await import('../../supabase/functions/wishlist-discovery/model.mjs');
    const exportCalls=calls.length;
    const expected={name:row.name,type:'',logo_url:row.logo_url,wishlist_url:row.wishlist_url,email:row.email,source_url:row.source_url,country:row.country,found_at:row.found_at,status:'new'};
    const baseline={};
    for(const lang of ['en','de']){
      await page.locator('[data-admin-locale="'+lang+'"]').click();
      assert.equal(await page.locator('[data-admin-locale="'+lang+'"]').getAttribute('aria-pressed'),'true');
      for(const kind of ['csv','json']){
        const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#'+kind).click()]);
        assert.equal(download.suggestedFilename(),'toolya-wunschlisten.'+kind);
        const content=fs.readFileSync(await download.path(),'utf8');
        assert.deepEqual(kind==='csv'?parseCsv(content):JSON.parse(content),[expected]);
        if(lang==='en')baseline[kind]=content;else assert.equal(content,baseline[kind]);
      }
      assert.equal(await page.locator('.finder-row > input[type=checkbox]').isChecked(),true);
    }
    assert.equal(calls.length,exportCalls);
    console.log('Admin CSV/JSON actual downloads passed in DE/EN with stable schema and no API calls.');

    await page.locator('[data-admin-locale="en"]').click();
    const confirmation = page.waitForEvent('dialog');
    const publicationClick = page.locator('#publish').click();
    const publication = await confirmation;
    assert.match(publication.message(), /for all 1 selected findings\?\n\nA source page heading/);
    await publication.accept();
    await publicationClick;
    await page.waitForFunction(() => document.getElementById('result').textContent ===
      '1 wish lists published; 0 existing entries skipped. Open the public wish list directory to see the entries.');
    await page.locator('[data-admin-locale="de"]').click();
    assert.match(await page.locator('#result').innerText(), /1 Wunschlisten veröffentlicht/);
    assert.equal(calls.filter(call => call.action === 'publish').length, 1);
    assert.equal(await page.locator('#publish').isDisabled(), false);
    await page.locator('#publish').click();
    assert.match(await page.locator('#result').innerText(), /Noch keine Wunschlisten ausgewählt/);
    await page.reload();
    await page.locator('#finder').waitFor({ state: 'visible' });
    await page.locator('#filter').selectOption('published');
    assert.match(await page.locator('.finder-row').innerText(), /Veröffentlicht/);

    await page.goto(origin + '/admin-stats-dashboard/wishlist-finder.html?embedded=1&lang=de');
    await page.locator('#finder').waitFor({ state: 'visible' });
    assert.equal(await page.locator('body > header').isVisible(),false);
    assert.equal(await page.locator('.amazon-admin-nav').isVisible(),false);
    assert.equal(await page.locator('#guidedFinder').isVisible(),true);
    assert.equal(await page.locator('#stop').isVisible(),false);
    assert.equal(await page.locator('#admin-import').isVisible(),false);
    await page.goto(origin + '/admin-stats-dashboard/index.html');
    await page.locator('#panel').waitFor({ state: 'visible' });
    await checkNavigation('← Mein Dashboard', 'stats-navigation');
    assert.match(await page.locator('#tool-ranking').innerText(), /Noch keine auswertbaren Tool-Starts/);

    searchConfigured=true;
    await page.goto(origin+'/admin-stats-dashboard/wishlist-finder.html?lang=de');
    await page.locator('#finder').waitFor({state:'visible'});
    await page.getByRole('button',{name:'Podcasts',exact:true}).click();
    assert.equal(await page.getByLabel('Was möchtest du finden?').inputValue(),'Podcast');
    await page.getByLabel('Was möchtest du finden?').fill('Podcast, Studio');
    await page.getByText('Länder eingrenzen (optional)',{exact:true}).click();
    await page.getByText('Weitere Suchfilter',{exact:true}).click();
    await page.getByLabel('Schweiz',{exact:true}).check();
    await page.getByLabel('Creator & Podcasts',{exact:true}).check();
    for(let i=0;i<2;i++){
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.getElementById('progress').textContent.includes('Abgeschlossen'));
      await page.waitForFunction(()=>!document.getElementById('start').disabled);
    }
    assert.equal(searchRequests.length,2);
    assert.deepEqual(searchRequests[0].countries,['CH']);
    assert.deepEqual(searchRequests[0].categories,['creator']);
    assert.equal(searchRequests[0].terms,'Podcast, Studio');
    assert.deepEqual(discoveryActions,['start','step','step','start','step','step']);
    await page.locator('.guided-results').getByRole('link',{name:'Länderbeleg: Luxemburg'}).waitFor();
    await page.locator('.guided-results').getByRole('button',{name:'Von hier aus weitersuchen'}).click();
    assert.equal(await page.getByLabel('Auf dieser Website suchen').inputValue(),row.source_url);
    await page.getByLabel('Ansicht',{exact:true}).selectOption('unknown');
    await page.locator('.guided-results').getByText('Land nicht belegt').waitFor();
    await page.setViewportSize({width:320,height:900});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'guided search fits on a 320 px viewport');
    console.log('PASS: guided filters, bounded steps, evidence, rerouting and mobile layout.');
    status='new';
    await page.goto(origin+'/admin-stats-dashboard/wishlist-finder.html?lang=de');
    await page.locator('#finder').waitFor({state:'visible'});
    const finding=page.locator('.finder-row');
    await finding.getByText('Bild und Kategorie prüfen',{exact:true}).click();
    await finding.getByLabel('Profilbild per URL hinzufügen').fill('https://example.org/fixture-image.svg');
    await finding.getByRole('button',{name:'Bildvorschau anzeigen',exact:true}).click();
    await finding.locator('.guided-manual-preview').waitFor({state:'visible'});
    await finding.getByRole('button',{name:'Als Profilbild übernehmen',exact:true}).click();
    await page.waitForFunction(()=>!document.getElementById('start').disabled);
    assert.ok(calls.some(c=>c.action==='guided_feedback'&&c.kind==='manualImage'&&c.url==='https://example.org/fixture-image.svg'));
    await finding.getByText('Homepage- oder Amazon-Snapshot',{exact:true}).click();
    await finding.getByRole('button',{name:'Geeignete Vorschauseite finden',exact:true}).click();
    await finding.getByLabel('Vorschauquelle').waitFor({state:'visible'});
    assert.equal(await finding.getByLabel('Vorschauquelle').inputValue(),'0');
    const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=160;c.height=120;const x=c.getContext('2d');x.fillStyle='#42699d';x.fillRect(0,0,160,120);return c.toDataURL('image/png').split(',')[1]});
    await finding.getByLabel('Screenshot-Datei').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await finding.locator('.guided-snapshot img').last().waitFor({state:'visible'});
    await finding.getByRole('button',{name:'Screenshot zuschneiden',exact:true}).click();
    await finding.locator('.snapshot-crop').getByText('160 × 120 px',{exact:true}).waitFor({state:'visible'});
    await finding.getByLabel('Rechts',{exact:true}).fill('144');
    await finding.getByLabel('Unten',{exact:true}).fill('100');
    await finding.locator('.snapshot-crop').getByText('144 × 100 px',{exact:true}).waitFor({state:'visible'});
    await finding.getByRole('button',{name:'Ausschnitt übernehmen',exact:true}).click();
    await page.waitForFunction(()=>[...document.querySelectorAll('.guided-snapshot img')].some(i=>i.naturalWidth===144&&i.naturalHeight===100));
    await finding.getByLabel('Tatsächliche Seite geprüft; keine Sperrseite und keine privaten Inhalte').check();
    await finding.getByRole('button',{name:'Snapshot speichern',exact:true}).click();
    await page.waitForFunction(()=>!document.getElementById('start').disabled);
    assert.ok(calls.some(c=>c.action==='guided_snapshot_save'&&c.kind==='homepage'&&c.approved===false&&c.imageData.startsWith('data:image/jpeg;base64,')));
    console.log('PASS: manual profile image preview and genuine screenshot upload, private by default.');
    allowAdmin = false;
    await page.goto(origin+'/admin-stats-dashboard/index.html');
    await page.reload();
    await page.getByText('Zugriff verweigert:', { exact: false }).waitFor();
    assert.equal(await page.locator('#panel').isVisible(), false);
    await page.goto(origin + '/admin-stats-dashboard/wishlist-finder.html');
    await page.getByText('Zugriff verweigert.', { exact: true }).waitFor();
    assert.equal(await page.locator('#finder').isVisible(), false);
    console.log('Isolated admin UI: responsive navigation, denied access, empty state and publication fixture passed.');

    // Public settings and dashboard share the real browser presentation. No external
    // requests are allowed in this separate fresh context, including service workers.
    const settingsContext=await browser.newContext({serviceWorkers:'block'});
    try{
      await settingsContext.route('**/*', route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      const settingsPage=await settingsContext.newPage();
      const readStyle=locator=>locator.evaluate(node=>{
        const s=getComputedStyle(node);
        return Object.fromEntries(['display','paddingTop','paddingRight','paddingBottom','paddingLeft','borderTopWidth','borderTopColor','borderRadius','backgroundColor','color','fontSize','fontWeight','minHeight','lineHeight'].map(k=>[k,s[k]]));
      });
      for(const width of [320,768,1440]){
        await settingsPage.setViewportSize({width,height:900});
        let reference;
        for(const [url,trigger,backupId] of [
          ['/dashboard/index.html','#settingsBtn',null],
          ['/tools/wishes/public.html','#settingsBtn','#wishlistBackupSettings']
        ]){
          await settingsPage.goto(origin+url);
          const modal=settingsPage.locator('#settingsModal');
          await modal.locator('.ty-pwa-settings').waitFor({state:'attached'});
          await settingsPage.locator(trigger).click();
          await modal.waitFor({state:'visible'});
          const backup=backupId?modal.locator(backupId):modal.locator('details[data-settings-section=backup]');
          const summary=backup.locator(':scope > summary');
          const content=backup.locator(':scope > .ty-unified-settings-content');
          assert.equal(await backup.count(),1,'exactly one backup accordion');
          assert.equal(await backup.getAttribute('open'),null);
          assert.equal(await content.isVisible(),false);
          assert.equal(await summary.innerText(),'Datensicherung');
          const styles={group:await readStyle(backup),summary:await readStyle(summary)};
          if(!reference)reference=styles;
          else assert.deepEqual(styles,reference,'shared backup presentation at '+width+'px');
          assert.ok((await summary.boundingBox()).height>=44,'backup target at least 44px');
          await summary.focus();
          await summary.press('Enter');
          assert.equal(await content.isVisible(),true,'keyboard opens backup');
          assert.equal(await content.locator('a[href="/?settings=1#datensicherung"]').count(),1);
          const fits=await modal.locator('.ty-unified-settings-panel').evaluate(p=>p.scrollWidth<=p.clientWidth+1 && p.getBoundingClientRect().width<=innerWidth);
          assert.equal(fits,true,'settings fit viewport '+width);
          await summary.click();
          assert.equal(await content.isVisible(),false,'pointer closes backup');
          for(const id of ['loginEmail','loginPassword','forgotPassword','registerUser','loginSubmit','logoutUser','passwordRecoveryPanel'])assert.equal(await modal.locator('#'+id).count(),1,'preserve '+id);
          assert.equal(await modal.locator('details.toolya-appearance').count(),1);
          assert.equal(await modal.locator('.ty-pwa-settings').count(),1);
          await settingsPage.screenshot({path:'test-results/settings-'+(backupId?'wishlist':'dashboard')+'-'+width+'.png'});
          await modal.locator('#closeSettingsBtn').click();
          assert.equal(await modal.isVisible(),false);
        }
      }
      console.log('PASS: real dashboard and Wishlist settings, shared styles, 320/768/1440px, keyboard/pointer backup accordion and preserved account controls; no external requests');
    }finally{await settingsContext.close();}

  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
