import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('Inside is linked from navigation, secondary feature and fallback footer in both languages',()=>{for(const [path,target] of [['index.html','/hautnah/'],['en/index.html','/en/unplugged/']]){const d=parseHTML(read(path)).document;assert.equal(d.querySelector('.ty-inside-header'),null);assert.ok(d.querySelector('#menu a[href="'+target+'"]'));assert.equal(d.querySelector('.ty-inside-teaser'),null);const teaser=d.querySelector('main #inside.ty-inside-feature');assert.ok(teaser.querySelector('a.btn[href="'+target+'"]'));assert.ok(d.querySelector('footer a[href="'+target+'"]'));assert.equal(d.querySelectorAll('#toolsGrid .ty-tool-card').length,12);}});
test('shared footer has locale-aware Inside link',()=>{const p=read('shared/toolya/platform.mjs');assert.ok(p.includes("inside.href=new URL(englishHome?'../../en/unplugged/':'../../hautnah/'"));assert.ok(p.includes("inside.href=new URL(next?'../../en/unplugged/':'../../hautnah/'"));});

test('Homepage shows the follow links once and the magazine keeps its shared footer anchor',()=>{
 for(const [file,path,label] of [['index.html','/hautnah/','Toolya folgen'],['en/index.html','/en/unplugged/','Follow Toolya']]){
  const home=parseHTML(read(file)).document;
  assert.ok([...home.querySelectorAll('.ty-inside-feature h4')].some(h=>h.textContent===label));
  assert.equal(home.querySelectorAll('.ty-inside-feature .soc').length,7);
  const inside=parseHTML(read(path.slice(1)+'index.html')).document;
  assert.equal(inside.querySelector('main #toolya-folgen'),null);
  assert.equal(inside.querySelector('main .inside-social'),null);
  assert.ok(inside.querySelector('footer.b3-footer#toolya-folgen'));
  assert.ok(inside.querySelector('script[src^="/shared/toolya/platform.mjs"]'));
 }
});
