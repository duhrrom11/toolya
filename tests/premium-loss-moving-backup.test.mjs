import test from 'node:test';
import assert from 'node:assert/strict';
import {validateMovingSnapshot} from '../shared/toolya/cloud-controller.mjs';
import {createProject, createRoom, assignBox, updateStatus, readMoving} from '../tools/moving/moving-state.mjs';

// Gap closed: P0 #3 (premium-shop-passes.md) — for Moving, the specific
// browser proof after Premium loss only checks the exported backup content
// (tests/browser/premium-owner.spec.cjs, "Basic backup after Premium ends").
// A restore roundtrip of that backup through the real restore validation
// (saveData -> controller.replace -> validateMovingSnapshot) and rejection of
// corrupted moving data had no tool-specific test. Synthetic data only.

const inventory = () => ({
  locations: [{id: 5, name: 'Fixture cellar'}],
  boxes: [
    {id: 2, locId: 5, name: 'PRIVATE BOX', contents: []},
    {id: 7, locId: 5, name: 'OTHER BOX', contents: []},
  ],
});

function fixtureMove() {
  let data = createProject(inventory(), 'Fixture move', '2027-01-15');
  const project = data.moving.projects[0];
  data = createRoom(data, project.id, 'Fixture kitchen', 'Level B');
  data = createRoom(data, project.id, 'Fixture kitchen', 'Level A');
  const [roomB, roomA] = data.moving.rooms;
  data = assignBox(data, project.id, 2, roomB.id, 'first_day');
  data = assignBox(data, project.id, 7, roomA.id, 'normal');
  const first = data.moving.assignments.find(a => a.boxId === 2);
  data = updateStatus(data, first.id, 'packed');
  data = updateStatus(data, first.id, 'loaded');
  return data;
}

// Exactly what exportBackup() writes and importBackup()+saveData() accept:
// JSON.stringify(getData()) out, JSON.parse + controller validation back in.
const roundtrip = data => validateMovingSnapshot(JSON.parse(JSON.stringify(data)));

test('moving Basic backup survives Premium loss: export/restore roundtrip is lossless', () => {
  const before = fixtureMove();
  const restored = roundtrip(before);
  assert.deepEqual(restored, before);
  // Inventory, projects, same-named rooms on different floors and the
  // transport status history all survive — nothing is Premium-owned data.
  assert.deepEqual(restored.boxes.map(b => b.name), ['PRIVATE BOX', 'OTHER BOX']);
  assert.deepEqual(restored.moving.rooms.map(r => r.floor), ['Level B', 'Level A']);
  assert.equal(readMoving(restored).assignments.find(a => a.boxId === 2).status, 'loaded');
  assert.equal(readMoving(restored).assignments.length, 2);
});

test('legacy moving backup without a moving section stays restorable after Premium loss', () => {
  const legacy = inventory(); // backups created before the planner existed
  assert.deepEqual(roundtrip(legacy), legacy);
  assert.deepEqual(readMoving(roundtrip(legacy)), {schemaVersion: 1, projects: [], rooms: [], assignments: []});
});

test('corrupted moving backups are rejected on restore, original data untouched', () => {
  const before = fixtureMove();
  const corrupt = mutate => {
    const copy = JSON.parse(JSON.stringify(before));
    mutate(copy);
    return copy;
  };
  // Unknown schema version
  assert.throws(() => roundtrip(corrupt(c => { c.moving.schemaVersion = 2; })), /Unbekannte oder beschädigte Umzugsdaten/);
  // Assignment pointing at a room that does not exist
  assert.throws(() => roundtrip(corrupt(c => { c.moving.assignments[0].targetRoomId = '00000000-0000-4000-8000-000000000099'; })), /Ungültige Kistenzuordnung/);
  // Same box assigned twice in the active project
  assert.throws(() => roundtrip(corrupt(c => { c.moving.assignments.push({...c.moving.assignments[0], id: '00000000-0000-4000-8000-000000000098'}); })), /Mehrfachzuordnung/);
  // Two active projects at once
  assert.throws(() => roundtrip(corrupt(c => { c.moving.projects.push({...c.moving.projects[0], id: '00000000-0000-4000-8000-000000000097'}); })), /Nur ein aktiver Umzug erlaubt/);
  // The live data was never mutated by the rejected restore attempts.
  assert.deepEqual(roundtrip(before), before);
});
