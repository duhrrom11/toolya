#!/usr/bin/env node
'use strict';
// Generates one additional, machine-owned JSON-LD block per public guide page:
// BreadcrumbList, FAQPage (only from the visible FAQ section) and the matching
// WebApplication entity. Visible content stays the single source of truth.
//   node scripts/seo-structured-data.cjs          -> write
//   node scripts/seo-structured-data.cjs --check  -> fail if a page is out of date
const fs = require('node:fs');
const path = require('node:path');
const {parseHTML} = require('linkedom');

const root = path.resolve(__dirname, '..');
const origin = 'https://toolya.app';
const MARK = 'data-toolya-seo-graph';

// [German guide, English guide, app route, schema.org applicationCategory, German name, English name]
const GUIDES = [
  ['/amazon-wunschliste-veroeffentlichen/', '/en/publish-amazon-wishlist/', '/tools/wishes/public.html', 'ShoppingApplication', 'Toolya Amazon-Wunschlisten', 'Toolya Amazon Wish Lists'],
  ['/autokosten/', '/en/vehicle-costs/', '/tools/car/index.html', 'FinanceApplication', 'Toolya Autokosten-Rechner', 'Toolya Vehicle Costs'],
  ['/backform-rechner/', '/en/cake-pan-calculator/', '/tools/baking/index.html', 'LifestyleApplication', 'Toolya Backform-Rechner', 'Toolya Cake Pan Calculator'],
  ['/digitaler-nachlass/', '/en/digital-estate/', '/tools/estate/index.html', 'SecurityApplication', 'Toolya Digitaler Nachlass', 'Toolya Digital Estate'],
  ['/haushaltsbuch/', '/en/household-budget/', '/tools/budget/index.html', 'FinanceApplication', 'Toolya Haushaltsbuch', 'Toolya Household Budget'],
  ['/parkplatz-merker/', '/en/parking-spot/', '/tools/parking/index.html', 'TravelApplication', 'Toolya Parkplatz-Merker', 'Toolya Parking Spot'],
  ['/pflanzenpflege/', '/en/plant-care/', '/tools/plants/index.html', 'LifestyleApplication', 'Toolya Pflanzenpflege', 'Toolya Plant Care'],
  ['/tiergesundheit/', '/en/pet-health/', '/tools/pet-health/index.html', 'LifestyleApplication', 'Toolya Tiergesundheit', 'Toolya Pet Health'],
  ['/toolya-dashboard/', '/en/toolya-dashboard/', '/dashboard/', 'UtilitiesApplication', 'Toolya-Dashboard', 'Toolya Dashboard'],
  ['/umzugskisten/', '/en/moving-boxes/', '/tools/moving/index.html', 'UtilitiesApplication', 'Toolya Umzugskisten', 'Toolya Moving Boxes'],
  ['/verliehene-dinge/', '/en/lent-items/', '/tools/loans/index.html', 'UtilitiesApplication', 'Toolya Verliehene Dinge', 'Toolya Lent Items'],
  ['/wg-organisator/', '/en/roommate-organizer/', '/tools/housemates/index.html', 'UtilitiesApplication', 'Toolya WG-Organisator', 'Toolya Roommate Organizer'],
  ['/zaehlerstaende/', '/en/meter-readings/', '/tools/meters/index.html', 'UtilitiesApplication', 'Toolya Zählerstände', 'Toolya Meter Readings'],
];

const FAQ_HEADING = /^(häufige fragen|häufig gestellte fragen|frequently asked questions)/i;
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const fileFor = route => path.join(root, route.slice(1) + (route.endsWith('/') ? 'index.html' : ''));

function faqFrom(document) {
  const h2 = [...document.querySelectorAll('main h2, article h2, h2')].find(h => FAQ_HEADING.test(clean(h.textContent)));
  if (!h2) return [];
  const items = [];
  let current = null;
  for (let n = h2.nextElementSibling; n && n.tagName !== 'H2'; n = n.nextElementSibling) {
    if (n.tagName === 'H3') { current = {q: clean(n.textContent), a: []}; items.push(current); }
    else if (current && /^(P|UL|OL|DIV)$/.test(n.tagName)) current.a.push(clean(n.textContent));
  }
  return items.map(i => ({q: i.q, a: clean(i.a.join(' '))})).filter(i => i.q && i.a);
}

function graphFor(route, lang, appRoute, category, appName, homeName) {
  const {document} = parseHTML(fs.readFileSync(fileFor(route), 'utf8'));
  const url = origin + route;
  const h1 = clean(document.querySelector('h1')?.textContent);
  const home = lang === 'en' ? origin + '/en/' : origin + '/';
  const graph = [
    {
      '@type': 'BreadcrumbList',
      '@id': url + '#breadcrumb',
      itemListElement: [
        {'@type': 'ListItem', position: 1, name: homeName, item: home},
        {'@type': 'ListItem', position: 2, name: h1, item: url},
      ],
    },
    {
      '@type': 'WebApplication',
      '@id': origin + appRoute + '#app',
      name: appName,
      url: origin + appRoute,
      applicationCategory: category,
      operatingSystem: 'Web browser',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: {'@type': 'Offer', price: '0', priceCurrency: 'EUR'},
      publisher: {'@id': origin + '/legal.html#betreiber'},
    },
  ];
  const faq = faqFrom(document);
  if (faq.length) graph.push({
    '@type': 'FAQPage',
    '@id': url + '#faq',
    url,
    inLanguage: lang,
    mainEntity: faq.map(i => ({'@type': 'Question', name: i.q, acceptedAnswer: {'@type': 'Answer', text: i.a}})),
  });
  return {'@context': 'https://schema.org', '@graph': graph};
}

function render(graph) {
  return `<script type="application/ld+json" ${MARK}>${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>`;
}

// Tool pages: breadcrumb and app entity only. One URL serves both languages, so there is no separate hreflang target.
const TOOL_PAGES = GUIDES.filter(([, , app]) => /^\/tools\/(?!wishes|estate)[a-z-]+\/index\.html$/.test(app));
function toolGraph([guide, , app, category, name]) {
  const graph = graphFor(guide, 'de', app, category, name, 'Toolya')['@graph'].filter(n => n['@type'] === 'WebApplication');
  return {'@context': 'https://schema.org', '@graph': [{
    '@type': 'BreadcrumbList',
    '@id': origin + app + '#breadcrumb',
    itemListElement: [
      {'@type': 'ListItem', position: 1, name: 'Toolya', item: origin + '/'},
      {'@type': 'ListItem', position: 2, name, item: origin + app},
    ],
  }, ...graph]};
}
function applyTool(html, block) {
  const re = new RegExp(`\\n?<script type="application/ld\\+json" ${MARK}>[\\s\\S]*?</script>`);
  const without = html.replace(re, '');
  const canonical = without.match(/<link rel="canonical"[^>]*>/);
  if (!canonical) throw new Error('missing canonical');
  const i = canonical.index + canonical[0].length;
  return without.slice(0, i) + '\n' + block + without.slice(i);
}

function apply(html, block) {
  const re = new RegExp(`<script type="application/ld\\+json" ${MARK}>[\\s\\S]*?</script>\\n?`);
  const without = html.replace(re, '');
  const i = without.indexOf('</head>');
  if (i < 0) throw new Error('missing </head>');
  return without.slice(0, i) + block + '\n' + without.slice(i);
}

function main() {
const check = process.argv.includes('--check');
let stale = 0, written = 0;
for (const [de, en, app, category, deName, enName] of GUIDES) {
  for (const [route, lang, name, homeName] of [[de, 'de', deName, 'Toolya'], [en, 'en', enName, 'Toolya']]) {
    const file = fileFor(route);
    const html = fs.readFileSync(file, 'utf8');
    const next = apply(html, render(graphFor(route, lang, app, category, name, homeName)));
    if (next === html) continue;
    if (check) { stale++; console.error('stale structured data: ' + route); }
    else { fs.writeFileSync(file, next); written++; }
  }
}
for (const page of TOOL_PAGES) {
  const file = fileFor(page[2]), html = fs.readFileSync(file, 'utf8');
  const next = applyTool(html, render(toolGraph(page)));
  if (next === html) continue;
  if (check) { stale++; console.error('stale structured data: ' + page[2]); }
  else { fs.writeFileSync(file, next); written++; }
}
if (check) {
  console.log(`Structured data: ${GUIDES.length * 2} guide pages, ${TOOL_PAGES.length} tool pages, ${stale} stale`);
  process.exitCode = stale ? 1 : 0;
} else console.log(`Structured data: ${written} pages updated`);
}

if (require.main === module) main();
module.exports = {GUIDES, TOOL_PAGES, faqFrom, graphFor};
