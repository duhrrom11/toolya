import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('Inside is linked from header and prominent feature plus fallback footer in both languages',()=>{for(const [path,target] of [['index.html','/hautnah/'],['en/index.html','/en/unplugged/']]){const d=parseHTML(read(path)).document;assert.equal(d.querySelector('.ty-inside-header'),null);assert.ok(d.querySelector('.ty-adventure-nav a[href="'+target+'"]'));assert.equal(d.querySelector('.ty-inside-teaser'),null);const teaser=d.querySelector('header .ty-inside-feature');assert.equal(teaser.querySelector('.ty-inside-feature-link').getAttribute('href'),target);assert.ok(d.querySelector('footer a[href="'+target+'"]'));assert.equal(d.querySelectorAll('#toolsGrid .ty-tool-card').length,12);}});
test('shared footer has locale-aware Inside link',()=>{const p=read('shared/toolya/platform.mjs');assert.ok(p.includes("inside.href=new URL(englishHome?'../../en/unplugged/':'../../hautnah/'"));assert.ok(p.includes("inside.href=new URL(next?'../../en/unplugged/':'../../hautnah/'"));});

test('The homepage shortcut reaches the same social profiles in both Inside editions',()=>{
 const expected=[
  'https://www.youtube.com/channel/UC3CQK0GX5YpAIA7cQYneAuQ',
  'https://www.instagram.com/toolyaapp/',
  'https://www.instagram.com/toolyaapp.en/',
  'https://bsky.app/profile/toolyaapp.bsky.social',
  'https://www.threads.com/@toolyaapp',
  'https://www.facebook.com/1438546129346167',
  'https://www.pinterest.com/toolyaapp/',
  'https://www.tiktok.com/@toolya.free.online',
 ];
 for(const [file,path,label] of [['index.html','/hautnah/','Toolya folgen'],['en/index.html','/en/unplugged/','Follow Toolya']]){
  const home=parseHTML(read(file)).document;
  const shortcut=home.querySelector('.ty-inside-feature a[href="'+path+'#toolya-folgen"]');
  assert.equal(shortcut?.textContent,label);
  const inside=parseHTML(read(path.slice(1)+'index.html')).document;
  const section=inside.querySelector('main #toolya-folgen');
  assert.equal(section?.querySelector('h2')?.textContent,label);
  assert.deepEqual([...section.querySelectorAll('a')].map(link=>link.getAttribute('href')),expected);
  for(const href of expected)assert.equal(inside.querySelector('header a[href="'+href+'"], footer a[href="'+href+'"]'),null);
 }
});
