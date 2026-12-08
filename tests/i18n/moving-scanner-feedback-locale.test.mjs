import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {applyToolInterfaceLocale} from '../../shared/toolya/i18n/interface.mjs';

test('moving scanner feedback changes only the owned status prefix',()=>{
 const source=readFileSync(new URL('../../tools/moving/index.html',import.meta.url),'utf8');
 const markup=source.match(/<div id="scanResult"[^>]*>.*?<\/div>/s)?.[0];
 assert.ok(markup);
 const {document}=parseHTML('<html lang="de"><head><title>Umzugskisten und Inventarliste | Toolya</title></head><body>'+markup+'<input id="searchBox"></body></html>');
 const result=document.getElementById('scanResult'),value=document.getElementById('scanResultValue'),input=document.getElementById('searchBox');
 const privateValue='https://toolya.app/tools/moving/?box=7&name=<Löschen>';
 result.classList.remove('hidden');value.textContent=privateValue;input.value='7';
 for(const lang of ['de','en','de']){
  applyToolInterfaceLocale(document,'moving',lang);
  assert.equal(result.textContent,(lang==='en'?'Detected: ':'Erkannt: ')+privateValue);
  assert.equal(value.textContent,privateValue);
  assert.equal(value.getAttribute('translate'),'no');
  assert.equal(result.getAttribute('role'),'status');
  assert.equal(input.value,'7');
  assert.equal(result.classList.contains('hidden'),false);
 }
 assert.ok(source.includes("document.getElementById('scanResultValue').textContent = decodedText;"));
 assert.ok(source.includes("document.getElementById('searchBox').value = decodedText;"));
 assert.ok(source.includes("new URL(decodedText, window.location.href).searchParams.get('box')"));
 assert.match(source,/function closeScannerModal\(\)[\s\S]*?getElementById\('scanResultValue'\)\.textContent = '';/);
});
