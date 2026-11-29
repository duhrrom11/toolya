// Replay only the explicitly approved magazine homepage edits; fail on ambiguous inputs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patches=require('../docs/magazine/home-discovery-patch.json');
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd(),'isolated snapshot required');
for(const [file,edits] of Object.entries(patches)){
 const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');
 for(const [a,b] of (process.argv[3]==='--reverse'?[...edits].reverse().map(([a,b])=>[b,a]):edits)){assert.equal(s.split(a).length,2,file+' ambiguous patch '+a.slice(0,40));s=s.replace(a,b);}
 fs.writeFileSync(p,s);
}
