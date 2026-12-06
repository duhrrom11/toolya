// Microsoft Clarity: shared cookie-consent opt-in, public-content allowlist, fail closed.
// Account tools, sign-in/backup home pages and user-generated content are excluded.
export const CLARITY_ID = 'zg3qhq036h';
export const PUBLIC_CLARITY_PATHS = Object.freeze([
  "/amazon-wunschliste-veroeffentlichen/",
  "/parkplatz-merker/",
  "/pflanzenpflege/",
  "/toolya-dashboard/",
  "/umzugskisten/",
  "/verliehene-dinge/",
  "/wg-organisator/",
  "/zaehlerstaende/",
  "/legal.html",
  "/privacy.html",
  "/en/moving-boxes/",
  "/en/roommate-organizer/",
  "/en/plant-care/",
  "/en/parking-spot/",
  "/en/lent-items/",
  "/en/meter-readings/",
  "/en/publish-amazon-wishlist/",
  "/en/toolya-dashboard/",
  "/en/legal.html",
  "/en/privacy.html",
  "/hautnah/",
  "/en/unplugged/",
  "/hautnah/autor/",
  "/en/unplugged/author/",
  "/hautnah/ueber-romi/",
  "/en/unplugged/about-romi/",
  "/hautnah/internet-der-90er/",
  "/en/unplugged/internet-in-the-90s/",
  "/hautnah/entstehung-amazon-wunschlistensuche/",
  "/en/unplugged/origins-of-amazon-wish-list-search/",
  "/hautnah/entstehungsgeschichte/",
  "/en/unplugged/toolya-origin-story/",
  "/hautnah/toolya-und-toolina/",
  "/en/unplugged/toolya-and-toolina/",
  "/hautnah/warum-toolya-kostenlos-ist/",
  "/en/unplugged/why-toolya-is-free/",
  "/hautnah/softwareentwicklung-mit-ki/",
  "/en/unplugged/software-development-with-ai/",
  "/hautnah/zurueck-in-die-80er/",
  "/en/unplugged/back-to-the-eighties/",
  "/hautnah/zukunft/",
  "/en/unplugged/future/",
  "/hautnah/stories/",
  "/en/unplugged/stories/",
  "/hautnah/making-of/",
  "/en/unplugged/making-of/",
  "/hautnah/tipps-und-einblicke/",
  "/en/unplugged/tips-and-insights/",
  "/hautnah/team-und-werte/",
  "/en/unplugged/team-and-values/",
  "/labs/",
  "/en/labs/"
]);
const allowed = new Set(PUBLIC_CLARITY_PATHS);
const pendingStubs = new WeakMap();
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
      doc.getElementById('toolya-clarity-tag') || doc.querySelector('[data-clarity-unmask], input:not([type="hidden"]):not(#toolya-consent-panel input), textarea, select, [contenteditable]:not([contenteditable="false"])') ||
      win.clarity) return false;
  // Explicit whole-document masking precedes the first vendor request.
  doc.documentElement.setAttribute('data-clarity-mask', 'True');
  doc.body.setAttribute('data-clarity-mask', 'True');
  win.clarity = function () { (win.clarity.q ||= []).push(arguments); };
  pendingStubs.set(win,win.clarity);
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
    try {
      // A pending vendor response must not replay a queued grant after withdrawal.
      if(win.clarity===pendingStubs.get(win)&&Array.isArray(win.clarity?.q))win.clarity.q.length=0;
      win.clarity?.('consentv2', consentSignal(false));
      doc.getElementById('toolya-clarity-tag')?.remove?.();
    } catch {}
  }
  for (const name of ['_clck', '_clsk']) {
    for (const domain of ['', '; domain=toolya.app', '; domain=.toolya.app']) {
      try { doc.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax; Secure' + domain; } catch {}
    }
  }
  // The shared consent controller reloads the document on withdrawal.
  return pendingStubs.has(win)||Boolean(doc.getElementById('toolya-clarity-tag'));
}
