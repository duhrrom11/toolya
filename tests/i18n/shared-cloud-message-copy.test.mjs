import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const source = await readFile(new URL('../../shared/toolya/cloud-page-status.js',import.meta.url),'utf8');

function fixture(href, saved='de') {
 const {document,window:dom} = parseHTML('<html lang="de"><body></body></html>');
 const window = {location:new URL(href),localStorage:{getItem:key=>key==='toolya-locale-v1'?saved:null}};
 runInNewContext(source,{document,window,URLSearchParams});
 return {document,dom,window};
}

test('cloud messages use requested English before the app language handler initializes',()=>{
 const {document,window}=fixture('https://toolya.app/tools/pet-health/index.html?lang=en-GB');
 window.toolyaCloudPageStatus('load-failed');
 const gate=document.querySelector('#toolya-cloud-gate');
 assert.equal(gate.lang,'en');
 assert.match(gate.querySelector('p').textContent,/^Your saved data could not be loaded/);
 assert.equal(gate.querySelector('button').textContent,'Try again');
 window.toolyaCloudPageStatus('signed-out');
 assert.equal(gate.querySelector('a').getAttribute('href'),'/en/?settings=1');
 assert.equal(gate.querySelector('a').textContent,'Sign in');
});

test('cloud message and sign-in link switch back to German without changing the state',()=>{
 const {document,dom,window}=fixture('https://toolya.app/tools/loans/index.html','en');
 window.toolyaCloudPageStatus('signed-out');
 const gate=document.querySelector('#toolya-cloud-gate');
 const link=gate.querySelector('a');
 assert.equal(link.getAttribute('href'),'/en/?settings=1');
 window.__toolyaUILocale='de';
 document.dispatchEvent(new dom.Event('toolya:locale-change'));
 assert.equal(gate.lang,'de');
 assert.equal(gate.dataset.cloudState,'signed-out');
 assert.equal(gate.querySelector('a'),link);
 assert.equal(link.getAttribute('href'),'../../?settings=1');
 assert.equal(link.textContent,'Zur Anmeldung');
});
