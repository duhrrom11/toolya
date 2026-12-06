#!/usr/bin/env node
'use strict';
// Sets <lastmod> for every sitemap URL to the date of the last commit that touched
// the page file (or today, when the file has uncommitted changes).
// Needs real git history: run locally after `git fetch --depth=1000`, not in a shallow CI clone.
//   node scripts/sitemap-lastmod.cjs
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const sitemapPath = path.join(root, 'sitemap.xml');
const origin = 'https://toolya.app';
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();

if (git('rev-parse', '--is-shallow-repository') === 'true' && Number(git('rev-list', '--count', 'HEAD')) < 200) {
  console.error('Shallow clone: fetch more history first (git fetch --depth=1000 origin main).');
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const status = execFileSync('git', ['status', '--porcelain'], {cwd: root, encoding: 'utf8'});
const dirty = new Set(status.split('\n').filter(Boolean).map(l => l.slice(3)));

const fileFor = url => {
  let file = decodeURIComponent(new URL(url).pathname).slice(1);
  if (!file || file.endsWith('/')) file += 'index.html';
  return file;
};

let xml = fs.readFileSync(sitemapPath, 'utf8');
let changed = 0;
xml = xml.replace(/<loc>([^<]+)<\/loc>(<lastmod>[^<]*<\/lastmod>)?/g, (all, loc) => {
  if (!loc.startsWith(origin + '/')) return all;
  const file = fileFor(loc);
  const date = dirty.has(file) ? today : git('log', '-1', '--format=%cs', '--', file) || today;
  const next = `<loc>${loc}</loc><lastmod>${date}</lastmod>`;
  if (next !== all) changed++;
  return next;
});
fs.writeFileSync(sitemapPath, xml);
console.log(`sitemap lastmod: ${changed} entries updated`);
