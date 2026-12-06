import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {applyToolInterfaceLocale} from '../../shared/toolya/i18n/interface.mjs';

const cases = [
  [
    "moving",
    'label[for="tagFilter"] span',
    null,
    "Inventar nach Kennzeichnung filtern",
    "Filter inventory by label"
  ],
  [
    "housemates",
    'label[for="filterType"] span',
    null,
    "Buchungen nach Typ filtern",
    "Filter transactions by type"
  ],
  [
    "plants",
    'label[for="invItemQty"] span',
    null,
    "Menge",
    "Quantity"
  ],
  [
    "plants",
    "#amazonSeedSearch",
    null,
    "🛒 Saatgut auf Amazon suchen",
    "🛒 Search for seeds on Amazon"
  ],
  [
    "car",
    "#carName",
    "placeholder",
    "Fahrzeugname (z.B. Familien-Golf)",
    "Vehicle name (e.g. family car)"
  ],
  [
    "car",
    "#carName",
    "aria-label",
    "Fahrzeugname (z.B. Familien-Golf)",
    "Vehicle name"
  ],
  [
    "car",
    "#carPlate",
    "placeholder",
    "Kennzeichen (z.B. B-AB 1234)",
    "Registration number (e.g. B-AB 1234)"
  ],
  [
    "car",
    "#carPlate",
    "aria-label",
    "Kennzeichen (z.B. B-AB 1234)",
    "Registration number"
  ],
  [
    "car",
    "#carKm",
    "placeholder",
    "KM-Stand (z.B. 125000)",
    "Odometer reading (e.g. 125000)"
  ],
  [
    "car",
    "#carKm",
    "aria-label",
    "KM-Stand (z.B. 125000)",
    "Odometer reading"
  ],
  [
    "car",
    "#eventTitle",
    "placeholder",
    "Bezeichnung (z.B. Vollkasko Jahresbeitrag)",
    "Description (e.g. annual insurance premium)"
  ],
  [
    "car",
    "#eventTitle",
    "aria-label",
    "Bezeichnung (z.B. Vollkasko Jahresbeitrag)",
    "Description"
  ],
  [
    "car",
    "#tireLocation",
    "placeholder",
    "Lagerort (z.B. Keller Ecke 2)",
    "Storage location (e.g. basement shelf)"
  ],
  [
    "car",
    "#tireLocation",
    "aria-label",
    "Lagerort (z.B. Keller Ecke 2)",
    "Storage location"
  ],
  [
    "car",
    "#tireDot",
    "placeholder",
    "DOT / Jahr (z.B. 2223)",
    "DOT / year (e.g. 2223)"
  ],
  [
    "car",
    "#tireDot",
    "aria-label",
    "DOT / Jahr (z.B. 2223)",
    "DOT / year"
  ],
  [
    "pet-health",
    "#petName",
    "aria-label",
    "Name des Haustiers (z.B. Luna)",
    "Pet name"
  ],
  [
    "pet-health",
    "#petSpecies",
    "placeholder",
    "Tierart / Rasse (z.B. Hund / Labrador)",
    "Species / breed (e.g. dog / Labrador)"
  ],
  [
    "pet-health",
    "#petSpecies",
    "aria-label",
    "Tierart / Rasse (z.B. Hund / Labrador)",
    "Species / breed"
  ],
  [
    "pet-health",
    "#medName",
    "placeholder",
    "Medikament / Vorrat (z.B. Zeckenschutz)",
    "Medicine / supplies (e.g. tick prevention)"
  ],
  [
    "pet-health",
    "#medName",
    "aria-label",
    "Medikament / Vorrat (z.B. Zeckenschutz)",
    "Medicine or supplies"
  ],
  [
    "pet-health",
    "#loginEmail",
    "placeholder",
    "E-Mail",
    "Email address"
  ],
  [
    "pet-health",
    "label[for=\"loginEmail\"] span",
    null,
    "E-Mail",
    "Email address"
  ],
  [
    "parking",
    "#parkDesc",
    "aria-label",
    "Standort / Parkhaus (z.B. P2 Innenstadt)",
    "Location / car park"
  ],
  [
    "loans",
    "#invTitle",
    "placeholder",
    "Bezeichnung (z.B. Bosch Bohrhammer)",
    "Description (e.g. Bosch hammer drill)"
  ],
  [
    "loans",
    "#invTitle",
    "aria-label",
    "Bezeichnung (z.B. Bosch Bohrhammer)",
    "Description"
  ],
  [
    "loans",
    "#itemDeposit",
    "placeholder",
    "z.B. 50.00",
    "e.g. 50.00"
  ],
  [
    "meters",
    "#meterValue",
    "placeholder",
    "z.B. 45230.5",
    "e.g. 45230.5"
  ]
];

for (const tool of new Set(cases.map(item => item[0]))) {
 test(`${tool}: production form hints and accessible labels switch to English and back`, async () => {
  const html = await readFile(new URL(`../../tools/${tool}/index.html`, import.meta.url), 'utf8');
  const {document} = parseHTML(html);
  const fields = cases.filter(item => item[0] === tool).map(([,selector,attribute,de,en]) => {
   const node = document.querySelector(selector);
   assert.ok(node, selector);
   const getText = () => attribute ? node.getAttribute(attribute) : node.textContent;
   assert.equal(getText(), de, selector);
   const value = node.value;
   return {selector,node,getText,value,de,en};
  });
  for (const locale of ['en','de','en','de']) {
   applyToolInterfaceLocale(document,tool,locale);
   for (const {selector,node,getText,value,de,en} of fields) {
    assert.equal(getText(),locale === 'en' ? en : de,selector);
    assert.equal(document.querySelector(selector),node, 'original control is retained');
    assert.equal(node.value,value, 'input value is not translated');
   }
  }
 });
}
