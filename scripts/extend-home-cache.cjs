// Extend the released public cache after historical snapshot replay.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd()&&fs.existsSync(path.join(root,'.toolya-perf-candidate')),'isolated candidate required');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/toolya/optimized/outfits-q85.json'),'utf8'));
assert.match(manifest.output,/^assets\/toolya\/optimized\/outfits-q85\.[a-f0-9]{64}\.webp$/);
const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,manifest.output))).digest('hex');
assert.equal(digest,manifest.sha256);
assert.ok(manifest.output.endsWith('.'+digest+'.webp'));
const file=path.join(root,'sw.js');
let source=fs.readFileSync(file,'utf8');
const match=source.match(/const PERF_ASSETS = (\{[^\n]+\});/);
assert.ok(match);
const map=JSON.parse(match[1]);
map['/'+manifest.output]=digest;
source=source.replace(match[0],'const PERF_ASSETS = '+JSON.stringify(map)+';');
source=source.replace(/const PERF_CACHE = '(toolya-public-perf-[a-f0-9]{16})(?:-outfits-v1)?';/,"const PERF_CACHE = '$1-outfits-v1';");
fs.writeFileSync(file,source);
