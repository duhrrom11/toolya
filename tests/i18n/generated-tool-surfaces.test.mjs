import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {generatedToolBindings,generatedToolDynamicEntries,GENERATED_TOOL_SLUGS} from '../../shared/toolya/i18n/generated-tool-sources.mjs';
import {generatedToolBindingElements,applyGeneratedToolLabels,restoreGeneratedToolLabels,generatedToolHtmlLabel,toolSurfaceLocale,startGeneratedToolSurface} from '../../shared/toolya/i18n/generated-tool-surfaces.mjs';
const config=JSON.parse(readFileSync(new URL('../../docs/i18n/quality-config.json',import.meta.url),'utf8'));
const lookup=(_l,_n,k)=>'Fixture '+k;
test('all twelve canonical tools have exact checked-in markers; overlay is reversible and does not change inputs or links',()=>{
 assert.deepEqual([...GENERATED_TOOL_SLUGS].sort(),config.toolRoutes.map(t=>t.slug).sort());
 let total=0;
 for(const t of config.toolRoutes){
  const doc=parseHTML(readFileSync(new URL('../../'+t.html,import.meta.url),'utf8')).document;
  const bindings=generatedToolBindings(t.slug);
  const marked=bindings.flatMap(binding=>generatedToolBindingElements(doc,binding));
  assert.equal(marked.length,bindings.length,t.slug);
  const original=marked.map(e=>[e.textContent,e.getAttribute('lang')]);
  const privateValues=[...doc.querySelectorAll('input,textarea,select,a[href]')].map(e=>e.outerHTML);
  assert.equal(applyGeneratedToolLabels(doc,t.slug,'fr',lookup),bindings.length,t.slug);
  assert(marked.every(e=>e.getAttribute('lang')==='fr'&&e.textContent.trim().startsWith('Fixture ')),t.slug);
  restoreGeneratedToolLabels(doc);
  assert.deepEqual(marked.map(e=>[e.textContent,e.getAttribute('lang')]),original,t.slug);
  assert.deepEqual([...doc.querySelectorAll('input,textarea,select,a[href]')].map(e=>e.outerHTML),privateValues,t.slug);
  total+=bindings.length;
 }
 assert.equal(total,139);
 for(const label of ["Erntegewicht (g)","Foto auswählen","Tagebuchnotiz"])assert.equal(generatedToolBindings('plants').filter(r=>r.source===label).length,1,label);
 const baking=generatedToolBindings('baking');
 assert(!baking.some(r=>['Faktor','So voll wird die Form:'].includes(r.source)), 'excluded calculated-result labels must not enter the overlay');
});
test('dynamic label bridge only accepts reviewed literal source keys and escapes HTML context',()=>{
 let count=0;
 for(const t of config.toolRoutes){
  const html=readFileSync(new URL('../../'+t.html,import.meta.url),'utf8');
  for(const row of generatedToolDynamicEntries(t.slug)){
   assert(html.includes("toolyaGeneratedToolHtmlLabel?.('"+t.slug+"','"+row.source+"')"));
   assert(html.includes('toolya:generated-labels-ready'));
   assert.equal(generatedToolHtmlLabel(t.slug,'fr',row.source,()=> 'Texte & "exemple"'),'Texte &amp; &quot;exemple&quot;');
   assert.equal(generatedToolHtmlLabel(t.slug,'fr',row.source,()=>'<script>'),null);
   count++;
  }
  assert.equal(generatedToolHtmlLabel(t.slug,'fr','Untrusted user text',lookup),null);
 }
 assert.equal(count,3);
});
test('empty releases never fetch or set a dynamic translator on any tool',()=>{
 for(const t of config.toolRoutes){
  const doc=parseHTML('<html><body></body></html>').document;
  const scope={location:{pathname:'/'+t.html,search:'?lang=fr'}};
  assert.equal(toolSurfaceLocale(scope,t.slug),null);
  const stop=startGeneratedToolSurface({doc,scope,tool:t.slug,options:{fetcher:()=>{throw Error('unexpected network')}}});
  assert.equal(scope.toolyaGeneratedToolHtmlLabel,undefined);
  stop();
 }
});
test('missing, duplicate or private binding blocks entire overlay',()=>{
 const t=config.toolRoutes.find(t=>t.slug==='baking');
 const doc=parseHTML(readFileSync(new URL('../../'+t.html,import.meta.url),'utf8')).document;
 const marked=doc.querySelector('[data-i18n-generated-tool]');
 marked.setAttribute('data-user-content','');
 const before=doc.toString();
 assert.equal(applyGeneratedToolLabels(doc,'baking','fr',lookup),0);
 assert.equal(doc.toString(),before);
});
