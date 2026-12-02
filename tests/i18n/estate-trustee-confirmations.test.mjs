import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estateText} from '../../shared/toolya/i18n/estate-copy.mjs';

test('estate protection and contact confirmations translate reversibly', () => {
  const pairs = [
    ['Bestehenden Tresor schützen', 'Protect existing vault'],
    ['Schlüssel erneuern?', 'Renew key?'],
    ['Vertrauensperson entfernen?', 'Remove trusted person?'],
    ['Du kannst die Kontaktdaten auch von Hand eingeben.', 'You can also enter the contact details manually.']
  ];
  for (const [de, en] of pairs) {
    assert.equal(estateText(de, 'en'), en);
    assert.equal(estateText(en, 'de'), de);
  }
});

test('named trustee confirmation preserves the name exactly', () => {
  for (const name of ['Müller $& <Test>', 'Schlüssel erneuern?', 'A\nB']) {
    const pairs = [
      ['Der bisherige Schlüssel von '+name+' wird nach der Online-Bestätigung ungültig. Gib danach den neuen Schlüssel weiter.', 'The existing key for '+name+' will become invalid after online confirmation. Share the new key afterwards.'],
      [name+' kann danach keine neuen Zugriffe mehr beginnen. Bereits gespeicherte Kopien bleiben erhalten.', name+' will no longer be able to initiate new access. Previously saved copies remain intact.']
    ];
    for (const [de, en] of pairs) {
      assert.equal(estateText(de, 'en'), en);
      assert.equal(estateText(en, 'de'), de);
    }
  }
  assert.equal(estateText('Unbekannter Fehler abc123', 'en'), 'Unbekannter Fehler abc123');
});
