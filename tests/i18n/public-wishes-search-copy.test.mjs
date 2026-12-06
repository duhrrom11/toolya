import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';

test('public wish list search and help copy is reversible', () => {
  for (const [de, en] of [
    ['Hilfe und Anleitung', 'Help and guide'],
    ['z. B. Erika Musterfrau oder Tierheim Musterstadt', 'e.g. Jane Smith or Riverside Animal Shelter']
  ]) {
    assert.equal(wishesText(de, 'en'), en);
    assert.equal(wishesText(en, 'de'), de);
  }
});
