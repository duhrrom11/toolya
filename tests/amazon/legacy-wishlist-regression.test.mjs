// Extracted from PR #13: retain architecture-independent checks only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const source=name=>readFileSync(new URL('../../tools/wishes/'+name,import.meta.url),'utf8');

test('Wishlist entry modules parse without execution',()=>{
 for(const file of ['app.mjs','lists-dashboard.mjs','gift-start.mjs','workspace.mjs','gift-finder.mjs','wish-worlds.mjs','amazon-import.mjs','gift-planner.mjs'])
  assert.doesNotThrow(()=>execFileSync(process.execPath,['--check',fileURLToPath(new URL('../../tools/wishes/'+file,import.meta.url))],{stdio:'pipe'}),file);
});
test('wishlist and Amazon import remain wired',()=>{
 const app=source('app.mjs');
 assert.match(app,/mountListsDashboard/);
 assert.match(app,/amazon-import\.mjs/);
});
test('Wishlist navigation has no dangling local anchors or duplicate ids',()=>{
 const html=source('index.html');
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
 const known=new Set(ids);
 assert.equal(known.size,ids.length,'duplicate HTML ids');
 for(const match of html.matchAll(/href="#([^"]+)"/g))
  assert.ok(known.has(match[1]),'dangling anchor: '+match[1]);
});
