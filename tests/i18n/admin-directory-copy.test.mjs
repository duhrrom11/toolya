import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adminText} from '../../shared/toolya/i18n/admin-copy.mjs';
import {applyAdminLocale} from '../../shared/toolya/i18n/admin-dom.mjs';

const pairs = [
  [
    "Eigenständige Finder-Profile verwalten",
    "Manage standalone finder profiles"
  ],
  [
    "Diese Profile besitzen eine eigene öffentliche Identität.",
    "These profiles have their own public identity."
  ],
  [
    "Profile laden",
    "Load profiles"
  ],
  [
    "Sichtbarkeit",
    "Visibility"
  ],
  [
    "Privat / archiviert",
    "Private / archived"
  ],
  [
    "Nur per Link",
    "Link only"
  ],
  [
    "Öffentlich",
    "Public"
  ],
  [
    "Profilname",
    "Profile name"
  ],
  [
    "Land",
    "Country"
  ],
  [
    "Beschreibung",
    "Description"
  ],
  [
    "Profilbild-Link (HTTPS)",
    "Profile image link (HTTPS)"
  ],
  [
    "Profilbild",
    "Profile picture"
  ],
  [
    "Profil speichern",
    "Save profile"
  ],
  [
    "Eigenständiges Profil erstellen",
    "Create standalone profile"
  ],
  [
    "Listenname",
    "List name"
  ],
  [
    "Amazon-Wunschlistenlink",
    "Amazon wish list link"
  ],
  [
    "Anlass",
    "Occasion"
  ],
  [
    "Zielprofil-ID (zum Verschieben)",
    "Destination profile ID (for moving)"
  ],
  [
    "Liste speichern / verschieben",
    "Save / move list"
  ],
  [
    "Liste hinzufügen",
    "Add list"
  ],
  [
    "Liste löschen",
    "Delete list"
  ],
  [
    "Eigenständige Profile und eigene Profile",
    "Standalone and personal profiles"
  ],
  [
    "Öffentliches Profil ansehen",
    "View public profile"
  ],
  [
    "Wunschliste hinzufügen",
    "Add wish list"
  ],
  [
    "Zielprofil-ID für Zusammenführung",
    "Destination profile ID for merging"
  ],
  [
    "Profile zusammenführen",
    "Merge profiles"
  ],
  [
    "Alle Listen in das Zielprofil verschieben und Quellprofil archivieren?",
    "Move all lists to the destination profile and archive the source profile?"
  ],
  [
    "Profil endgültig löschen",
    "Permanently delete profile"
  ],
  [
    "Vorherige Profile",
    "Previous profiles"
  ],
  [
    "Weitere Profile",
    "More profiles"
  ],
  [
    "Änderungsverlauf anzeigen",
    "View change history"
  ],
  [
    "Letzte 100 Admin-Aktionen",
    "Last 100 admin actions"
  ]
];

test('standalone directory controls and merge confirmation translate reversibly', () => {
  for (const [de, en] of pairs) {
    assert.equal(adminText(de, 'en'), en, de);
    assert.equal(adminText(en, 'de'), de, en);
  }
  assert.equal(adminText('Unbekannter technischer Fehler: abc123', 'en'), 'Unbekannter technischer Fehler: abc123');
});

test('private directory names that match an interface label are not translated', () => {
  const name = {nodeType: 3, nodeValue: 'Profilname'};
  const label = {nodeType: 3, nodeValue: 'Profilname'};
  const privateNode = {closest: selector => selector.includes('[data-private]') ? true : null, childNodes: [name]};
  const publicNode = {closest: () => null, getAttribute: () => null, childNodes: [label], tagName: 'LABEL'};
  const document = {querySelectorAll: () => [privateNode, publicNode]};
  applyAdminLocale(document, 'en');
  assert.equal(name.nodeValue, 'Profilname');
  assert.equal(label.nodeValue, 'Profile name');
  applyAdminLocale(document, 'de');
  assert.equal(name.nodeValue, 'Profilname');
  assert.equal(label.nodeValue, 'Profilname');
});
