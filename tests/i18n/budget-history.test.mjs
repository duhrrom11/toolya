import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {applyToolInterfaceLocale} from '../../shared/toolya/i18n/interface.mjs';
import {mountBulkEdit} from '../../tools/budget/budget-bulk-ui.mjs';
import {mountRelations} from '../../tools/budget/budget-relations-ui.mjs';
import {mountPlanning} from '../../tools/budget/budget-planning-ui.mjs';
import {mountIntegrations} from '../../tools/budget/budget-integrations-ui.mjs';
import {mountHousehold} from '../../tools/budget/budget-household-ui.mjs';

const sections = [
 [mountBulkEdit, 'Buchungen gesammelt bearbeiten', 'Edit multiple transactions'],
 [mountRelations, 'Buchungen aufteilen und verknüpfen', 'Split and link transactions'],
 [mountPlanning, 'Finanzplanung', 'Financial planning'],
 [mountIntegrations, 'Verbindungen zu Toolya-Werkzeugen', 'Connections to Toolya tools'],
 [mountHousehold, 'Gemeinsame Haushaltskasse', 'Shared household budget'],
];

test('late-mounted budget history summaries follow initial locale and subsequent language switches', () => {
 const {document, window: dom} = parseHTML('<html><body></body></html>');
 const previousDocument = globalThis.document;
 const previousWindow = globalThis.window;
 const locale = {__toolyaUILocale:'en'};
 globalThis.document = document;
 globalThis.window = locale;
 try {
  const summaries = sections.map(([mount, de, en]) => {
   const root = document.createElement('section');
   document.body.append(root);
   // Closed panels must not call any cloud APIs.
   const offline = new Proxy({}, {get(){throw Error('Unexpected cloud access');}});
   mount(root, offline, offline);
   const summary = root.querySelector('summary');
   assert.ok(summary);
   assert.equal(summary.textContent, en);
   return summary;
  });
  const switchTo = language => {
   locale.__toolyaUILocale = language;
   // Match tool-entry ordering: interface pass first, then locale event.
   applyToolInterfaceLocale(document, 'budget', language);
   document.dispatchEvent(new dom.Event('toolya:locale-change'));
  };
  switchTo('de');
  summaries.forEach((node, i) => assert.equal(node.textContent, sections[i][1]));
  switchTo('en');
  summaries.forEach((node, i) => assert.equal(node.textContent, sections[i][2]));
 } finally {
  if(previousDocument === undefined) delete globalThis.document;
  else globalThis.document = previousDocument;
  if(previousWindow === undefined) delete globalThis.window;
  else globalThis.window = previousWindow;
 }
});

test('static empty transaction history is reversible in both locales', () => {
 const source = readFileSync(new URL('../../tools/budget/index.html', import.meta.url), 'utf8');
 const match = source.match(/<p\b[^>]*>Noch keine Buchungen vorhanden\.<\/p>/);
 assert.ok(match, 'real empty-state paragraph exists');
 const {document} = parseHTML('<html><body><div id="receiptsList">'+match[0]+'</div></body></html>');
 const empty = document.querySelector('#receiptsList p');
 assert.equal(empty.textContent, 'Noch keine Buchungen vorhanden.');
 applyToolInterfaceLocale(document, 'budget', 'en');
 assert.equal(empty.textContent, 'No transactions yet.');
 applyToolInterfaceLocale(document, 'budget', 'de');
 assert.equal(empty.textContent, 'Noch keine Buchungen vorhanden.');
});
