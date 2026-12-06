import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wishesText} from '../../shared/toolya/i18n/wishes-copy.mjs';

test('empty cloud checkpoint view is translated in both directions', () => {
  const de = 'Keine Cloud-Ansicht ausgewählt.';
  const en = 'No cloud view selected.';
  assert.equal(wishesText(de, 'en'), en);
  assert.equal(wishesText(en, 'de'), de);
  assert.equal(wishesText(de, 'de'), de);
  assert.equal(wishesText(en, 'en'), en);
  assert.equal(wishesText('Meine private Ansicht', 'en'), 'Meine private Ansicht');
});
