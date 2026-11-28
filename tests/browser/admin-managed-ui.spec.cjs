const {test, expect} = require('playwright/test');

test.use({serviceWorkers: 'block'});
const origin = 'http://127.0.0.1:4173';
const profileId = '00000000-0000-4000-8000-000000000001';
const listId = '00000000-0000-4000-8000-000000000002';
const privateName = 'Private Person Öl';
const listName = 'Private Liste Öl';

// All writes are in-memory mutations of synthetic records, never forwarded.
async function adminFixture(page) {
  const calls = [], unexpected = [], errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  let profiles = [{id: profileId, display_name: privateName, country: 'DE',
    bio: 'Privater Text Öl', visibility: 'private', wishlist_directory_lists: [
      {id: listId, name: listName, url: 'https://www.amazon.de/hz/wishlist/ls/FIXTURE',
       occasion: 'Privater Anlass', visibility: 'private'}]}];
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin) {
      if (url.pathname === '/assets/vendor/supabase-2.119.2.js') {
        return route.fulfill({contentType: 'text/javascript', body: `
          window.supabase = {createClient: () => ({auth: {
            getSession: async () => ({data: {session: {access_token: 'fixture-only'}}, error: null}),
            onAuthStateChange: () => ({data: {subscription: {unsubscribe(){}}}})
          }})};`});
      }
      if (!['GET','HEAD'].includes(request.method())) {
        unexpected.push(request.url()); return route.abort();
      }
      return route.continue();
    }
    if (url.origin !== 'https://yheogmeaosuigyaxkwth.supabase.co' || url.pathname !== '/functions/v1/wishlist-discovery') {
      if (!['GET','HEAD'].includes(request.method())) unexpected.push(request.url());
      return route.abort();
    }
    const headers = {'access-control-allow-origin': origin,
      'access-control-allow-headers': 'authorization,apikey,content-type',
      'access-control-allow-methods': 'POST,OPTIONS'};
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
    if (request.method() !== 'POST' || request.headers().authorization !== 'Bearer fixture-only') {
      unexpected.push(request.url()); return route.fulfill({status: 403, headers, json: {error:'Fixture rejected request'}});
    }
    const body = request.postDataJSON(); calls.push(body);
    let result;
    switch (body.action) {
      case 'list': result = {rows: [], configured: false, quota: {remaining: 0}, health: {}, healthReview: []}; break;
      case 'directory_admin_list': result = {profiles}; break;
      case 'directory_admin_save':
        if (body.id === profileId && profiles.length === 1) {
          profiles = profiles.map(p => ({...p, ...body.values})); result = {};
        } break;
      case 'directory_admin_list_delete':
        if (body.id === listId && body.profile_id === profileId && profiles[0]?.wishlist_directory_lists.some(l => l.id === listId)) {
          profiles = profiles.map(p => ({...p, wishlist_directory_lists: []})); result = {};
        } break;
      case 'directory_admin_delete':
        if (body.id === profileId && profiles.length === 1) { profiles = []; result = {}; } break;
    }
    if (!result) { unexpected.push(body); return route.fulfill({status:400,headers,json:{error:'Unexpected fixture action'}}); }
    return route.fulfill({headers, json: result});
  });
  await page.goto(origin + '/admin-stats-dashboard/wishlist-finder.html?lang=de');
  await expect(page.locator('#finder')).toBeVisible();
  await expect(page.locator('[data-admin-locale=de]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#openManaged').click();
  await expect(page.locator('#managedProfiles > details > summary')).toContainText(privateName);
  return {calls, unexpected, errors, state: () => structuredClone(profiles),
    writes: () => calls.filter(c => !['list','directory_admin_list'].includes(c.action))};
}
async function locale(page, lang) {
  await page.locator('[data-admin-locale="' + lang + '"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
}

test('i18n runtime: admin managedStatus real save in DE and EN', {annotation:{type:'toolya-runtime-message-v2',description:JSON.stringify({schemaVersion:2,id:'admin.managed.save-status'})}}, async ({page}) => {
  const f = await adminFixture(page);
  for (const [index, lang] of ['de','en','de'].entries()) {
    await locale(page, lang);
    const profile = page.locator('#managedProfiles > details');
    await profile.locator(':scope > summary').click();
    const form = profile.locator(':scope > form').first();
    const bio = 'Private Beschreibung Öl ' + index;
    await form.locator('[name=bio]').fill(bio);
    await form.locator('button').click();
    await expect.poll(() => f.writes().length).toBe(index + 1);
    await expect(profile).not.toHaveAttribute('open', '');
    await expect(profile.locator(':scope > form').first().locator('[name=bio]')).toHaveValue(bio);
    await expect(page.locator('#managedStatus')).toHaveText(lang === 'en' ? 'Saved.' : 'Gespeichert.');
    expect(f.writes().at(-1)).toMatchObject({action:'directory_admin_save', id:profileId, values:{display_name:privateName, bio}});
    expect(f.state()[0].bio).toBe(bio);
    await expect(profile.locator(':scope > summary')).toContainText(privateName);
  }
  expect(f.unexpected).toEqual([]);
    expect(f.errors).toEqual([]);
});

for (const variant of [
  {name:'list', de:'Diese Liste endgültig löschen?', en:'Permanently delete this list?', action:'directory_admin_list_delete', payload:{id:listId,profile_id:profileId}},
  {name:'profile', de:'Profil samt Listen endgültig löschen?', en:'Permanently delete the profile and all its lists?', action:'directory_admin_delete', payload:{id:profileId}}
]) {
  test('i18n runtime: admin managed ' + variant.name + ' deletion cancellation and confirmation', {annotation:{type:'toolya-runtime-message-v2',description:JSON.stringify({schemaVersion:2,id:'admin.managed.delete-'+variant.name})}}, async ({page}) => {
    const f = await adminFixture(page), before = f.state();
    const profile = page.locator('#managedProfiles > details');
    await profile.locator(':scope > summary').click();
    const list = profile.locator(':scope > details').filter({has:page.locator('summary').filter({hasText:listName})});
    if (variant.name === 'list') await list.locator(':scope > summary').click();
    const button = variant.name === 'list' ? list.locator('button[type=button]') : profile.locator(':scope > button[type=button]');
    for (const [index, lang] of ['de','en','de'].entries()) {
      await locale(page, lang);
      const accept = index === 2;
      const pending = page.waitForEvent('dialog', {timeout:5000});
      const click = button.click();
      const dialog = await pending;
      const actual = {type:dialog.type(), message:dialog.message()};
      if (accept) await dialog.accept(); else await dialog.dismiss();
      await click;
      expect(actual).toEqual({type:'confirm',message:variant[lang]});
      if (!accept) {
        expect(f.writes()).toEqual([]); expect(f.state()).toEqual(before);
        await expect(button).toBeVisible();
      } else {
        await expect.poll(() => f.writes()).toEqual([{action:variant.action,...variant.payload}]);
        if (variant.name === 'list') {
          await expect(profile.locator(':scope > summary')).toContainText(privateName+' · 0');
          await expect(list).toHaveCount(0);
          expect(f.state()[0].wishlist_directory_lists).toEqual([]);
        } else {
          await expect(profile).toHaveCount(0); expect(f.state()).toEqual([]);
        }
      }
    }
    expect(f.unexpected).toEqual([]);
    expect(f.errors).toEqual([]);
  });
}
