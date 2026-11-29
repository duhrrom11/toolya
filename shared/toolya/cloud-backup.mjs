/**
 * Explicit, non-destructive backup protocol for Cloud-only tools.
 * No localStorage persistence and no silent overwrite.
 */
export function exportJsonBackup(snapshot, filename, doc = document) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot))
    throw Error('Sicherung enthält keine gültigen Daten.');
  let json;
  try {
    json = JSON.stringify(snapshot);
  } catch (_) {
    throw Error('Sicherung kann nicht als JSON erstellt werden.');
  }
  if (typeof json !== 'string' || json === 'null')
    throw Error('Sicherung enthält keine gültigen Daten.');
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const a = doc.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
export async function confirmCloudReplacement({
  controller, incoming, validate, confirm, exportBackup, isCurrent = () => true
}) {
  if (!controller?.ready || !controller?.replace || !controller?.snapshot)
    throw Error('Cloud-Daten nicht bereit.');
  if (typeof validate !== 'function' || typeof confirm !== 'function' ||
      typeof exportBackup !== 'function' || typeof isCurrent !== 'function') throw Error('Sicherheitsprüfungen fehlen.');
  const original = controller.snapshot();
  const revision = controller.revision;
  const sessionGeneration = controller.sessionGeneration;
  const assertCurrent = () => {
    if (!isCurrent() || !controller.ready || controller.revision !== revision || controller.sessionGeneration !== sessionGeneration)
      throw Error('Cloud-Sitzung oder Datenstand hat sich geändert.');
  };
  assertCurrent();
  let serialized;
  try {
    serialized = JSON.stringify(incoming);
  } catch (_) {
    throw new Error('Importdaten sind kein gültiges JSON.');
  }
  if (typeof serialized !== 'string') throw new Error('Importdaten sind kein gültiges JSON.');
  const next = validate(JSON.parse(serialized));
  if (await confirm('Import ersetzt vorhandene Cloud-Daten. Zuerst eine Sicherung herunterladen?') !== true)
    return { status: 'cancelled' };
  assertCurrent();
  const backedUp = await exportBackup(original);
  assertCurrent();
  if (backedUp !== true) throw Error('Cloud-Sicherung nicht bestätigt. Import abgebrochen.');
  if (await confirm('Sicherung kontrolliert? Vorhandene Cloud-Daten jetzt wirklich ersetzen?') !== true)
    return { status: 'cancelled' };
  assertCurrent();
  const data = await controller.replace(next, { expectedRevision: revision });
  return { status: 'confirmed', data };
}
