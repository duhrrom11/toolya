import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

for (const tool of ['car','pet-health']) {
 test(`${tool}: help caption follows the language without resetting open state`, async () => {
  const html = await readFile(new URL(`../../tools/${tool}/index.html`, import.meta.url), 'utf8');
  const {document} = parseHTML(html);
  const window = {__toolyaUILocale:'en'};
  const source = html.match(/function syncHelpToggleLocale\(\) \{[\s\S]*?function toggleHelp\(\) \{[\s\S]*?\n        \}/)?.[0];
  assert.ok(source);
  const api = runInNewContext(source + '\n;({syncHelpToggleLocale,toggleHelp})', {document,window});
  const caption = document.querySelector('#helpToggleBtn span');
  const box = document.getElementById('helpBox');
  api.syncHelpToggleLocale();
  assert.equal(caption.textContent,'Show help and guide');
  api.toggleHelp();
  assert.equal(caption.textContent,'Hide help and guide');
  assert.equal(box.classList.contains('hidden'),false);
  window.__toolyaUILocale='de';
  api.syncHelpToggleLocale();
  assert.equal(caption.textContent,'Hilfe & Anleitung ausblenden');
  assert.equal(box.classList.contains('hidden'),false);
  api.toggleHelp();
  assert.equal(caption.textContent,'Hilfe & Anleitung anzeigen');
  assert.equal(box.classList.contains('hidden'),true);
  assert.equal(document.querySelector('#helpToggleBtn span'),caption);
  assert.match(html,/toolya:locale-change', \(\) => \{\s+syncHelpToggleLocale\(\)/);
 });
}

for (const [tool,de,en] of [['car','Fahrzeugfoto vergrößern','Enlarge vehicle photo'],['pet-health','Haustierfoto vergrößern','Enlarge pet photo'],['meters','Zählerfoto vergrößern','Enlarge meter photo']]) {
 test(`${tool}: dynamically rendered photo button has an accessible name in either language`, async () => {
  const html = await readFile(new URL(`../../tools/${tool}/index.html`, import.meta.url), 'utf8');
  const expression = html.match(/class="b3-photo-trigger" aria-label="\$\{([^{}]+)\}"/)?.[1];
  assert.ok(expression);
  for (const [locale,expected] of [['en',en],['de',de]]) {
   assert.equal(runInNewContext(expression,{window:{__toolyaUILocale:locale}}),expected);
  }
 });
}
