import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceReportHtml} from '../tools/estate/folder-practice.mjs';

// Gap closed: P1 #15 (premium-shop-passes.md, Nachlass · Version 2) — the
// two-person rehearsal is only covered by the Playwright premium panel
// (tests/premium-panel.cjs). Its report function practiceReportHtml(), which
// turns the jointly confirmed steps into the offline printable result, had
// no Node-level test. This test pins the report contract: joint confirmation
// count, hints only for still-open steps, both languages, the privacy
// invariants (fixed statements only, no vault/account/free-text data, CSP
// default-src 'none') and rejection of invalid result sets.
// Honest limits: the interactive mountPractice() flow (cumulative progress
// across rounds, retry of open steps, restart clearing progress) needs a DOM
// and stays covered only by the browser panel test; the independent pair
// tests with real people (register #14/#16) remain open and are not replaced
// by this test. Synthetic data only — the function takes step indices only.

const DE_HINTS = [
  'Schreibt den Raum auf die Karte.',
  'Ergänzt Regal, Fach und Ordnerfarbe.',
  'Kennzeichnet den Umschlag deutlich mit „Test“.',
  'Entfernt persönliche Daten und Zugangscodes.'
];
const EN_HINTS = [
  'Write the room on the card.',
  'Add the shelf, compartment and folder colour.',
  'Clearly mark the envelope “Test”.',
  'Remove personal information and access codes.'
];

test('rehearsal report with no confirmed steps shows 0 / 4 and every hint (DE)', () => {
  const html = practiceReportHtml([]);
  assert.match(html, /<html lang="de">/);
  assert.match(html, /<title>Ergebnis der Zweierprobe<\/title>/);
  assert.match(html, /Gemeinsam bestätigt: 0 \/ 4/);
  assert.equal((html.match(/<strong>Offen<\/strong>/g) || []).length, 4);
  assert.equal((html.match(/<strong>Bestätigt<\/strong>/g) || []).length, 0);
  for (const hint of DE_HINTS) assert.ok(html.includes(hint), 'missing hint: ' + hint);
  // Disclaimer: rehearsal only, no real access or legal authority proven.
  assert.match(html, /Keine echten Zugriffsrechte geprüft/);
  assert.match(html, /Kein Nachweis einer rechtlichen Vollmacht/);
});

test('rehearsal report with partial confirmation hides hints of confirmed steps only (DE)', () => {
  const html = practiceReportHtml([0, 2]);
  assert.match(html, /Gemeinsam bestätigt: 2 \/ 4/);
  assert.equal((html.match(/<strong>Bestätigt<\/strong>/g) || []).length, 2);
  assert.equal((html.match(/<strong>Offen<\/strong>/g) || []).length, 2);
  assert.ok(!html.includes(DE_HINTS[0]), 'confirmed step 0 must not show its hint');
  assert.ok(html.includes(DE_HINTS[1]), 'open step 1 must show its hint');
  assert.ok(!html.includes(DE_HINTS[2]), 'confirmed step 2 must not show its hint');
  assert.ok(html.includes(DE_HINTS[3]), 'open step 3 must show its hint');
  // Index order does not matter: the joint result is a set, not a sequence.
  assert.equal(practiceReportHtml([2, 0]), html);
});

test('rehearsal report with all steps confirmed shows 4 / 4 and no hints (EN)', () => {
  const html = practiceReportHtml([0, 1, 2, 3], true);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>Two-person rehearsal result<\/title>/);
  assert.match(html, /Confirmed together: 4 \/ 4/);
  assert.equal((html.match(/<strong>Confirmed<\/strong>/g) || []).length, 4);
  assert.equal((html.match(/<strong>Open<\/strong>/g) || []).length, 0);
  for (const hint of EN_HINTS) assert.ok(!html.includes(hint), 'unexpected hint: ' + hint);
  assert.match(html, /Actual access permissions were not tested/);
  assert.match(html, /Not proof of legal authority/);
});

test('rehearsal report is a self-contained offline document with fixed content only', () => {
  const html = practiceReportHtml([1]);
  assert.match(html, /default-src &apos;none&apos;/);
  assert.ok(!/<script/i.test(html), 'report must not contain scripts');
  assert.ok(!/\s(?:src|href)=/i.test(html), 'report must not reference external resources');
  // Deterministic: same indices always produce the identical document —
  // no timestamp, name or other variable data can leak into the result.
  assert.equal(practiceReportHtml([1]), html);
  assert.equal(practiceReportHtml([1], true), practiceReportHtml([1], true));
});

test('rehearsal report rejects invalid result sets instead of rendering them', () => {
  for (const bad of [null, undefined, '0,1', [1, 1], [4], [-1], [1.5], ['1'], [0, 0, 2]]) {
    assert.throws(() => practiceReportHtml(bad), /invalid-practice-result/, 'accepted: ' + JSON.stringify(bad));
  }
});
