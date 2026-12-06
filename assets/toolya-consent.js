// Toolya analytics consent: no GA4, Metricool or Clarity requests until explicit opt-in.
(function () {
if (window.__toolyaConsentV5Initialized || window.__toolyaConsentV4Initialized) return;
window.__toolyaConsentV5Initialized = true;
// Also guard against a cached v4 entrypoint in the same document.
window.__toolyaConsentV4Initialized = true;
// Localized presentation only: the same two independent purpose choices
// apply in either language. No additional i18n runtime or external request.
const CONSENT_COPY=Object.freeze({
 de:{dialog:'Statistik-Einstellungen',heading:'Statistik bei Toolya',
  message:'Beide Zwecke sind freiwillig. Wähle einzeln und speichere deine Auswahl. Akzeptieren erlaubt beide, Ablehnen keinen. Zustimmung gilt je Zweck höchstens 180 Tage. Ablehnung bleibt gespeichert. ',
  stats:'Nutzungsstatistik (Google Analytics, Metricool)',statsDetail:'Seitenaufrufe und bestätigte Nutzungserfolge messen. Metricool nur auf öffentlichen Inhaltsseiten.',
  clarity:'Bedienbarkeit (Microsoft Clarity)',clarityDetail:'Klickkarten und maskierte Sitzungsaufzeichnungen nur auf freigegebenen öffentlichen Seiten.',save:'Auswahl speichern',error:'Deine Entscheidung konnte nicht gespeichert werden. Optionale Dienste bleiben deaktiviert.' ,
  privacy:'Datenschutz',privacyHref:'/privacy.html',reject:'Ablehnen',
  accept:'Akzeptieren',settings:'Cookie-Einstellungen'},
 en:{dialog:'Analytics settings',heading:'Analytics at Toolya',
  message:'Both purposes are optional. Select them individually and save your selection. Accept allows both; Reject allows neither. Without consent, these services are not loaded. Consent lasts up to 180 days per purpose. Refusal is remembered. ',
  stats:'Usage statistics (Google Analytics, Metricool)',statsDetail:'Measure page views and confirmed usage outcomes. Metricool on public content pages only.',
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
const KEY = 'toolya.analytics.consent.v5';
const LEGACY_V4 = 'toolya.analytics.consent.v4';
const LEGACY_KEYS = ['toolya.analytics.consent.v3','toolya.analytics.consent.v2','toolya.analytics.consent.v1'];
const BLOCK_KEY = 'toolya.analytics.withdrawn.v5';
const RENEWAL_SEEN = 'toolya.analytics.renewal-shown.v5';
const PURPOSES = ['statistics','clarity'];
// Bump only the changed purpose when the material consent information changes.
const NOTICE = Object.freeze({statistics:'statistics-2026-12-06-v5',clarity:'clarity-2026-12-06-v5'});
const TTL = 180 * 24 * 60 * 60 * 1000;
const GA_ID = 'G-11L9Y8YK7B';
const GA_DISABLED = 'ga-disable-' + GA_ID;
window[GA_DISABLED] = true;
const wallStart = Date.now();
const mono = () => typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : 0;
const monoStart = mono();
let highWater = wallStart;
let clockBlocked = false;
let storageBlocked = false;
function effectiveNow() {
  const wall=Date.now(), elapsed=Math.max(0,mono()-monoStart);
  // A materially backwards clock must not extend an existing grant.
  if(wall < Math.max(highWater,wallStart+elapsed)-300000) clockBlocked=true;
  highWater=Math.max(highWater,wall,wallStart+elapsed);
  return highWater;
}
const denied = () => ({decision:'denied'});
const unknown = (renewal=false) => ({decision:'unknown',...(renewal?{renewal:true}:{})});
function grant(purpose) {
  effectiveNow();
  const now=Date.now();
  return {decision:'granted',noticeVersion:NOTICE[purpose],decidedAt:new Date(now).toISOString(),expiresAt:new Date(now+TTL).toISOString(),language:consentLocale()};
}
function canonicalTime(value) {
  if(typeof value!=='string')return NaN;
  const time=Date.parse(value);
  return Number.isFinite(time)&&new Date(time).toISOString()===value?time:NaN;
}
function validatePurpose(value,purpose,now) {
  if(value?.decision==='denied')return denied();
  if(value?.decision!=='granted')return unknown(value?.renewal===true);
  const at=canonicalTime(value.decidedAt), expiry=canonicalTime(value.expiresAt);
  if(clockBlocked||value.noticeVersion!==NOTICE[purpose]||!['de','en'].includes(value.language)||
     !Number.isFinite(at)||!Number.isFinite(expiry)||at>now||expiry!==at+TTL||now>=expiry)return unknown(true);
  return {decision:'granted',noticeVersion:NOTICE[purpose],decidedAt:value.decidedAt,expiresAt:value.expiresAt,language:value.language};
}
function parseDecision(raw) {
  try {
    const v=JSON.parse(raw);
    if(!v||v.schemaVersion!==5)return null;
    const now=effectiveNow();
    return {schemaVersion:5,statistics:validatePurpose(v.statistics,'statistics',now),clarity:validatePurpose(v.clarity,'clarity',now)};
  } catch { return null; }
}
const isGranted=(record,purpose)=>record?.[purpose]?.decision==='granted';
function readDecision() {
  try {
    if(storageBlocked||sessionStorage.getItem(BLOCK_KEY)==='1')return null;
    const raw=localStorage.getItem(KEY), parsed=parseDecision(raw);
    if(parsed){
      const stored=JSON.parse(raw);
      if(PURPOSES.some(p=>stored[p]?.decision==='granted'&&!isGranted(parsed,p))){
        // Invalidate once in persistent storage, not merely in this document's
        // memory: a reload after a clock rollback must not resurrect a grant.
        const normalized=JSON.stringify(parsed);
        if(localStorage.getItem(KEY)!==raw)return null; // concurrent change; retry on revalidation
        localStorage.setItem(KEY,normalized);
        if(localStorage.getItem(KEY)!==normalized)throw Error('Consent invalidation failed');
      }
    }
    return parsed;
  } catch {
    storageBlocked=true;
    try{sessionStorage.setItem(BLOCK_KEY,'1');}catch{}
    return null;
  }
}
function samePurposes(a,b) { return JSON.stringify(a)===JSON.stringify(b); }
function migrateLegacy() {
  if(localStorage.getItem(KEY)!==null)return;
  const raw=localStorage.getItem(LEGACY_V4);
  if(raw!==null){
    let old;
    try{old=JSON.parse(raw);}catch{}
    if(old?.version===4&&typeof old.statistics==='boolean'&&typeof old.clarity==='boolean'){
      const migrated={schemaVersion:5,statistics:old.statistics===false?denied():unknown(),clarity:old.clarity===false?denied():unknown()};
      localStorage.setItem(KEY,JSON.stringify(migrated));
    }
    // Never leave an old v4 grant usable in a cached controller.
    localStorage.removeItem(LEGACY_V4);
  }else if(LEGACY_KEYS.map(k=>localStorage.getItem(k)).find(v=>v==='yes'||v==='no')==='no'){
    localStorage.setItem(KEY,JSON.stringify({schemaVersion:5,statistics:denied(),clarity:denied()}));
  }
}
let choice = null;
try {
  migrateLegacy();
  choice=readDecision();
  if(PURPOSES.some(p=>isGranted(choice,p))){
    // Verify that future revocation is writable; do not renew or rewrite timestamps.
    const raw=localStorage.getItem(KEY);
    localStorage.setItem(KEY,raw);
    if(localStorage.getItem(KEY)!==raw)throw Error('Consent persistence failed');
  }
} catch { storageBlocked=true;choice=null; }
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
let gaScriptReady = false;
let statisticsStopped = false;
let metricoolStarted = false;
let stopping = false;
let clarityStarted = false;
let clarityModule;
let publicModulePromise;
let editorObserver;
const EDITOR_BLOCK = 'toolya.analytics.reload-vendors-blocked.v5';
// Only explicitly vetted public content is eligible for vendors that require
// a document reload to stop. Editable tools, home/account and unknown routes
// must never start these vendors. No generic capture of private form drafts.
const publicModule = () => publicModulePromise ||= import('/shared/toolya/clarity-public.mjs?v=20261206-purpose-v5');
function hasEditableSurface() {
  return !!document.querySelector('input:not([type="hidden"]):not(#toolya-consent-panel input), textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [data-clarity-unmask]');
}
function reloadSafePublicPage() {
  // German legal pages mount editable platform settings asynchronously.
  if(['/legal.html','/privacy.html'].includes(location.pathname))return false;
  if(!clarityModule?.isClarityPage(location.pathname)||hasEditableSurface())return false;
  try {
    if(sessionStorage.getItem(EDITOR_BLOCK)==='1')return false;
    // Do not start a reload-only vendor when the tab's quarantine cannot be persisted.
    if(sessionStorage.getItem(EDITOR_BLOCK)!=='0')sessionStorage.setItem(EDITOR_BLOCK,'0');
    return sessionStorage.getItem(EDITOR_BLOCK)==='0';
  }catch{return false;}
}
function quarantineUnexpectedEditor() {
  if(stopping||!(metricoolStarted||clarityStarted)||!hasEditableSurface())return false;
  // A public non-editor document has become ineligible. Stop the optional
  // vendors before further user interaction; do not capture form values.
  // Persist only a tab-level block, not a path, identifier or draft.
  stopping=true;
  editorObserver?.disconnect();
  try{sessionStorage.setItem(EDITOR_BLOCK,'1');}catch{}
  disableGoogle();disableClarity();
  clearPurposeCookies('statistics');clearPurposeCookies('clarity');
  location.reload();
  return true;
}
function watchReloadOnlyVendors() {
  if(editorObserver)return;
  editorObserver=new MutationObserver(quarantineUnexpectedEditor);
  editorObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['type','contenteditable','role','data-clarity-unmask']});
}
const requestRevalidation=()=>window.dispatchEvent(new Event('toolya:consent-revalidate'));
function enableClarity() {
  if (stopping || !consentCurrent('clarity') || !analyticsAllowed || !safeAnalyticsLocation()) return;
  const start = () => publicModule().then(mod => {
    clarityModule = mod;
    if (!stopping && consentCurrent('clarity') && safeAnalyticsLocation() && reloadSafePublicPage()) {
      clarityStarted=mod.startClarity(window, document, 'yes')||clarityStarted;
      if(clarityStarted)watchReloadOnlyVendors();
    }
    else requestRevalidation();
  }).catch(() => { /* Optional analytics must not break Toolya. */ });
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}
function disableClarity() {
  clarityModule?.stopClarity(window, document);
}
function consentCurrent(purpose) {
  return !stopping && !(purpose==='statistics'&&statisticsStopped) && isGranted(choice,purpose) && isGranted(readDecision(),purpose);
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
  if (loaded) {
    statisticsStopped=true;
    // Do not let a delayed GA script drain queued grants/events after expiry.
    if(!gaScriptReady&&Array.isArray(window.dataLayer))window.dataLayer.length=0;
    window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
    document.getElementById('toolya-ga-tag')?.remove();
    document.getElementById('toolya-metricool-tracker')?.remove();
  }
}
function enableAnalytics() {
  if (loaded || statisticsStopped || !consentCurrent('statistics') || !analyticsAllowed || !safeAnalyticsLocation()) return;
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
  tag.id='toolya-ga-tag';
  tag.addEventListener('load',()=>{gaScriptReady=true;if(!consentCurrent('statistics'))requestRevalidation();},{once:true});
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
  // Metricool has no verified live-stop API. Never load it into an editor.
  publicModule().then(mod=>{clarityModule=mod;if(reloadSafePublicPage())enableMetricool();}).catch(()=>{});
}
function metricoolAllowedLocation() {
  // Unlike the explicitly sanitized GA4 events, Metricool may read the raw URL
  // and document.referrer. A script's referrerPolicy does not hide those DOM values.
  const privatePath = /^\/(?:admin(?:-stats-dashboard)?|auth|dashboard|tools\/estate)(?:[/.]|$)/i;
  if (!reloadSafePublicPage() || location.search || location.hash || privatePath.test(location.pathname)) return false;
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
    else if(!quarantineUnexpectedEditor()&&!consentCurrent('statistics'))requestRevalidation();
  }, {once:true});
  metricoolStarted=true;
  watchReloadOnlyVendors();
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
  let expiryTimer;
  let renewalShown=false;
  try{renewalShown=sessionStorage.getItem(RENEWAL_SEEN)==='1';}catch{}
  function syncPanel() {
    statistics.checked=isGranted(choice,'statistics');
    clarity.checked=isGranted(choice,'clarity');
  }
  function needsChoice() {
    return !choice||PURPOSES.some(p=>choice[p]?.decision==='unknown');
  }
  function showIfNeeded() {
    const renewal=PURPOSES.some(p=>choice?.[p]?.renewal);
    panel.hidden=!needsChoice()||(renewal&&renewalShown);
    if(!panel.hidden&&renewal){
      renewalShown=true;
      try{sessionStorage.setItem(RENEWAL_SEEN,'1');}catch{}
    }
  }
  syncPanel();
  panel.hidden=true;
  document.body.appendChild(panel);
  function scheduleCheck() {
    clearTimeout(expiryTimer);
    const now=effectiveNow();
    const deadlines=PURPOSES.filter(p=>isGranted(choice,p)).map(p=>Date.parse(choice[p].expiresAt));
    // Periodic revalidation also covers clock changes and suppressed storage events.
    if(deadlines.length)expiryTimer=setTimeout(revalidate,Math.max(1,Math.min(60000,...deadlines.map(t=>t-now))));
  }
  function applyDecision(next,{initial=false,manual=false}={}) {
    const withdrawnStatistics=metricoolStarted && !isGranted(next,'statistics');
    const withdrawnClarity=(clarityStarted||Boolean(document.getElementById('toolya-clarity-tag'))) && !isGranted(next,'clarity');
    const changed=!samePurposes(choice,next);
    choice=next;
    if(!isGranted(choice,'statistics')){disableGoogle();clearPurposeCookies('statistics');}
    if(!isGranted(choice,'clarity')){disableClarity();clearPurposeCookies('clarity');}
    // GA4's documented ga-disable flag stops sending without a reload. Keep
    // this document disabled even if consent is later renewed; restart only
    // on normal navigation, without replaying outcomes. Metricool/Clarity
    // require unloading and may start only on vetted non-editor pages.
    if(withdrawnStatistics||withdrawnClarity){
      clearTimeout(expiryTimer);
      if(!stopping){stopping=true;location.reload();}
      return;
    }
    if(initial||changed||manual){
      syncPanel();
      if(manual)panel.hidden=!!choice&&!needsChoice();
      else showIfNeeded();
    }
    if(isGranted(choice,'statistics'))enableAnalytics();
    if(isGranted(choice,'clarity'))enableClarity();
    scheduleCheck();
  }
  function revalidate() {
    const next=readDecision();
    if(!samePurposes(choice,next))applyDecision(next);
    else scheduleCheck();
  }
  function persist(next) {
    try {
      localStorage.setItem(KEY,JSON.stringify(next));
      sessionStorage.removeItem(BLOCK_KEY);
      storageBlocked=false;
      const saved=readDecision();
      if(!samePurposes(saved,next))throw Error('Consent persistence failed');
      // Stop any still-open old controller without writing any legacy grant.
      if(!isGranted(next,'statistics')&&localStorage.getItem('toolya.analytics.consent.v2')!=='no')localStorage.setItem('toolya.analytics.consent.v2','no');
      if(PURPOSES.every(p=>!isGranted(next,p))&&localStorage.getItem('toolya.analytics.consent.v3')==='yes')localStorage.setItem('toolya.analytics.consent.v3','no');
      if(localStorage.getItem(LEGACY_V4)!==null)localStorage.removeItem(LEGACY_V4);
      return saved;
    } catch {
      storageBlocked=true;
      try { sessionStorage.setItem(BLOCK_KEY,'1'); } catch {}
      try { localStorage.removeItem(KEY); } catch {}
      try { localStorage.setItem('toolya.analytics.consent.v2','no'); } catch {}
      return null;
    }
  }
  function decide(stats,recordings,renewAll=false) {
    // Read the latest state at the actual click. Saving an unchanged, still valid
    // grant must preserve the original deadline, not silently renew it.
    const latest=readDecision(), selected={statistics:stats,clarity:recordings};
    const next={schemaVersion:5};
    for(const p of PURPOSES){
      if(!selected[p])next[p]=denied();
      else if(!renewAll&&isGranted(latest,p))next[p]=latest[p];
      else if(!renewAll&&isGranted(choice,p))next[p]=unknown(true); // expired while panel was open: require another explicit choice
      else next[p]=grant(p);
    }
    // A grant invalidated during an open dialog is never implicitly renewed.
    const saved=persist(next);
    error.hidden=!!saved;
    applyDecision(saved,{manual:true});
    if(saved&&!needsChoice())document.getElementById('toolya-consent-settings')?.focus({preventScroll:true});
  }
  panel.querySelector('.reject').addEventListener('click', () => decide(false,false));
  panel.querySelector('.accept').addEventListener('click', () => decide(true,true,true));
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

  link.addEventListener('click', e => { e.preventDefault(); revalidate(); syncPanel(); error.hidden=true; panel.hidden = false; panel.querySelector('.reject').focus(); });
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
  // A cached legacy tab may withdraw, but may never extend/upgrade v5 grants.
  window.addEventListener('storage', event => {
    const latest=readDecision();
    let revoke=[];
    if(event.key==='toolya.analytics.consent.v2'&&event.newValue==='no')revoke=['statistics'];
    else if(event.key==='toolya.analytics.consent.v3'&&event.newValue==='no')revoke=PURPOSES;
    else if(event.key===LEGACY_V4&&event.newValue){
      try{const old=JSON.parse(event.newValue);if(old?.version===4)revoke=PURPOSES.filter(p=>old[p]===false);}catch{}
    }else if(event.key!==KEY&&event.key!==null)return;
    if(latest&&revoke.some(p=>latest[p]?.decision!=='denied')){
      const next={...latest};
      for(const p of revoke)next[p]=denied();
      applyDecision(persist(next));
    }else revalidate();
  });
  window.addEventListener('toolya:consent-revalidate',revalidate);
  window.addEventListener('focus',revalidate);
  document.addEventListener('visibilitychange',revalidate);
  window.addEventListener('pageshow', event => {
    if(stopping||quarantineUnexpectedEditor())return;
    const unsafeMetricool=metricoolStarted&&!metricoolAllowedLocation();
    const unsafeClarity=clarityStarted&&(!reloadSafePublicPage()||!clarityModule?.mayLoadClarity(location.href,document.referrer));
    if(unsafeMetricool||unsafeClarity){
      disableGoogle();disableClarity();stopping=true;location.reload();return;
    }
    if(loaded&&!safeAnalyticsLocation()){disableGoogle();clearPurposeCookies('statistics');}
    revalidate();
  });
  applyDecision(choice,{initial:true});

}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();

})();
