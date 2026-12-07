import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {readFileSync} from 'node:fs';
import {mountBrowserTranslationSettings} from '../../shared/toolya/i18n/browser-translation-help.mjs';

function fixture(){
 const {document}=parseHTML('<!doctype html><html lang="de"><head></head><body><header><a class="brand">Toolya</a></header><dialog id="settingsModal"><div class="ty-settings-panel"><button id="cancelSettingsBtn">Schließen</button></div></dialog></body></html>');
 return document;
}
test('browser translation guidance is a collapsed bilingual section inside shared settings',()=>{
 const document=fixture(),surface=document.querySelector('.ty-settings-panel');
 const section=mountBrowserTranslationSettings({document,surface,locale:'de'});
 assert.ok(section);
 assert.equal(section.element.tagName,'DETAILS');
 assert.equal(section.element.hasAttribute('open'),false);
 assert.equal(section.element.parentElement,surface);
 assert.equal(section.element.lang,'de');
 assert.equal(section.element.querySelector('summary').textContent,'Sprache und Übersetzung');
 assert.match(section.element.querySelector('p').textContent,/Browsermenü/);
 assert.equal(document.querySelector('.brand').getAttribute('translate'),'no');
 const style=document.querySelector('link[data-browser-translation-help-style]');
 assert.ok(style);
 assert.match(style.href,/browser-translation-help\.css$/);
 assert.doesNotMatch(style.href,/^https?:/);
 section.setLocale('en');
 const summaryNode=section.element.querySelector('summary').firstChild;
 const textNode=section.element.querySelector('p').firstChild;
 section.setLocale('en');
 assert.equal(section.element.querySelector('summary').firstChild,summaryNode);
 assert.equal(section.element.querySelector('p').firstChild,textNode);
 assert.equal(section.element.lang,'en');
 assert.equal(section.element.querySelector('summary').textContent,'Language and translation');
 assert.match(section.element.querySelector('p').textContent,/browser menu/);
});
test('settings guidance is deduplicated and requires a shared settings surface',()=>{
 const document=fixture(),surface=document.querySelector('.ty-settings-panel');
 assert.equal(mountBrowserTranslationSettings({document,locale:'de'}),null);
 const first=mountBrowserTranslationSettings({document,surface,locale:'de'});
 const second=mountBrowserTranslationSettings({document,surface,locale:'en'});
 assert.equal(surface.querySelectorAll('[data-browser-translation-settings]').length,1);
 assert.equal(second.element,first.element);
 assert.equal(second.element.lang,'en');
});
test('browser translation guidance is mounted by the shared platform settings, not public page content',()=>{
 const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 const platform=read('shared/toolya/platform.mjs');
 assert.match(platform,/mountBrowserTranslationSettings/);
 assert.match(platform,/mountBrowserTranslationSettings\(\{document,surface,locale:platformLocale\(\)\}\)/);
 for(const path of ['shared/toolya/i18n/public-home.mjs','shared/toolya/i18n/marketing.mjs','shared/toolya/i18n/wishes-entry.mjs']){
  assert.doesNotMatch(read(path),/mountBrowserTranslation(?:Help|Settings)/);
 }
 assert.doesNotMatch(read('shared/toolya/i18n/tool-entry.mjs'),/mountBrowserTranslation(?:Help|Settings)/);
});
