import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {TOOLS,build} from '../../scripts/tool-preloads.mjs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url));
test('Vorladelisten der Tools sind aktuell (sonst: node scripts/tool-preloads.mjs)',()=>{
 for(const tool of TOOLS){const {html,next}=build(tool);assert.equal(html===next,true,tool);
  assert.doesNotMatch(html,/modulepreload" href="[^"]*(?:wishes|estate|dashboard|admin|marketing)-copy/,tool+' lädt keine fremden Übersetzungen');}
});
test('Einzelfiguren stammen aus dem unveränderten Sammelbild',()=>{
 const m=JSON.parse(read('assets/toolya/outfits/manifest.json')),sha=b=>createHash('sha256').update(b).digest('hex');
 assert.equal(sha(read(m.source)),m.sourceSHA256);assert.equal(m.cells.length,32);
 m.cells.forEach((c,i)=>{const b=read('assets/toolya/outfits/'+String(i).padStart(2,'0')+'.webp');assert.equal(c.index,i);assert.equal(sha(b),c.sha256);assert.ok(b.length<30000)});
});
test('Diagramme werden erst nach bestätigter Anmeldung geladen',()=>{
 for(const tool of ['budget','housemates']){const html=read('tools/'+tool+'/index.html').toString();
  assert.doesNotMatch(html,/<script src="[^"]*chart-/);assert.match(html,/toolya-auth-verified',\(\)=>\{window\.toolyaLoadCharts/);}
});
