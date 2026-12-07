import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {readFileSync} from 'node:fs';
import {mountBrowserTranslationHelp} from '../../shared/toolya/i18n/browser-translation-help.mjs';

function fixture(){
 const {document}=parseHTML('<!doctype html><html lang="de"><head></head><body><header><nav><span class="lang"><a data-set-locale="de">DE</a><a data-set-locale="en">EN</a></span></nav></header><main><a class="brand">Toolya</a></main></body></html>');
 return document;
}
test('public browser translation help is local, collapsed, bilingual and preserves the Toolya wordmark',()=>{
 const document=fixture(),anchor=document.querySelector('.lang');
 const help=mountBrowserTranslationHelp({document,anchor,locale:'de'});
 assert.ok(help);
 assert.equal(help.element.tagName,'DETAILS');
 assert.equal(help.element.hasAttribute('open'),false);
 assert.equal(help.element.parentElement,anchor.parentElement);
 assert.equal(help.element.lang,'de');
 assert.equal(help.element.querySelector('summary').textContent,'Weitere Sprachen?');
 assert.match(help.element.querySelector('p').textContent,/Browsermenü/);
 assert.equal(document.querySelector('.brand').getAttribute('translate'),'no');
 const style=document.querySelector('link[data-browser-translation-help-style]');
 assert.ok(style);
 assert.match(style.href,/browser-translation-help\.css$/);
 assert.doesNotMatch(style.href,/^https?:/);
 help.setLocale('en');
 assert.equal(help.element.lang,'en');
 assert.equal(help.element.querySelector('summary').textContent,'More languages?');
 assert.match(help.element.querySelector('p').textContent,/browser menu/);
});
test('help requires an existing public language control and does not duplicate itself',()=>{
 const document=fixture(),anchor=document.querySelector('.lang');
 assert.equal(mountBrowserTranslationHelp({document:{querySelector(){return null}},locale:'de'}),null);
 const first=mountBrowserTranslationHelp({document,anchor,locale:'de'});
 const second=mountBrowserTranslationHelp({document,anchor,locale:'en'});
 assert.equal(document.querySelectorAll('[data-browser-translation-help]').length,1);
 assert.equal(second.element,first.element);
 assert.equal(second.element.lang,'en');
});
test('browser guidance is wired only to public page entrypoints',()=>{
 const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 for(const path of ['shared/toolya/i18n/public-home.mjs','shared/toolya/i18n/marketing.mjs','shared/toolya/i18n/wishes-entry.mjs']){
  assert.match(read(path),/browser-translation-help\.mjs/);
 }
 assert.doesNotMatch(read('shared/toolya/i18n/tool-entry.mjs'),/browser-translation-help\.mjs/);
});
