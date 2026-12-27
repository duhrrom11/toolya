import test from 'node:test';
import assert from 'node:assert/strict';
import {validateMetersSnapshot} from '../shared/toolya/cloud-controller.mjs';

// Gap closed: P0 #3 (premium-shop-passes.md) — for Meters, the specific
// browser proof after Premium loss only checks the exported backup content
// (06ef445, "expired pass keeps the real meter records and backup available").
// A restore roundtrip of that backup through the real restore validation
// (validateMetersSnapshot, used by the meters cloud controller and the
// backup restore in shared/toolya/cloud-backup.mjs) had no tool-specific
// Premium-loss test. Synthetic data only.
//
// Honest limit: validateMetersSnapshot is a structural check only — it
// verifies that readings is an array of objects and tarifs is a plain
// object. It does NOT validate field values (type/date/value of a single
// reading). A field-level corrupted backup (e.g. value:'kaputt') is not
// rejected on this Node path, and this test does not claim otherwise.

const filled = () => ({
  readings: [
    {id: 1, type: 'Strom', name: 'Fixture main meter', date: '2026-11-15', value: 1000},
    {id: 2, type: 'Strom', name: 'Fixture main meter', date: '2026-12-15', value: 1500},
    {id: 3, type: 'Gas', name: 'Fixture gas meter', date: '2026-12-01', value: 420.5},
  ],
  tarifs: {
    Strom: {priceHT: 0.3, baseFee: 9.9},
    Gas: {priceHT: 0.11, baseFee: 6.5},
  },
});

// Exactly what the backup export writes and the restore accepts:
// JSON.stringify(data) out, JSON.parse + controller validation back in.
const roundtrip = data => validateMetersSnapshot(JSON.parse(JSON.stringify(data)));

test('meters Basic backup survives Premium loss: export/restore roundtrip is lossless', () => {
  const before = filled();
  const restored = roundtrip(before);
  assert.deepEqual(restored, before);
  // All readings (electricity and gas) and both tariffs survive unchanged —
  // none of this is Premium-owned data.
  assert.deepEqual(restored.readings.map(r => r.value), [1000, 1500, 420.5]);
  assert.deepEqual(Object.keys(restored.tarifs), ['Strom', 'Gas']);
});

test('empty meters Basic state stays restorable after Premium loss', () => {
  const empty = {readings: [], tarifs: {}};
  assert.deepEqual(roundtrip(empty), empty);
});

test('corrupted meters backups are rejected on restore, original data untouched', () => {
  const before = filled();
  const bad = [
    null,                                                    // no data at all
    [],                                                      // top-level array
    {readings: []},                                          // tarifs missing
    {readings: [], tarifs: []},                              // tarifs as array
    {readings: 'not-an-array', tarifs: {}},                  // readings not an array
    {readings: [null], tarifs: {}},                          // reading entry null
    {readings: [[]], tarifs: {}},                            // reading entry is an array
  ];
  for (const candidate of bad)
    assert.throws(() => roundtrip(candidate), /Ungültiger Zählerstände-Datenstand/);
  // The live data was never mutated by the rejected restore attempts.
  assert.deepEqual(roundtrip(before), before);
});
