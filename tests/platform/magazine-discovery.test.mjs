import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('Inside is linked from header, after tools and fallback footer in both languages',()=>{for(const [path,target] of [['index.html','/hautnah/'],['en/index.html','/en/unplugged/']]){const d=parseHTML(read(path)).document;assert.equal(d.querySelector('.ty-inside-header').getAttribute('href'),target);const teaser=d.querySelector('.ty-inside-teaser');assert.equal(teaser.previousElementSibling.id,'toolsGrid');assert.equal(teaser.querySelector('a').getAttribute('href'),target);assert.ok(d.querySelector('footer a[href="'+target+'"]'));assert.equal(d.querySelectorAll('#toolsGrid .ty-tool-card').length,12);}});
test('shared footer has locale-aware Inside link',()=>{const p=read('shared/toolya/platform.mjs');assert.ok(p.includes("inside.href=new URL(englishHome?'../../en/unplugged/':'../../hautnah/'"));assert.ok(p.includes("inside.href=new URL(next?'../../en/unplugged/':'../../hautnah/'"));});
