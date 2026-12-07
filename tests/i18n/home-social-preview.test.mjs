import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const english = readFileSync(new URL('../../en/index.html', import.meta.url), 'utf8');
function meta(html, key) {
  const values = [...html.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"\s*\/?>/g)].filter(m => m[1] === key);
  assert.equal(values.length, 1, key);
  return values[0][2];
}

test('sharing the root homepage uses the English social preview without changing German SEO', () => {
  for (const key of ['og:title', 'og:description', 'og:locale', 'twitter:title', 'twitter:description', 'og:image']) {
    assert.equal(meta(home, key), meta(english, key), key);
  }
  assert.equal(meta(home, 'og:locale'), 'en_GB');
  assert.match(meta(home, 'og:title'), /free online tools for everyday life/);
  assert.match(meta(home, 'og:description'), /free tools for home, finances and organisation/);
  assert.equal(meta(home, 'twitter:card'), 'summary_large_image');
  assert.equal(meta(home, 'og:url'), 'https://toolya.app/');
  assert.match(home, /<html lang="de"/);
  assert.match(home, /<title>Toolya – kostenlose Online-Tools für den Alltag<\/title>/);
  assert.match(meta(home, 'description'), /^Toolya bietet /);
  assert.match(home, /<link rel="canonical" href="https:\/\/toolya\.app\/">/);
});
