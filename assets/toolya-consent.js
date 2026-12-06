// Toolya analytics consent: no GA4, Metricool or Clarity requests until explicit opt-in.
(function () {
if (window.__toolyaConsentV4Initialized) return;
window.__toolyaConsentV4Initialized = true;
// Localized presentation only: the same two independent purpose choices
// apply in either language. No additional i18n runtime or external request.
const CONSENT_COPY=Object.freeze({
 de:{dialog:'Statistik-Einstellungen',heading:'Statistik bei Toolya',
  message:'Beide Zwecke sind freiwillig. Wähle einzeln und speichere deine Auswahl. Akzeptieren erlaubt beide, Ablehnen keinen. ',
  stats:'Nutzungsstatistik (Google Analytics, Metricool)',statsDetail:'Seitenaufrufe und bestätigte Nutzungserfolge messen.',
  clarity:'Bedienbarkeit (Microsoft Clarity)',clarityDetail:'Klickkarten und maskierte Sitzungsaufzeichnungen nur auf freigegebenen öffentlichen Seiten.',save:'Auswahl speichern',error:'Deine Entscheidung konnte nicht gespeichert werden. Optionale Dienste bleiben deaktiviert.' ,
  privacy:'Datenschutz',privacyHref:'/privacy.html',reject:'Ablehnen',
  accept:'Akzeptieren',settings:'Cookie-Einstellungen'},
 en:{dialog:'Analytics settings',heading:'Analytics at Toolya',
  message:'Both purposes are optional. Select them individually and save your selection. Accept allows both; Reject allows neither. Without consent, these services are not loaded. ',
  stats:'Usage statistics (Google Analytics, Metricool)',statsDetail:'Measure page views and confirmed usage outcomes.',
  clarity:'Usability (Microsoft Clarity)',clarityDetail:'Click maps and masked session recordings on approved public pages only.',save:'Save selection',error:'Your decision could not be saved. Optional services remain disabled.' ,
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
 panel.querySelector('.save').textContent=copy.save;
 panel.querySelector('[data-purpose-title="statistics"]').textContent=copy.stats;
 panel.querySelector('[data-purpose-description="statistics"]').textContent=copy.statsDetail;
 panel.querySelector('[data-purpose-title="clarity"]').textContent=copy.clarity;
 panel.querySelector('[data-purpose-description="clarity"]').textContent=copy.clarityDetail;
 panel.querySelector('.consent-error').textContent=copy.error;
 settings.lang=language;
 settings.textContent=copy.settings;
}
const KEY = 'toolya.analytics.consent.v4';
const LEGACY_KEYS = ['toolya.analytics.consent.v3','toolya.analytics.consent.v2','toolya.analytics.consent.v1'];
const BLOCK_KEY = 'toolya.analytics.withdrawn.v4';
const GA_ID = 'G-11L9Y8YK7B';
const GA_DISABLED = 'ga-disable-' + GA_ID;
window[GA_DISABLED] = true;
const decision = (statistics,clarity) => ({version:4,statistics,clarity,decidedAt:new Date().toISOString()});
function parseDecision(raw) {
  try {
    const v=JSON.parse(raw);
    return v && v.version===4 && typeof v.statistics==='boolean' && typeof v.clarity==='boolean' &&
      typeof v.decidedAt==='string' && Number.isFinite(Date.parse(v.decidedAt))
      ? {version:4,statistics:v.statistics,clarity:v.clarity,decidedAt:v.decidedAt} : null;
  } catch { return null; }
}
function readDecision() {
  try {
    if(sessionStorage.getItem(BLOCK_KEY)==='1')return null;
    return parseDecision(localStorage.getItem(KEY));
  } catch { return null; }
}
function samePurposes(a,b) {
  return a===b || Boolean(a&&b&&a.statistics===b.statistics&&a.clarity===b.clarity);
}
let choice = null;
try {
  const raw=localStorage.getItem(KEY);
  // Never infer an approval from legacy combined consent. Preserve the most recent refusal.
  if(raw===null && LEGACY_KEYS.map(k=>localStorage.getItem(k)).find(v=>v==='yes'||v==='no')==='no') {
    localStorage.setItem(KEY,JSON.stringify(decision(false,false)));
  }
  choice=readDecision();
  if(choice && (choice.statistics||choice.clarity)) {
    // A grant is unusable if the storage cannot persist a future withdrawal.
    localStorage.setItem(KEY,JSON.stringify(choice));
  }
} catch { choice=null; }
// Remove only the identifiers of the withdrawn purpose. Already sent data is not erased.
function clearPurposeCookies(purpose) {
  const pattern=purpose==='statistics'?/^(_ga(?:_|$)|_gid$|_gat(?:_|$))/:/^(_clck$|_clsk$)/;
  try {
    const names=(document.cookie||'').split(';').map(part=>part.trim().split('=')[0]).filter(name=>pattern.test(name));
    const parts=location.hostname.split('.');
    const domains=['',location.hostname,...parts.slice(1).map((_,i)=>parts.slice(i+1).join('.'))];
    for(const name of names)for(const domain of new Set(domains))for(const path of ['/',location.pathname]){
      document.cookie=name+'=; Max-Age=0; path='+path+'; SameSite=Lax'+(domain?'; domain='+domain:'');
    }
  } catch { /* Cookie access may be restricted. */ }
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
  if (!consentCurrent('clarity') || !analyticsAllowed || !safeAnalyticsLocation()) return;
  const start = () => import('/shared/toolya/clarity-public.mjs?v=20261206-purpose-v4').then(mod => {
    clarityModule = mod;
    if (consentCurrent('clarity') && safeAnalyticsLocation()) mod.startClarity(window, document, 'yes');
  }).catch(() => { /* Optional analytics must not break Toolya. */ });
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}
function disableClarity() {
  clarityModule?.stopClarity(window, document);
}
function consentCurrent(purpose) {
  return choice?.[purpose]===true && readDecision()?.[purpose]===true;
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
  if (loaded || !consentCurrent('statistics') || !analyticsAllowed || !safeAnalyticsLocation()) return;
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
    const consentState = consentCurrent('statistics') ? 'erteilt' : 'nicht erteilt';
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
}
function metricoolAllowedLocation() {
  // Unlike the explicitly sanitized GA4 events, Metricool may read the raw URL
  // and document.referrer. A script's referrerPolicy does not hide those DOM values.
  const privatePath = /^\/(?:admin(?:-stats-dashboard)?|auth|dashboard|tools\/estate)(?:[/.]|$)/i;
  if (location.search || location.hash || privatePath.test(location.pathname)) return false;
  if (!document.referrer) return true;
  try {
    const source = new URL(document.referrer);
    if (!['https:', 'http:'].includes(source.protocol) || source.username || source.password || source.search || source.hash) return false;
    if (source.origin !== location.origin) return source.pathname === '/';
    return !privatePath.test(source.pathname) && !/^\/tools(?:[/.]|$)/i.test(source.pathname);
  } catch { return false; }
}
function enableMetricool() {
  if (!consentCurrent('statistics') || !metricoolAllowedLocation()) return;
  if (document.getElementById('toolya-metricool-tracker')) return;
  const script = document.createElement('script');
  script.id = 'toolya-metricool-tracker';
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://tracker.metricool.com/resources/be.js';
  script.addEventListener('load', () => {
    if (consentCurrent('statistics') && metricoolAllowedLocation() && typeof window.beTracker?.t === 'function') window.beTracker.t({hash:'c17030a8691ab8f36f0825a6c61cc118'});
  }, {once:true});
  document.head.appendChild(script);
}
// Record a tool opening on the destination page, not during navigation.
// Only known tool paths; no URL, query string, user identifier or form content.
const TOOL_IDS = new Set(['wishes','budget','moving','plants','housemates','estate','car','pet-health','parking','loans','meters','baking']);
const toolMatch = location.pathname.match(/^\/tools\/([a-z-]+)\/(?:index\.html)?$/);
const currentTool = toolMatch?.[1];
function recordToolOpen() {
  if (!consentCurrent('statistics') || !loaded || !TOOL_IDS.has(currentTool)) return;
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
  if (currentTool !== 'baking' || !analyticsAllowed || !consentCurrent('statistics') || !loaded || window[GA_DISABLED] || bakingSuccessRecorded) return;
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
  panel.innerHTML = '<strong>Statistik bei Toolya</strong><p>Beide Zwecke sind freiwillig. <a href="/privacy.html">Datenschutz</a></p><div class="consent-purposes"><label><input id="toolya-consent-statistics" type="checkbox" aria-describedby="toolya-statistics-description"><span><span data-purpose-title="statistics"></span><small id="toolya-statistics-description" data-purpose-description="statistics"></small></span></label><label><input id="toolya-consent-clarity" type="checkbox" aria-describedby="toolya-clarity-description"><span><span data-purpose-title="clarity"></span><small id="toolya-clarity-description" data-purpose-description="clarity"></small></span></label></div><div class="consent-error" role="status" hidden></div><div class="actions"><button type="button" class="reject">Ablehnen</button><button type="button" class="accept">Akzeptieren</button><button type="button" class="save">Auswahl speichern</button></div>';
  const statistics=panel.querySelector('#toolya-consent-statistics');
  const clarity=panel.querySelector('#toolya-consent-clarity');
  const error=panel.querySelector('.consent-error');
  function syncPanel() {
    statistics.checked=choice?.statistics===true;
    clarity.checked=choice?.clarity===true;
  }
  syncPanel();
  panel.hidden = choice !== null;
  document.body.appendChild(panel);
  function applyDecision(next) {
    const withdrawnStatistics=loaded && next?.statistics!==true;
    const withdrawnClarity=Boolean(document.getElementById('toolya-clarity-tag')) && next?.clarity!==true;
    choice=next;
    syncPanel();
    panel.hidden=choice!==null;
    if(!choice?.statistics){disableGoogle();clearPurposeCookies('statistics');}
    if(!choice?.clarity){disableClarity();clearPurposeCookies('clarity');}
    // Reload removes the withdrawn vendor's active code/listeners. Retained
    // consent and its cookies survive. Never restart a withdrawn purpose.
    if(withdrawnStatistics||withdrawnClarity){location.reload();return;}
    if(choice?.statistics)enableAnalytics();
    if(choice?.clarity)enableClarity();
  }
  function persist(next) {
    try {
      localStorage.setItem(KEY,JSON.stringify(next));
      sessionStorage.removeItem(BLOCK_KEY);
      const saved=readDecision();
      if(!samePurposes(saved,next)||saved?.decidedAt!==next.decidedAt)throw Error('Consent persistence failed');
      // Stop any still-open v2 tab when statistics are declined. Never write a legacy grant.
      if(!next.statistics)localStorage.setItem('toolya.analytics.consent.v2','no');
      return saved;
    } catch {
      try { sessionStorage.setItem(BLOCK_KEY,'1'); } catch {}
      try { localStorage.removeItem(KEY); } catch {}
      try { localStorage.setItem('toolya.analytics.consent.v2','no'); } catch {}
      return null;
    }
  }
  function decide(stats,recordings) {
    const saved=persist(decision(stats,recordings));
    error.hidden=!!saved;
    applyDecision(saved);
    if(saved)document.getElementById('toolya-consent-settings')?.focus({preventScroll:true});
  }
  panel.querySelector('.reject').addEventListener('click', () => decide(false,false));
  panel.querySelector('.accept').addEventListener('click', () => decide(true,true));
  panel.querySelector('.save').addEventListener('click', () => decide(statistics.checked,clarity.checked));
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

  link.addEventListener('click', e => { e.preventDefault(); syncPanel(); error.hidden=true; panel.hidden = false; panel.querySelector('.reject').focus(); });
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
  // React to changes in other tabs and revalidate a restored document.
  window.addEventListener('storage', event => {
    if(event.key==='toolya.analytics.consent.v2' && event.newValue==='no'){
      const latest=readDecision();
      // Legacy v2 had only the statistics purpose. Never infer a new grant.
      if(latest?.statistics){applyDecision(persist(decision(false,latest.clarity)));return;}
    } else if(event.key==='toolya.analytics.consent.v3' && event.newValue==='no'){
      const latest=readDecision();
      if(latest?.statistics||latest?.clarity){applyDecision(persist(decision(false,false)));return;}
    } else if(event.key!==KEY && event.key!==null)return;
    const next=readDecision();
    if(!samePurposes(choice,next))applyDecision(next);
    else choice=next;
  });
  window.addEventListener('pageshow', event => {
    if(!event.persisted)return;
    const next=readDecision();
    if(!samePurposes(choice,next)){applyDecision(next);return;}
    if((loaded&&!safeAnalyticsLocation()) || (document.getElementById('toolya-metricool-tracker') && !metricoolAllowedLocation()) || (document.getElementById('toolya-clarity-tag') &&
      !clarityModule?.mayLoadClarity(location.href,document.referrer))){
      disableGoogle();disableClarity();location.reload();
    }
  });
  applyDecision(choice);

}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();

})();
