import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const files=execFileSync('git',['ls-files','*.html'],{encoding:'utf8'}).split('\n').filter(f=>f&&!f.startsWith('tests/'));
// SHA-384 of dist/umd/i18next.min.js from the npm package i18next@23.16.8.
const i18next='sha384-ZB4j+Y4rqTlON+loxr/YKq9WV8qBuZOqKukqmQVgcZ0GFy93B7TMCSezcrRkfJF5';
const installed='node_modules/i18next/dist/umd/i18next.min.js';

test('every static external script is pinned with integrity and anonymous CORS',()=>{
 let pinned=0;
 for(const file of files)for(const [tag,src] of readFileSync(file,'utf8').matchAll(/<script\b[^>]*\bsrc=["'](https?:\/\/[^"']+)["'][^>]*>/g)){
  if(!/^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com)\//.test(src))continue;
  assert.match(tag,/ integrity="sha384-[A-Za-z0-9+/]{64}"/,file);assert.match(tag,/ crossorigin="anonymous"/,file);
  if(src.includes('/i18next@')){assert.ok(tag.includes('integrity="'+i18next+'"'),file+': unexpected hash');pinned++}
 }
 // Seit 31.12.2026 liegt i18next auf allen Seiten lokal; die Datei muss dem npm-Paket entsprechen.
 assert.equal(pinned,0);
 assert.equal('sha384-'+createHash('sha384').update(readFileSync('assets/vendor/i18next-23.16.8.min.js')).digest('base64'),i18next);
 if(existsSync(installed))assert.equal('sha384-'+createHash('sha384').update(readFileSync(installed)).digest('base64'),i18next);
});

test('libraries loaded on demand carry an integrity value',()=>{
 for(const file of ['shared/toolya/pdf-export.mjs','shared/toolya/qr-generator.mjs','tools/moving/index.html']){
  const source=readFileSync(file,'utf8');
  assert.match(source,/https:\/\/cdnjs\.cloudflare\.com/);assert.match(source,/sha384-[A-Za-z0-9+/]{64}/,file);
  assert.match(source,/script\.integrity = /);assert.match(source,/script\.crossOrigin = 'anonymous'/);
 }
});
