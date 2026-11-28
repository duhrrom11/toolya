// Parallel evidence only. This registry cannot change a release-gate decision.
export const SCHEMA_VERSION = 2;
export const ANNOTATION_TYPE = 'toolya-runtime-message-v2';
const admin = 'admin-stats-dashboard/wishlist-finder.mjs';
const app = 'tools/wishes/app.mjs';
const adminSpec = 'tests/browser/admin-managed-ui.spec.cjs';
const wishesSpec = 'tests/browser/wishes-remaining-runtime.spec.cjs';
const entry = (id, file, line, handler, kind, de, en, anchor, testFile, testTitle, target) =>
  Object.freeze({id, file, line, handler, kind, de, en, anchor, testFile, testTitle, target});
export const REGISTRY = Object.freeze([
  entry('admin.managed.save-status', admin, 63, 'directoryAdmin/submit', 'status',
    'Gespeichert.', 'Saved.', "await directoryAdmin();$('managedStatus').textContent='Gespeichert.'", adminSpec,
    'i18n runtime: admin managedStatus real save in DE and EN', '#managedStatus'),
  entry('admin.managed.delete-list', admin, 73, 'directoryAdmin/listEditor', 'confirm',
    'Diese Liste endgültig löschen?', 'Permanently delete this list?',
    "if(!confirm('Diese Liste endgültig löschen?'))return;await api('directory_admin_list_delete'", adminSpec,
    'i18n runtime: admin managed list deletion cancellation and confirmation', 'directory_admin_list_delete'),
  entry('admin.managed.delete-profile', admin, 81, 'directoryAdmin/profile-action', 'confirm',
    'Profil samt Listen endgültig löschen?', 'Permanently delete the profile and all its lists?',
    "if(!confirm('Profil samt Listen endgültig löschen?'))return;await api('directory_admin_delete'", adminSpec,
    'i18n runtime: admin managed profile deletion cancellation and confirmation', 'directory_admin_delete'),
  entry('wishes.own.remove', app, 351, 'feed/remove.onclick', 'confirm',
    'Diesen Wunsch wirklich entfernen?', 'Remove this wish?',
    "remove.onclick=run(async()=>{if(!confirm('Diesen Wunsch wirklich entfernen?'))return;", wishesSpec,
    'i18n runtime: own wish removal cancellation preserves private wish', '#feed'),
  entry('wishes.people-search.failed', app, 361, 'searchPeople', 'status',
    'Suche fehlgeschlagen.', 'Search failed.',
    "$('peopleSearchCount').textContent='Suche fehlgeschlagen.';throw result.error;", wishesSpec,
    'i18n runtime: actual people search failure has bilingual status', '#peopleSearchCount'),
  entry('wishes.people-search.view', app, 368, 'searchPeople/view.onclick', 'control',
    'Wünsche ansehen', 'View wishes', "view.textContent='Wünsche ansehen';view.onclick=run(async()=>{selectedProfileId=p.user_id;", wishesSpec,
    'i18n runtime: view wishes opens actual profile-filtered feed', '#peopleResults'),
  entry('wishes.collection.publish', 'tools/wishes/lists-dashboard.mjs', 580, 'mountListsDashboard/editListForm.onsubmit', 'confirm',
    'Sammlung öffentlich freigeben? Jeder mit dem Link kann Titel, Beschreibung und alle zugeordneten Wünsche einschließlich Notizen sehen.',
    'Make this collection public? Anyone with the link can see its title, description and all assigned wishes, including notes.',
    "!window.confirm('Sammlung öffentlich freigeben? Jeder mit dem Link kann Titel, Beschreibung und alle zugeordneten Wünsche einschließlich Notizen sehen.'))return;", wishesSpec,
    'i18n runtime: collection public visibility confirmation cancels without writes', '#editListForm'),
  entry('wishes.worlds.unavailable-price', 'tools/wishes/wish-worlds.mjs', 59, 'render', 'rendered-copy',
    'Öffentlicher Wunsch aus der Community · Preis nicht verfügbar', 'Public community wish · Price unavailable',
    "description.setAttribute('data-wish-owned-copy','');description.textContent='Öffentlicher Wunsch aus der Community · Preis nicht verfügbar';",
    'tests/browser/wishes-worlds-runtime.spec.cjs',
    'i18n runtime: community wish with unavailable price preserves original content', '#wishWorldsGrid [data-wish-owned-copy]'),
  entry('wishes.gift-backup.restore', 'tools/wishes/gift-start.mjs', 107, 'homeBackupApply', 'confirm',
    'Geprüfte Dashboard-Sicherung dauerhaft wiederherstellen? Aktuelle Anzeigeeinstellungen und alle gespeicherten Layout-Vorlagen werden ersetzt. Ein neuer Verlaufseintrag dokumentiert die Änderung.',
    'Permanently restore the verified dashboard backup? Current display settings and all saved layout templates will be replaced. A new history entry will record the change.',
    "if(!window.confirm('Geprüfte Dashboard-Sicherung dauerhaft wiederherstellen? Aktuelle Anzeigeeinstellungen und alle gespeicherten Layout-Vorlagen werden ersetzt. Ein neuer Verlaufseintrag dokumentiert die Änderung.'))return;",
    'tests/browser/tool-pages-ui.spec.cjs',
    'i18n runtime catalogue: gift dashboard verified backup restoration cancellation preserves preferences', '#homeBackupApply')
]);
