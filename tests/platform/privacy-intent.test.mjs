import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('parking asks for location only after the explicit GPS action', () => {
  const html = read('tools/parking/index.html');
  assert.match(html, /id="saveParkingGpsBtn" onclick="saveParkingSession\(true\)"/);
  assert.match(html, /Your location is requested only when you tap this button/);
  assert.match(html, /Dein Standort wird nur abgefragt, wenn du diese Schaltfläche antippst/);
  assert.match(html, /if\(requireGps&&navigator\.geolocation\)/);
  assert.match(html, /else if\(requireGps\)unavailable\(\);\s*else void finish\(null\);/);
});

test('sensitive vehicle, pet, loan and estate fields explain purpose and privacy', () => {
  for (const [file, terms] of [
    ['tools/car/index.html', ['Kennzeichen', 'Datenschutzhinweise', 'Unterlagen']],
    ['tools/pet-health/index.html', ['Chipnummer', 'Datenschutzhinweise']],
    ['tools/loans/index.html', ['Telefonnummer', 'Datenschutzhinweise']],
    ['tools/estate/index.html', ['verschlüsselt gespeichert']]
  ]) {
    const html = read(file);
    for (const term of terms) assert.ok(html.includes(term), `${file} should explain ${term}`);
  }
});
