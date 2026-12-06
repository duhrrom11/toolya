import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const entry = readFileSync('tools/wishes/index.html', 'utf8');
const page = readFileSync('tools/wishes/public.html', 'utf8');
const app = readFileSync('tools/wishes/public-amazon.mjs', 'utf8');

test('public discovery entry does not require staging authentication', () => {
  assert.doesNotMatch(entry, /auth-page-gate|toolya-auth-pending|toolya-auth-verified/);
  const script=entry.match(/<script>([\s\S]*?)<\/script>/)[1];
  for(const [hash,expected] of [['#discover','#discover'],['#wishWorlds','#discover'],['#listsDashboard','#profile'],['#other','#other']]){
   let destination; const location={href:'https://toolya.app/tools/wishes/index.html?profile=fixture'+hash,search:'?profile=fixture',hash,replace(value){destination=value}};
   runInNewContext(script,{location,URL});
   assert.equal(destination.href,'https://toolya.app/tools/wishes/public.html?profile=fixture'+expected);
  }
});

test('public profile frontend uses production Supabase with bundled client', () => {
  assert.match(page, /mode:"production",url:"https:\/\/yheogmeaosuigyaxkwth\.supabase\.co"/);
  assert.match(app, /const PROD_PROJECT = 'yheogmeaosuigyaxkwth'/);
  assert.match(page, /assets\/vendor\/supabase-2\.119\.2\.js/);
  assert.doesNotMatch(page, /cdn\.jsdelivr\.net\/npm\/@supabase/);
});

test('public list page retains discovery, profile editing, and SEO entry points', () => {
  for (const id of ['search','results','favorites','profile','wishCardEditor']) {
    assert.match(page, new RegExp('id="' + id + '"'));
  }
  assert.match(page, /href="\/dashboard\/\?wishes=add#wish-profiles"/);
  assert.match(page, /rel="canonical"/);
  assert.match(page, /application\/ld\+json/);
});
