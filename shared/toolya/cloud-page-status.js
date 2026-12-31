// Explain cloud-only states without showing backend errors or retrying a write.
(() => {
  const messages = {
    loading: 'Wir laden deine gespeicherten Daten …',
    'load-failed': 'Deine gespeicherten Daten konnten gerade nicht geladen werden. Prüfe deine Internetverbindung und versuche es erneut.',
    'migration-paused': 'Deine bisherigen Daten auf diesem Gerät wurden noch nicht übernommen. Lade die Seite neu, um die Übernahme oder Sicherung erneut zu prüfen.',
    'save-unconfirmed': 'Toolya konnte die Speicherung nicht bestätigen. Beim Neuladen können offene Eingaben verloren gehen. Prüfe danach, ob deine Änderung bereits gespeichert ist, bevor du sie erneut eingibst.',
    'signed-out': 'Du bist abgemeldet. Melde dich erneut an, um deine Daten zu öffnen.',
    'account-changed': 'Deine Anmeldung hat sich geändert. Lade die Seite neu, um die Daten deines aktuellen Kontos zu öffnen.'
  };

  const englishMessages = {
    loading: 'Loading your saved data …',
    'load-failed': 'Your saved data could not be loaded. Check your internet connection and try again.',
    'migration-paused': 'Your existing data on this device has not been imported yet. Reload the page to review the import or backup again.',
    'save-unconfirmed': 'Toolya could not confirm the save. Reloading may discard unsaved entries. After reloading, check whether your change was saved before entering it again.',
    'signed-out': 'You are signed out. Sign in again to open your data.',
    'account-changed': 'Your sign-in has changed. Reload the page to open the data for your current account.'
  };
  const normalizeLocale = value => {
    const code = typeof value === 'string' ? value.trim().toLowerCase().split(/[-_]/)[0] : '';
    return code === 'en' || code === 'de' ? code : null;
  };
  function displayLocale() {
    const active = normalizeLocale(window.__toolyaUILocale || window.__toolyaDashboardLocale || window.__toolyaWishesLocale || window.__toolyaEstateLocale || window.__toolyaAdminLocale);
    if (active) return active;
    try {
      const requested = normalizeLocale(new URLSearchParams(window.location?.search || '').get('lang'));
      if (requested) return requested;
    } catch {}
    try {
      const saved = normalizeLocale(window.localStorage?.getItem('toolya-locale-v1'));
      if (saved) return saved;
    } catch {}
    return normalizeLocale(document.documentElement?.lang) || 'de';
  }
  function localizeGate(gate) {
    const state = gate?.dataset.cloudState;
    if (!state || !Object.hasOwn(messages, state)) return;
    const locale = displayLocale();
    const english = locale === 'en';
    gate.lang = locale;
    const message = gate.querySelector('p');
    if (message) message.textContent = english ? englishMessages[state] : messages[state];
    const action = gate.querySelector('button,a');
    if (action) {
      action.textContent = state === 'signed-out' ? (english ? 'Sign in' : 'Zur Anmeldung') : state === 'load-failed' ? (english ? 'Try again' : 'Erneut versuchen') : (english ? 'Reload page' : 'Seite neu laden');
      if (state === 'signed-out') action.setAttribute('href', english ? '/en/?settings=1' : '../../?settings=1');
    }
  }
  for (const event of ['toolya:locale-change','toolya:dashboard-locale-change','toolya:wishes-locale-change','toolya:estate-locale-change','toolya:admin-locale-change']) {
    document.addEventListener(event, () => localizeGate(document.getElementById('toolya-cloud-gate')));
  }

  window.toolyaCloudPageStatus = (state) => {
    if (window.toolyaGuestAccess?.isGuest() && !window.toolyaTrial?.active) return;
    let gate = document.getElementById('toolya-cloud-gate');
    if (!gate) {
      gate = document.createElement('div');
      gate.id = 'toolya-cloud-gate';
      gate.className = 'toolya-cloud-page-status';
      document.body.append(gate);
    }
    gate.setAttribute('role', state === 'loading' ? 'status' : 'alert');
    gate.dataset.cloudState = state;

    const panel = document.createElement('div');
    const message = document.createElement('p');
    message.textContent = messages[state];
    panel.append(message);

    if (state !== 'loading') {
      const action = document.createElement(state === 'signed-out' ? 'a' : 'button');
      if (state === 'signed-out') {
        action.href = '../../?settings=1';
        action.textContent = 'Zur Anmeldung';
      } else {
        action.type = 'button';
        action.textContent = state === 'load-failed' ? 'Erneut versuchen' : 'Seite neu laden';
        action.addEventListener('click', () => window.location.reload());
      }
      panel.append(action);
    }

    gate.replaceChildren(panel);
    localizeGate(gate);
    panel.querySelector('button,a')?.focus();
  };
})();
