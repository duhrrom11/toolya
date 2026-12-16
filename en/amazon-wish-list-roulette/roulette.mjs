// Amazon Wish List Roulette.
// Data route is Toolya's own, copied from tools/wishes/public-amazon.mjs:
// guests may spin: the page reads only the public directory projection
// (visibility='directory' profiles/lists, anon SELECT) read-only with
// an anonymous client: wishlist_directory, the same public fields, limit 80.
// Amazon links go through Toolya's amazonListUrl(), which validates the URL,
// strips all parameters and sets the affiliate tag once. No profile, name or
// link on this page is invented or hard-coded.
import { amazonListUrl } from '/tools/wishes/public-profile-model.mjs';
import { usableProfiles, pickProfile, profileUrl } from './roulette-logic.mjs';

const $ = id => document.getElementById(id);
const el = (tag, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MASCOT = '/assets/toolya/headers/toolya_wishlist_turquoise_welcome_400.webp';
let profiles = [], previousId = null, rotation = 0, spinning = false;

function httpsUrl(value) {
  try { const u = new URL(String(value).trim()); return u.protocol === 'https:' && !u.username && !u.password && !u.port ? u.href : ''; }
  catch { return ''; }
}

async function loadProfiles() {
  const c = window.HELPERLEIN_SUPABASE_CONFIG;
  if (!c || c.mode !== 'production' || !window.supabase?.createClient) throw new Error('config');
  const publicDb = window.supabase.createClient(c.url, c.publishableKey, { accessToken: async () => null });
  const { data, error } = await publicDb.from('wishlist_directory')
    .select('user_id,display_name,city,country,bio,logo_url,lists,imported')
    .order('updated_at', { ascending: false }).limit(80);
  if (error) throw new Error('directory');
  return usableProfiles(data, amazonListUrl);
}

function renderResult(p) {
  const box = $('result'); box.replaceChildren(); box.hidden = false;
  const who = el('div', '', 'who');
  const img = document.createElement('img');
  img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
  img.src = httpsUrl(p.logo_url || '') || MASCOT;
  img.onerror = () => { img.onerror = null; img.src = MASCOT; };
  const head = el('div');
  head.append(el('p', p.imported ? 'Added by Toolya' : 'Public Amazon Wish List profile', 'tag'), el('h2', p.display_name));
  const place = [p.city, p.country].filter(Boolean).join(' · ');
  if (place) head.append(el('p', '📍 ' + place, 'place'));
  who.append(img, head); box.append(who);
  if (p.bio) box.append(el('p', String(p.bio).slice(0, 600), 'bio'));
  if (p.imported) box.append(el('p', 'Name from a publicly linked source · identity not confirmed by Toolya.', 'source'));

  const actions = el('div', '', 'actions');
  for (const l of p.lists) {
    const a = el('a', '🎁 Open this Amazon Wish List on Amazon ↗', 'cta');
    a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer sponsored';
    if (l.name) a.setAttribute('aria-label', 'Open the Amazon Wish List "' + l.name + '" on Amazon');
    actions.append(a);
  }
  const row = el('div', '', 'row');
  const profile = el('a', 'View the profile', 'ghost'); profile.href = profileUrl(p.user_id, location.origin);
  const again = el('button', 'Spin again', 'ghost'); again.type = 'button'; again.onclick = spin;
  const share = el('button', 'Share the roulette', 'ghost'); share.type = 'button';
  share.onclick = async () => {
    const data = { title: 'Amazon Wish List Roulette | Toolya', text: "Don't know who to surprise today? Spin the Amazon Wish List Roulette.", url: location.href };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(location.href); $('status').textContent = 'Link copied.'; } }
    catch { /* The visitor closed the share sheet. */ }
  };
  row.append(profile, again, share); actions.append(row); box.append(actions);
  box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
}

async function spin() {
  if (spinning || !profiles.length) return;
  spinning = true; $('spin').disabled = true; $('result').hidden = true;
  const winner = pickProfile(profiles, previousId);
  previousId = winner.user_id;
  if (!reduced) {
    rotation += 1800 + Math.floor(Math.random() * 360);
    $('wheel').style.transform = 'rotate(' + rotation + 'deg)';
    const started = Date.now();
    await new Promise(resolve => {
      const tick = () => {
        const t = Date.now() - started;
        if (t >= 3400) return resolve();
        $('reel').textContent = profiles[Math.floor(Math.random() * profiles.length)].display_name;
        setTimeout(tick, 60 + (t / 3400) * 320); // the reel slows down with the wheel
      };
      tick();
    });
  }
  $('reel').textContent = winner.display_name;
  $('status').textContent = 'The roulette landed on a real public Amazon Wish List.';
  renderResult(winner);
  spinning = false; $('spin').disabled = false;
}

$('spin').addEventListener('click', spin);

$('status').textContent = 'Loading the public Amazon Wish Lists …';
try {
  profiles = await loadProfiles();
  $('status').textContent = profiles.length
    ? profiles.length + ' real public Amazon Wish List profiles are in the roulette. Free to spin — no account needed. Good luck!'
    : 'No public Amazon Wish List is available right now. Please try again later.';
  $('spin').disabled = !profiles.length;
} catch {
  $('status').textContent = 'The public Amazon Wish Lists could not be loaded right now. Please reload the page.';
  $('spin').disabled = true;
}
