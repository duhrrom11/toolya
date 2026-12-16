// Pure roulette logic, kept separate so it can be tested without a browser.
// `amazonListUrl` is injected: in production it is Toolya's own validator from
// /tools/wishes/public-profile-model.mjs, which accepts only real
// Amazon Wish List URLs, strips every existing parameter and then sets the
// affiliate tag exactly once. Nothing here invents a profile or a link.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function usableProfiles(rows, amazonListUrl) {
  const seen = new Map();
  for (const p of Array.isArray(rows) ? rows : []) {
    if (!p || !UUID.test(p.user_id || '') || !String(p.display_name || '').trim()) continue;
    const lists = (Array.isArray(p.lists) ? p.lists : [])
      .map(l => ({ name: String(l?.name || '').trim(), occasion: String(l?.occasion || '').trim(), url: l?.url ? amazonListUrl(l.url) : null }))
      .filter(l => l.url);
    if (!lists.length || seen.has(p.user_id)) continue;
    seen.set(p.user_id, { ...p, display_name: String(p.display_name).trim(), lists });
  }
  return [...seen.values()];
}

// Uniform pick that avoids repeating the previous result when it can.
export function pickProfile(profiles, previousId = null, random = Math.random) {
  if (!profiles.length) return null;
  const pool = profiles.length > 1 ? profiles.filter(p => p.user_id !== previousId) : profiles;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

export function profileUrl(id, origin = 'https://toolya.app') {
  const u = new URL('/tools/wishes/public.html', origin);
  u.searchParams.set('lang', 'en');
  if (UUID.test(id || '')) u.searchParams.set('profile', id);
  return u.href;
}
