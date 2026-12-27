import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePetHealthSnapshot} from '../shared/toolya/cloud-controller.mjs';

// Gap closed: P0 #3 (premium-shop-passes.md) — for Pet Health, the specific
// proof after Premium loss covers the exported backup content and the
// rejection of invalid medication backups (5f59e81, "Basic backup after
// Premium ends · pet-health"), but no valid restore roundtrip. This test
// covers the restore roundtrip through the real Node restore validation
// (validatePetHealthSnapshot, used by the pet-health cloud controller).
// Synthetic data only.
//
// Honest limit: validatePetHealthSnapshot is a structural check only —
// pets/events/meds must be arrays of objects; it does NOT validate field
// values of individual entries. The deeper medication check named in
// 5f59e81 lives in the browser import path of tools/pet-health/index.html
// and is NOT proven by this Node test.

const filled = () => ({
  pets: [
    {id: 1, name: 'Fixture cat', species: 'Katze', birthYear: 2021},
  ],
  events: [
    {id: 11, petId: 1, date: '2026-12-01', title: 'Fixture vet visit', kind: 'checkup'},
  ],
  meds: [
    {id: 21, petId: 1, name: 'Fixture medication', dose: '1 tablet', intervalDays: 30},
  ],
});

// Exactly what the backup export writes and the restore accepts:
// JSON.stringify(data) out, JSON.parse + controller validation back in.
const roundtrip = data => validatePetHealthSnapshot(JSON.parse(JSON.stringify(data)));

test('pet-health Basic backup survives Premium loss: export/restore roundtrip is lossless', () => {
  const before = filled();
  const restored = roundtrip(before);
  assert.deepEqual(restored, before);
  // Pet, diary event and medication plan survive unchanged — none of this
  // is Premium-owned data.
  assert.equal(restored.pets[0].name, 'Fixture cat');
  assert.equal(restored.events[0].petId, 1);
  assert.equal(restored.meds[0].petId, 1);
});

test('empty pet-health Basic state stays restorable after Premium loss', () => {
  const empty = {pets: [], events: [], meds: []};
  assert.deepEqual(roundtrip(empty), empty);
});

test('corrupted pet-health backups are rejected on restore, original data untouched', () => {
  const before = filled();
  const bad = [
    null,                                  // no data at all
    {pets: [], events: []},                // meds section missing
    {...before, pets: [null]},             // pet entry null
    {...before, events: null},             // events not an array
    {...before, meds: [false]},            // medication list not an object array
    {...before, meds: 'not-an-array'},      // medication list not an array at all
  ];
  for (const candidate of bad)
    assert.throws(() => roundtrip(candidate), /Ungültiger Haustier-Datenstand/);
  // The live data was never mutated by the rejected restore attempts.
  assert.deepEqual(roundtrip(before), before);
});
