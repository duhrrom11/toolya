// Microsoft Clarity: separate opt-in, public-content allowlist, fail closed.
// Account tools, sign-in/backup home pages and user-generated content are excluded.
export const CLARITY_ID = 'zg3qhq036h';
export const CLARITY_KEY = 'toolya.clarity.consent.v1';
export const PUBLIC_CLARITY_PATHS = Object.freeze([
  '/amazon-wunschliste-veroeffentlichen/','/autokosten/','/backform-rechner/',
  '/digitaler-nachlass/','/haushaltsbuch/','/parkplatz-merker/','/pflanzenpflege/',
  '/tiergesundheit/','/toolya-dashboard/','/umzugskisten/','/verliehene-dinge/',
  '/wg-organisator/','/zaehlerstaende/','/legal.html','/privacy.html',
  '/en/moving-boxes/','/en/roommate-organizer/','/en/plant-care/',
  '/en/cake-pan-calculator/','/en/vehicle-costs/','/en/household-budget/',
  '/en/digital-estate/','/en/parking-spot/','/en/pet-health/','/en/lent-items/',
  '/en/meter-readings/','/en/publish-amazon-wishlist/','/en/toolya-dashboard/',
  '/en/legal.html','/en/privacy.html','/hautnah/','/en/unplugged/',
  '/hautnah/autor/','/en/unplugged/author/','/hautnah/ueber-romi/',
  '/en/unplugged/about-romi/','/hautnah/internet-der-90er/','/en/unplugged/internet-in-the-90s/',
  '/hautnah/entstehung-amazon-wunschlistensuche/','/en/unplugged/origins-of-amazon-wish-list-search/',
  '/hautnah/entstehungsgeschichte/','/en/unplugged/toolya-origin-story/',
  '/hautnah/toolya-und-toolina/','/en/unplugged/toolya-and-toolina/',
  '/hautnah/warum-toolya-kostenlos-ist/','/en/unplugged/why-toolya-is-free/',
  '/hautnah/softwareentwicklung-mit-ki/','/en/unplugged/software-development-with-ai/',
  '/hautnah/zurueck-in-die-80er/','/en/unplugged/back-to-the-eighties/',
  '/hautnah/zukunft/','/en/unplugged/future/','/hautnah/stories/','/en/unplugged/stories/',
  '/hautnah/making-of/','/en/unplugged/making-of/','/hautnah/tipps-und-einblicke/',
  '/en/unplugged/tips-and-insights/','/hautnah/team-und-werte/',
  '/en/unplugged/team-and-values/','/labs/','/en/labs/'
]);
const allowed = new Set(PUBLIC_CLARITY_PATHS);
const normalized = path => path.replace(/\/index\.html$/, '/');
export function isClarityPage(path) { return allowed.has(normalized(path)); }
export function mayLoadClarity(href, referrer = '') {
  try {
    const url = new URL(href);
    if (url.origin !== 'https://toolya.app' || url.username || url.password || !isClarityPage(url.pathname) || url.search || url.hash) return false;
    if (!referrer) return true;
    const source = new URL(referrer);
    if (source.search || source.hash || source.username || source.password) return false;
    // Referrer URLs are not covered by Clarity URL masking. Only known public URLs
    // or an external origin (without a path) may be transmitted.
    return source.origin === url.origin
      ? isClarityPage(source.pathname) || ['/', '/en/'].includes(normalized(source.pathname))
      : ['https:', 'http:'].includes(source.protocol) && source.pathname === '/';
  } catch { return false; }
}
const consentSignal = granted => ({
  ad_Storage: 'denied', analytics_Storage: granted ? 'granted' : 'denied'
});
export function startClarity(win, doc, choice) {
  if (choice !== 'yes' || !mayLoadClarity(win.location.href, doc.referrer) ||
      doc.getElementById('toolya-clarity-tag') || doc.querySelector('[data-clarity-unmask]') ||
      win.clarity) return false;
  // Explicit whole-document masking precedes the first vendor request.
  doc.documentElement.setAttribute('data-clarity-mask', 'True');
  doc.body.setAttribute('data-clarity-mask', 'True');
  win.clarity = function () { (win.clarity.q ||= []).push(arguments); };
  win.clarity('consentv2', consentSignal(true));
  const tag = doc.createElement('script');
  tag.id = 'toolya-clarity-tag';
  tag.async = true;
  tag.referrerPolicy = 'no-referrer';
  tag.src = 'https://www.clarity.ms/tag/' + CLARITY_ID;
  doc.head.appendChild(tag);
  return true;
}
export function stopClarity(win, doc) {
  if (doc.getElementById('toolya-clarity-tag')) {
    try { win.clarity?.('consentv2', consentSignal(false)); } catch {}
  }
  for (const name of ['_clck', '_clsk']) {
    for (const domain of ['', '; domain=toolya.app', '; domain=.toolya.app']) {
      try { doc.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax; Secure' + domain; } catch {}
    }
  }
  // Denied consent alone can leave limited tracking active; unload the page.
  if (doc.getElementById('toolya-clarity-tag')) win.location.reload();
}
const COPY = {
  de: { title: 'Optionale Nutzungsanalyse mit Microsoft Clarity', description: 'Clarity hilft uns, die Bedienbarkeit öffentlicher Inhaltsseiten mit Klickkarten und maskierten Sitzungsaufzeichnungen zu verbessern. Erst nach deiner gesonderten Zustimmung wird Clarity geladen. Private Konten und Werkzeuge sind ausgeschlossen. Deine Entscheidung kannst du jederzeit ändern.', accept: 'Clarity erlauben', reject: 'Clarity ablehnen', settings: 'Clarity-Einstellungen', privacy: 'Datenschutz', href: '/privacy.html', error: 'Deine Einstellung konnte nicht gespeichert werden. Clarity bleibt deaktiviert.' },
  en: { title: 'Optional Microsoft Clarity analytics', description: 'Clarity helps us improve public content pages with click maps and masked session recordings. Clarity is loaded only with your separate consent. Private accounts and tools are excluded. You can change your decision at any time.', accept: 'Allow Clarity', reject: 'Reject Clarity', settings: 'Clarity settings', privacy: 'Privacy notice', href: '/en/privacy.html', error: 'Your setting could not be saved. Clarity remains disabled.' }
};
function storedChoice(win) {
  try {
    if (win.sessionStorage?.getItem('toolya.clarity.withdrawn') === '1') return 'no';
    const v = win.localStorage.getItem(CLARITY_KEY);
    // A readable but unwritable store cannot safely persist a subsequent withdrawal.
    if (v === 'yes') win.localStorage.setItem(CLARITY_KEY, v);
    return v === 'yes' || v === 'no' ? v : null;
  } catch { return null; }
}
export function initClarity(win, doc) {
  if (win.location.origin !== 'https://toolya.app' || !isClarityPage(win.location.pathname) ||
      doc.getElementById('toolya-clarity-settings')) return;
  const copy = COPY[doc.documentElement.lang === 'en' || win.location.pathname.startsWith('/en/') ? 'en' : 'de'];
  let choice = storedChoice(win);
  const css = doc.createElement('link');
  css.rel = 'stylesheet'; css.href = '/shared/toolya/clarity-public.css';
  doc.head.appendChild(css);
  const panel = doc.createElement('section');
  panel.id = 'toolya-clarity-panel'; panel.hidden = choice !== null;
  panel.setAttribute('aria-label', copy.title);
  const heading = doc.createElement('strong'); heading.textContent = copy.title;
  const description = doc.createElement('p'); description.textContent = copy.description + ' ';
  const privacy = doc.createElement('a'); privacy.href = copy.href; privacy.textContent = copy.privacy;
  description.appendChild(privacy);
  const actions = doc.createElement('div'); actions.className = 'toolya-clarity-actions';
  const reject = doc.createElement('button'); reject.type = 'button'; reject.textContent = copy.reject;
  const accept = doc.createElement('button'); accept.type = 'button'; accept.textContent = copy.accept;
  const status = doc.createElement('p'); status.setAttribute('role','status');
  actions.append(reject, accept); panel.append(heading, description, actions, status);
  const main = doc.querySelector('main');
  if (main) main.before(panel); else doc.body.prepend(panel);
  const link = doc.createElement('button'); link.type = 'button'; link.id = 'toolya-clarity-settings';
  link.textContent = copy.settings;
  function placeLink() {
    const footer = doc.querySelector('.toolya-signature-footer .ty-footer-links') ||
      doc.querySelector('.toolya-signature-footer') || doc.querySelector('footer') || doc.body;
    if (link.parentElement !== footer) footer.appendChild(link);
  }
  placeLink();
  // Shared platform can replace the original footer after module initialization.
  if (win.MutationObserver && !doc.querySelector('.toolya-signature-footer') &&
      doc.querySelector('script[src*="platform.mjs"]')) {
    const observer = new win.MutationObserver(() => {
      placeLink();
      if (doc.querySelector('.toolya-signature-footer')) observer.disconnect();
    });
    observer.observe(doc.body, { childList: true, subtree: true });
    win.addEventListener('pagehide', () => observer.disconnect(), { once: true });
  }
  link.addEventListener('click', () => { panel.hidden = false; reject.focus(); });
  function decide(value) {
    try {
      win.localStorage.setItem(CLARITY_KEY, value);
      try { win.sessionStorage?.removeItem('toolya.clarity.withdrawn'); } catch {}
    } catch {
      if (value === 'no') {
        try { win.sessionStorage?.setItem('toolya.clarity.withdrawn','1'); } catch {}
        try { win.localStorage.removeItem(CLARITY_KEY); } catch {}
      }
      choice = null;
      status.textContent = copy.error;
      stopClarity(win, doc);
      return;
    }
    choice = value; panel.hidden = true; status.textContent = '';
    if (value === 'yes') startClarity(win, doc, choice);
    else stopClarity(win, doc);
    link.focus();
  }
  accept.addEventListener('click', () => decide('yes'));
  reject.addEventListener('click', () => decide('no'));
  win.addEventListener('storage', event => {
    if (event.key !== CLARITY_KEY && event.key !== null) return;
    const next = storedChoice(win);
    if (next === choice) return;
    choice = next; panel.hidden = choice !== null;
    if (choice === 'yes') startClarity(win, doc, choice);
    else stopClarity(win, doc);
  });
  // Back/forward-cache restoration must re-check consent after a frozen tab resumes.
  win.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    choice = storedChoice(win);
    panel.hidden = choice !== null;
    if (choice !== 'yes' || !mayLoadClarity(win.location.href, doc.referrer)) stopClarity(win, doc);
    else startClarity(win, doc, choice);
  });
  startClarity(win, doc, choice);
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const init = () => initClarity(window, document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}
