// Non-mutating deployment contract for the currently shipped indoor-only plant UI.
// The legacy weather handler retains its isolated security and provider tests.
// Do not contact a retired production endpoint; fail if weather is re-enabled.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const local=await readFile(new URL('../../tools/plants/index.html',import.meta.url),'utf8');
const ui=await readFile(new URL('../../tools/plants/garden-ui.mjs',import.meta.url),'utf8');
const check=(html,label)=>{
  const roots=html.match(/<div\b[^>]*\bid=["']garden-v2["'][^>]*>/g)||[];
  assert.equal(roots.length,1,label+': expected exactly one garden mount');
  assert.match(roots[0],/\bdata-indoor-care(?:\s|=|>)/,label+': weather must remain disabled');
};
check(local,'checkout');
assert.match(ui,/root\.hasAttribute\('data-indoor-care'\)\s*\?\s*null\s*:/,'weather group must be guarded by indoor mode');
const response=await fetch('https://toolya.app/tools/plants/',{redirect:'error',signal:AbortSignal.timeout(15000)});
assert.equal(response.status,200);
check(await response.text(),'production');
console.log('INDOOR_ONLY_DEPLOYMENT_OK');
