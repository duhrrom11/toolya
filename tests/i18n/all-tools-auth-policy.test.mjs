import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const read=path=>readFileSync(resolve(import.meta.dirname,'../../'+path),'utf8');
const gatedTools=['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants'];

test('all twelve tools require a verified Toolya account',()=>{
 for(const slug of gatedTools){
  const html=read('tools/'+slug+'/index.html');
  assert.match(html,/auth-page-gate\.js/,slug);
  assert.match(html,/kostenloses Toolya-Konto/,slug+' German account copy');
  assert.match(html,/free Toolya account/,slug+' English account copy');
 }
 assert.match(read('tools/estate/index.html'),/id="login-panel"/);
 const wishes=read('tools/wishes/public.html');
 assert.equal([...wishes.matchAll(/<script\b[^>]*\bsrc="[^"]*\/assets\/vendor\/supabase-2\.119\.2\.js"/g)].length,1,'Wishlist SDK is loaded exactly once');
 assert.equal([...wishes.matchAll(/<script\b[^>]*\bsrc="[^"]*\/shared\/toolya\/supabase-client\.js"/g)].length,1,'Wishlist shared client is loaded exactly once');
 assert.match(wishes,/auth-page-gate\.js\?v=[^"]+" data-scope="all"/);
 assert.match(read('tools/wishes/public-amazon.mjs'),/if\(authState!==['"]verified['"]\)/);
 const de=read('index.html'),en=read('en/index.html');
 assert.match(de,/Ein kostenloses Toolya-Konto ist für die Nutzung aller zwölf Tools erforderlich/);
 assert.match(en,/A free Toolya account is required to use any of the twelve tools/);
 assert.doesNotMatch(de,/Guest previews are enabled|intentionally accessible without an account/);
 assert.doesNotMatch(en,/Guest previews are enabled|intentionally accessible without an account/);
});

test('public cake-pan guides keep reading open and gate both interactive calculators',()=>{
 const de=read('backform-rechner/index.html'),en=read('en/cake-pan-calculator/index.html');
 assert.match(de,/id="rechner" data-toolya-auth-required/);
 assert.match(en,/id="calculator" class="ty-en-calculator" data-toolya-auth-required/);
 assert.match(de,/Für die interaktive Umrechnung brauchst du ein kostenloses Toolya-Konto/);
 assert.match(en,/Sign in or register for a free Toolya account to use this calculator/);
});
