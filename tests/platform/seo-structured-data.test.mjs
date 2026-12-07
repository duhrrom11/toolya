import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {parseHTML} from 'linkedom';

const root = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const require = createRequire(import.meta.url);
const {GUIDES} = require('../../scripts/seo-structured-data.cjs');
const graphOf = d => JSON.parse(d.querySelector('script[data-toolya-seo-graph]').textContent)['@graph'];

test('generated guide structured data is up to date', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('scripts/seo-structured-data.cjs', root)), '--check'], {encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr + run.stdout);
});

test('every guide page has breadcrumb, app entity and an FAQPage matching the visible questions', () => {
  const sitemap = read('sitemap.xml');
  for (const [de, en, app] of GUIDES) for (const route of [de, en]) {
    const {document: d} = parseHTML(read(route.slice(1) + 'index.html'));
    const graph = graphOf(d);
    const crumb = graph.find(n => n['@type'] === 'BreadcrumbList');
    assert.equal(crumb.itemListElement.at(-1).item, 'https://toolya.app' + route, route);
    assert.equal(crumb.itemListElement.at(-1).name, d.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(), route);
    const appNode = graph.find(n => n['@type'] === 'WebApplication');
    assert.equal(appNode.url, 'https://toolya.app' + app, route);
    assert.equal(appNode.offers.price, '0');
    const faq = graph.find(n => n['@type'] === 'FAQPage');
    assert.ok(faq, route + ' has no FAQPage');
    assert.ok(faq.mainEntity.length >= 2, route);
    const visible = new Set([...d.querySelectorAll('h3')].map(h => h.textContent.replace(/\s+/g, ' ').trim()));
    for (const q of faq.mainEntity) {
      assert.ok(visible.has(q.name), route + ' FAQ question not visible: ' + q.name);
      assert.ok(q.acceptedAnswer.text.length > 10, route);
    }
    assert.ok(sitemap.includes('<loc>https://toolya.app' + route + '</loc>'), route);
  }
});

test('magazine articles expose publication dates', () => {
  const routes = JSON.parse(read('docs/magazine/routes.json'));
  for (const lang of ['de', 'en']) for (const route of routes.editions[lang].articles) {
    const {document: d} = parseHTML(read(route.slice(1) + 'index.html'));
    const schema = JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent);
    assert.match(schema.datePublished, /^\d{4}-\d{2}-\d{2}$/, route);
    assert.match(schema.dateModified, /^\d{4}-\d{2}-\d{2}$/, route);
    const desc = d.querySelector('meta[name=description]').getAttribute('content');
    assert.ok(desc.length >= 100 && desc.length <= 160, route + ' description length ' + desc.length);
  }
});

test('every sitemap URL carries a lastmod date', () => {
  const entries = [...read('sitemap.xml').matchAll(/<loc>[^<]+<\/loc>(<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>)?/g)];
  assert.ok(entries.length > 0);
  for (const e of entries) assert.ok(e[1], 'missing lastmod: ' + e[0]);
});
