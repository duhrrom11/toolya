import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('Inside is linked from navigation, secondary feature and fallback footer in both languages',()=>{for(const [path,target] of [['index.html','/hautnah/'],['en/index.html','/en/unplugged/']]){const d=parseHTML(read(path)).document;assert.equal(d.querySelector('.ty-inside-header'),null);assert.ok(d.querySelector('.ty-adventure-nav a[href="'+target+'"]'));assert.equal(d.querySelector('.ty-inside-teaser'),null);const teaser=d.querySelector('.ty-adventure-panels .ty-inside-feature');assert.equal(teaser.querySelector('.ty-inside-feature-link').getAttribute('href'),target);assert.ok(d.querySelector('footer a[href="'+target+'"]'));assert.equal(d.querySelectorAll('#toolsGrid .ty-tool-card').length,12);}});
test('shared footer has locale-aware Inside link',()=>{const p=read('shared/toolya/platform.mjs');assert.ok(p.includes("inside.href=new URL(englishHome?'../../en/unplugged/':'../../hautnah/'"));assert.ok(p.includes("inside.href=new URL(next?'../../en/unplugged/':'../../hautnah/'"));});

test('Homepage follow shortcuts reach the shared magazine footer without a duplicate social section',()=>{
 for(const [file,path,label] of [['index.html','/hautnah/','Toolya folgen'],['en/index.html','/en/unplugged/','Follow Toolya']]){
  const home=parseHTML(read(file)).document;
  assert.equal(home.querySelector('.ty-inside-feature a[href="'+path+'#toolya-folgen"]')?.textContent,label);
  const inside=parseHTML(read(path.slice(1)+'index.html')).document;
  assert.equal(inside.querySelector('main #toolya-folgen'),null);
  assert.equal(inside.querySelector('main .inside-social'),null);
  assert.ok(inside.querySelector('footer.b3-footer#toolya-folgen'));
  assert.ok(inside.querySelector('script[src^="/shared/toolya/platform.mjs"]'));
 }
});
