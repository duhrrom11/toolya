// Replay only the explicitly approved magazine homepage edits; fail on ambiguous inputs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patches=require('../docs/magazine/home-discovery-patch.json');
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd(),'isolated snapshot required');
for(const [file,edits] of Object.entries(patches)){
 const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');
 const reverse=process.argv[3]==='--reverse';
 // The current PR base can already contain all four editorial patches. Verify the
 // exact replacements, never replay a partial or duplicate patch set.
 const applied=edits.map(([,b])=>s.split(b).length-1);
 if(!reverse&&applied.every(n=>n===1))continue;
 if(!reverse)assert.ok(applied.every(n=>n===0),file+' partial or duplicate magazine patch');
 for(const [a,b] of (reverse?[...edits].reverse().map(([a,b])=>[b,a]):edits)){assert.equal(s.split(a).length,2,file+' ambiguous patch '+a.slice(0,40));s=s.replace(a,b);}
 fs.writeFileSync(p,s);
}
