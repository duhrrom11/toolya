// Pages with a Supabase session must not run unpinned third-party JavaScript:
// a changed CDN response could read the login token from localStorage.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, existsSync} from 'node:fs';

const pages = execFileSync('git', ['ls-files', '*.html'], {encoding: 'utf8'})
  .split('\n').filter(p => p && !/^(docs|tests)\//.test(p));
const scriptSources = html => [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);

test('no page loads the Tailwind Play CDN or an unpinned CDN script', () => {
  const offenders = [];
  for (const page of pages) {
    for (const src of scriptSources(readFileSync(page, 'utf8'))) {
      if (!/^https?:\/\//.test(src)) continue;
      const url = new URL(src);
      const npmPath = url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'unpkg.com'
        ? url.pathname.replace(/^\/npm\//, '/') : null;
      if (url.hostname === 'cdn.tailwindcss.com'
        || /@latest\b/.test(src)
        || (npmPath && !/^\/(?:@[^/]+\/)?[^/@]+@\d+\.\d+\.\d+\//.test(npmPath))) offenders.push(`${page}: ${src}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('former Play CDN pages use the static Tailwind build', () => {
  const css = 'assets/toolya-tool-utilities.css';
  assert.ok(existsSync(css), 'run scripts/build-tool-utilities.sh');
  assert.match(readFileSync(css, 'utf8'), /\.hidden\{display:none\}/);
  for (const page of ['legal.html', 'privacy.html', ...['baking', 'budget', 'car', 'housemates', 'loans', 'meters', 'moving', 'parking', 'pet-health', 'plants'].map(t => `tools/${t}/index.html`)]) {
    assert.match(readFileSync(page, 'utf8'), /<link rel="stylesheet" href="\/assets\/toolya-tool-utilities\.css">/, page);
  }
});
