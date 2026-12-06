// Toolya analytics consent: no GA4, Metricool or Clarity requests until explicit opt-in.
(function () {
if (window.__toolyaConsentV3Initialized) return;
window.__toolyaConsentV3Initialized = true;
// Localized presentation only: the same stored yes/no consent and GA policy
// apply in either language. No additional i18n runtime or external request.
const CONSENT_COPY=Object.freeze({
 de:{dialog:'Statistik-Einstellungen',heading:'Statistik bei Toolya',
  message:'Dürfen wir mit Google Analytics, Metricool und Microsoft Clarity Nutzungsstatistiken erstellen? Clarity nutzt Klickkarten und maskierte Sitzungsaufzeichnungen auf freigegebenen öffentlichen Seiten. Ohne Zustimmung werden die Dienste nicht geladen. ',
  privacy:'Datenschutz',privacyHref:'/privacy.html',reject:'Ablehnen',
  accept:'Akzeptieren',settings:'Cookie-Einstellungen'},
 en:{dialog:'Analytics settings',heading:'Analytics at Toolya',
  message:'May we use Google Analytics, Metricool and Microsoft Clarity to collect usage statistics? Clarity uses click maps and masked session recordings on approved public pages. Without consent, these services are not loaded. ',
  privacy:'Privacy notice',privacyHref:'/en/privacy.html',reject:'Reject',
  accept:'Accept',settings:'Cookie settings'}
});
function consentLocale(){
 // The localized public path defines its language, even with an old query.
 const pathLocale=/^\/(en|de)(?:\/|$)/.exec(location.pathname);
 if(pathLocale)return pathLocale[1];
 // On shared app routes the live selection must beat any stale URL or storage.
 const active=[window.__toolyaUILocale,window.__toolyaWishesLocale,window.__toolyaEstateLocale,window.__toolyaDashboardLocale,window.__toolyaAdminLocale].find(value=>value==='en'||value==='de');
 if(active)return active;
 const query=new URLSearchParams(location.search).get('lang');
 if(query==='de'||query==='en')return query;
 if(document.documentElement.lang==='en')return 'en';
 if(/^\/(?:tools|dashboard|admin-stats-dashboard)(?:\/|$)/.test(location.pathname)){
  try{return localStorage.getItem('toolya-locale-v1')==='en'?'en':'de'}catch{}
 }
 return 'de';
}
function localizeConsentPanel(panel,settings){
 const language=consentLocale(),copy=CONSENT_COPY[language];
 panel.lang=language;
 panel.setAttribute('aria-label',copy.dialog);
 panel.querySelector('strong').textContent=copy.heading;
 const description=panel.querySelector('p'),privacy=description.querySelector('a');
 // Update text nodes only, retaining the existing safe privacy link and listeners.
 description.firstChild.nodeValue=copy.message;
 privacy.href=copy.privacyHref;
 privacy.textContent=copy.privacy;
 panel.querySelector('.reject').textContent=copy.reject;
 panel.querySelector('.accept').textContent=copy.accept;
 settings.lang=language;
 settings.textContent=copy.settings;
}
const KEY = 'toolya.analytics.consent.v3';
const GA_ID = 'G-11L9Y8YK7B';
const GA_DISABLED = 'ga-disable-' + GA_ID;
window[GA_DISABLED] = true;
let choice = null;
// Previous approvals do not cover Clarity; preserve the most recent prior refusal.
try {
  if (localStorage.getItem(KEY) === null && (localStorage.getItem('toolya.analytics.consent.v2') ?? localStorage.getItem('toolya.analytics.consent.v1')) === 'no') localStorage.setItem(KEY, 'no');
  const v = localStorage.getItem(KEY);
  if (v === 'yes') localStorage.setItem(KEY, v); // fail closed if storage cannot persist withdrawal
  if (v === 'yes' || v === 'no') choice = v;
  if (sessionStorage.getItem('toolya.analytics.withdrawn.v3') === '1') choice = 'no';
} catch { choice = null; }
// Remove first-party GA identifiers when consent is withdrawn. This cannot erase data already sent.
function clearAnalyticsCookies() {
  const names = document.cookie.split(';').map(part => part.trim().split('=')[0]).filter(name => /^(_ga(?:_|$)|_gid$|_gat(?:_|$)|_clck$|_clsk$)/.test(name));
  const parts = location.hostname.split('.');
  const domains = ['', location.hostname, ...parts.slice(1).map((_, i) => parts.slice(i + 1).join('.'))];
  for (const name of names) {
    for (const domain of new Set(domains)) {
      for (const path of ['/', location.pathname]) {
        document.cookie = name + '=; Max-Age=0; path=' + path + '; SameSite=Lax' + (domain ? '; domain=' + domain : '');
      }
    }
  }
}
// Opt-in, tab-scoped GA4 diagnostics. The URL switch is removed before any GA request.
// Session storage is isolated per tab and disappears when the tab session ends.
const DEBUG_KEY = 'toolya.ga.debug.tab.v1';
let debugEnabled = false;
try {
  const url = new URL(location.href);
  const requested = url.searchParams.get('toolya_ga_debug');
  if (requested === '1' || requested === '0') {
    if (requested === '1') sessionStorage.setItem(DEBUG_KEY, '1');
    else sessionStorage.removeItem(DEBUG_KEY);
    url.searchParams.delete('toolya_ga_debug');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }
  debugEnabled = sessionStorage.getItem(DEBUG_KEY) === '1';
} catch { /* Blocked storage or history: regular GA behavior remains unchanged. */ }
let loaded = false;
let clarityModule;
function enableClarity() {
  if (choice !== 'yes') return;
  const start = () => import('/shared/toolya/clarity-public.mjs?v=20261206').then(mod => {
    clarityModule = mod;
    if (consentCurrent() && safeAnalyticsLocation()) mod.startClarity(window, document, choice);
  }).catch(() => { /* Optional analytics must not break Toolya. */ });
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}
function disableClarity() {
  clarityModule?.stopClarity(window, document);
}
function consentCurrent() {
  try { return choice === 'yes' && localStorage.getItem(KEY) === 'yes' && sessionStorage.getItem('toolya.analytics.withdrawn.v3') !== '1'; }
  catch { return false; }
}
function safeAnalyticsLocation() {
  if (location.hash) return false;
  for (const [key,value] of new URLSearchParams(location.search)) {
    if (key === 'lang' && /^(de|en)$/.test(value)) continue;
    if (/^utm_(source|medium|campaign|content)$/.test(key) && /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(value)) continue;
    return false;
  }
  return true;
}
function disableGoogle() {
  window[GA_DISABLED] = true;
  if (loaded) window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
}
function enableAnalytics() {
  if (loaded || !consentCurrent() || !safeAnalyticsLocation()) return;
  window[GA_DISABLED] = false;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied'
  });
  window.gtag('consent', 'update', { analytics_storage: 'granted' });
  if (debugEnabled) window.gtag('set', 'debug_mode', true);
  window.gtag('js', new Date());
  const metadata = { page_location: location.origin + location.pathname, page_referrer: '', page_title: 'Toolya' + (TOOL_IDS.has(currentTool) ? ' · ' + currentTool : '') };
  // Defaults for all Google events; enhanced measurement still needs separate provider review.
  window.gtag('set', metadata);
  window.gtag('config', GA_ID, { ...metadata, allow_google_signals: false, allow_ad_personalization_signals: false, send_page_view: false });
  // Never send URL query strings, fragments, referrers or sensitive tool interactions.
  window.gtag('event', 'page_view', { page_location: location.origin + location.pathname, page_referrer: '', page_title: metadata.page_title, ...(debugEnabled ? { debug_mode: true } : {}) });
  recordToolOpen();
  const tag = document.createElement('script');
  tag.async = true;
  tag.referrerPolicy = 'no-referrer';
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
  if (debugEnabled) {
    const status = document.createElement('aside');
    status.id = 'toolya-ga-local-debug';
    status.setAttribute('role', 'status');
    status.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:2147483647;max-width:340px;padding:12px;border:2px solid #167b79;border-radius:10px;background:#fff;color:#172b30;font:13px/1.5 system-ui;box-shadow:0 3px 16px #0003';
    const consentState = choice === 'yes' ? 'erteilt' : 'nicht erteilt';
    const toolState = TOOL_IDS.has(currentTool) ? currentTool : 'keine Tool-Seite';
    status.textContent = 'GA4 lokal · Einwilligung: ' + consentState + ' · Tool: ' + toolState + ' · Ereignis: ' + (TOOL_IDS.has(currentTool) ? 'tool_open eingereiht' : 'nicht zutreffend') + ' · Google-Skript: wird geladen';
    const attach = () => document.body?.appendChild(status);
    if (document.body) attach();
    else document.addEventListener('DOMContentLoaded', attach, { once: true });
    tag.addEventListener('load', () => { status.textContent = status.textContent.replace('wird geladen', 'geladen (kein Nachweis der Annahme durch GA4)'); });
    tag.addEventListener('error', () => { status.textContent = status.textContent.replace('wird geladen', 'blockiert oder nicht erreichbar'); });
  }
  document.head.appendChild(tag);
  enableMetricool();
  enableClarity();
}
function enableMetricool() {
  // Avoid transmitting token-bearing URLs, sensitive areas or referrers.
  if (choice !== 'yes' || location.search || location.hash || document.referrer && new URL(document.referrer).origin === location.origin && /[?#]/.test(document.referrer) || /^\/(?:admin|auth|tools\/estate)(?:\/|$)/.test(location.pathname)) return;
  if (document.getElementById('toolya-metricool-tracker')) return;
  const script = document.createElement('script');
  script.id = 'toolya-metricool-tracker';
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://tracker.metricool.com/resources/be.js';
  script.addEventListener('load', () => {
    if (consentCurrent() && safeAnalyticsLocation() && typeof window.beTracker?.t === 'function') window.beTracker.t({hash:'c17030a8691ab8f36f0825a6c61cc118'});
  }, {once:true});
  document.head.appendChild(script);
}
// Record a tool opening on the destination page, not during navigation.
// Only known tool paths; no URL, query string, user identifier or form content.
const TOOL_IDS = new Set(['wishes','budget','moving','plants','housemates','estate','car','pet-health','parking','loans','meters','baking']);
const toolMatch = location.pathname.match(/^\/tools\/([a-z-]+)\/(?:index\.html)?$/);
const currentTool = toolMatch?.[1];
function recordToolOpen() {
  if (choice !== 'yes' || !loaded || !TOOL_IDS.has(currentTool)) return;
  window.gtag('event', 'tool_open', {
    tool_name: currentTool,
    ...(debugEnabled ? { debug_mode: true } : {})
  });
}
// Regular estate pages remain consent-gated; local handover and key printing never collect analytics.
const analyticsAllowed = safeAnalyticsLocation() && !/^\/tools\/estate\/(?:handover|print-key)\.html$/.test(location.pathname);
// Pilot: one confirmed recipe-save outcome per baking document, never a click or preview.
 // No event details, recipe text, account identifier, amounts or free-form metadata accepted.
let bakingSuccessRecorded = false;
function recordBakingSuccess() {
  if (currentTool !== 'baking' || !analyticsAllowed || !consentCurrent() || !loaded || window[GA_DISABLED] || bakingSuccessRecorded) return;
  // Recheck stored consent to fail closed even before a cross-tab withdrawal event arrives.
  try { if (localStorage.getItem(KEY) !== 'yes') return; } catch { return; }
  // Suppress outcome events on token-bearing or otherwise nonstandard URLs.
  if (location.hash) return;
  for (const [key,value] of new URLSearchParams(location.search)) {
    if (key === 'lang' && /^(de|en)$/.test(value)) continue;
    if (/^utm_(source|medium|campaign|content)$/.test(key) && /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(value)) continue;
    return;
  }
  if (typeof window.gtag !== 'function') return;
  // Mark before sending to prevent reentrant/repeated dispatch; analytics cannot affect saving.
  bakingSuccessRecorded = true;
  try {
    window.gtag('event', 'tool_success', {
      tool_name: 'baking',
      page_location: location.origin + location.pathname,
      page_referrer: '',
      page_title: 'Toolya Baking'
    });
  } catch { /* Optional analytics must never interrupt the product workflow. */ }
}
if (currentTool === 'baking') document.addEventListener('toolya:baking-save-confirmed', recordBakingSuccess);
if (choice === 'yes' && analyticsAllowed) enableAnalytics();
function init() {
  if (document.getElementById('toolya-consent-panel')) return;
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/assets/toolya-consent.css';
  document.head.appendChild(stylesheet);
  const panel = document.createElement('section');
  panel.id = 'toolya-consent-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Statistik-Einstellungen');
  panel.innerHTML = '<strong>Statistik bei Toolya</strong><p>Dürfen wir mit Google Analytics, Metricool und Microsoft Clarity Nutzungsstatistiken erstellen? Clarity nutzt Klickkarten und maskierte Sitzungsaufzeichnungen auf freigegebenen öffentlichen Seiten. Ohne Zustimmung werden die Dienste nicht geladen. <a href="/privacy.html">Datenschutz</a></p><div class="actions"><button type="button" class="reject">Ablehnen</button><button type="button" class="accept">Akzeptieren</button></div>';
  panel.hidden = choice !== null;
  document.body.appendChild(panel);
  function decide(value) {
    choice = value;
    try {
      localStorage.setItem(KEY, value);
      sessionStorage.removeItem('toolya.analytics.withdrawn.v3');
      if (value === 'no') localStorage.setItem('toolya.analytics.consent.v2','no');
    } catch {
      choice = null;
      try { sessionStorage.setItem('toolya.analytics.withdrawn.v3','1'); } catch {}
      try { localStorage.removeItem(KEY); } catch {}
    }
    panel.hidden = choice !== null;
    if (choice === 'yes' && analyticsAllowed) enableAnalytics();
    else {
      disableGoogle();
      disableClarity();
      clearAnalyticsCookies();
      if (!loaded) return;
      // Reload removes both tracking scripts and active listeners.
      location.reload();
    }
  }
  panel.querySelector('.reject').addEventListener('click', () => decide('no'));
  panel.querySelector('.accept').addEventListener('click', () => decide('yes'));
  const footer = document.querySelector('footer') || document.body;
  const link = document.createElement('a');
  link.id = 'toolya-consent-settings';
  link.href = '#cookie-einstellungen';
  link.textContent = 'Cookie-Einstellungen';
  link.className = 'toolya-consent-settings-link';
  localizeConsentPanel(panel,link);
  // The shared tool locale switch announces itself without changing consent.
  document.addEventListener('toolya:locale-change',()=>localizeConsentPanel(panel,link));
  document.addEventListener('toolya:wishes-locale-change',()=>localizeConsentPanel(panel,link));
  document.addEventListener('toolya:dashboard-locale-change',()=>localizeConsentPanel(panel,link));
  document.addEventListener('toolya:estate-locale-change',()=>localizeConsentPanel(panel,link));
  document.addEventListener('toolya:admin-locale-change',()=>localizeConsentPanel(panel,link));

  link.addEventListener('click', e => { e.preventDefault(); panel.hidden = false; panel.querySelector('.reject').focus(); });
  footer.appendChild(link);
  // A legacy footer can be replaced after consent initializes. Preserve
  // the original link and click handler even if it becomes detached.
  const observer = new MutationObserver(() => {
    const signature = document.querySelector('.toolya-signature-footer');
    const target = signature?.querySelector('.ty-footer-links') || signature || document.querySelector('footer');
    if (target && link.parentElement !== target) target.appendChild(link);
    if (signature) observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  const signature = document.querySelector('.toolya-signature-footer');
  if (signature) {
    (signature.querySelector('.ty-footer-links') || signature).appendChild(link);
    observer.disconnect();
  }
  // Respect changes made in another tab, including withdrawal.
  window.addEventListener('storage', event => {
    // Refusal from a legacy tab invalidates the new consent version too.
    const legacyRefusal = event.key === 'toolya.analytics.consent.v2' && event.newValue === 'no';
    if (event.key !== KEY && event.key !== null && !legacyRefusal) return;
    if (legacyRefusal) { try { localStorage.setItem(KEY, 'no'); } catch { try { sessionStorage.setItem('toolya.analytics.withdrawn.v3','1'); } catch {} } }
    const next = legacyRefusal ? 'no' : event.key === null ? null : event.newValue;
    if (next === choice) return;
    choice = next === 'yes' || next === 'no' ? next : null;
    if (choice !== 'yes') { disableGoogle(); disableClarity(); clearAnalyticsCookies(); }
    if (loaded || choice === 'yes') location.reload();
    else panel.hidden = choice !== null;
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    let next = null;
    try { next = localStorage.getItem(KEY); } catch {}
    if (next !== choice || (choice === 'yes' && document.getElementById('toolya-clarity-tag') &&
        !clarityModule?.mayLoadClarity(location.href, document.referrer))) {
      disableGoogle();
      disableClarity();
      location.reload();
    }
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();

})();
