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
const responsivePath=path.join(root,'assets/toolya/optimized/home-responsive.json');
const hasResponsive=fs.existsSync(responsivePath);
if(hasResponsive){
 const rows=JSON.parse(fs.readFileSync(responsivePath,'utf8'));
 for(const r of rows){
  assert.match(r.path,/^assets\/toolya\/optimized\/home-(hero|inside)-[1-9][0-9]*\.[a-f0-9]{64}\.webp$/);
  assert.equal(r.path,'assets/toolya/optimized/home-'+r.name+'-'+r.width+'.'+r.sha256+'.webp');
  assert.equal(r.source,r.name==='hero'?'assets/toolya/home/hero-adventure-20261130.webp':'assets/toolya/inside/romi-toolya-toolina.webp');
  const data=fs.readFileSync(path.join(root,r.path)),original=fs.readFileSync(path.join(root,r.source));
  const hash=crypto.createHash('sha256').update(data).digest('hex');
  assert.equal(hash,r.sha256);assert.equal(data.length,r.bytes);
  assert.equal(crypto.createHash('sha256').update(original).digest('hex'),r.sourceSHA256);
  assert.ok(r.alphaExact===true&&r.psnr>=35&&r.width<=r.sourceWidth&&r.bytes<=r.sourceBytes);
  if(r.mode==='original-copy')assert.equal(hash,r.sourceSHA256);
  else assert.ok(r.width<r.sourceWidth&&r.bytes<r.sourceBytes);
  assert.ok(!Object.hasOwn(map,'/'+r.path));
  map['/'+r.path]=hash;
 }
}
source=source.replace(match[0],'const PERF_ASSETS = '+JSON.stringify(map)+';');
if(hasResponsive){
 const version=crypto.createHash('sha256').update(JSON.stringify(map)).digest('hex').slice(0,16);
 const pattern=/const PERF_CACHE = 'toolya-public-perf-[a-f0-9]{16}(?:-outfits-v1)?';/;
 assert.ok(pattern.test(source));source=source.replace(pattern,"const PERF_CACHE = 'toolya-public-perf-"+version+"';");
}else{
 source=source.replace(/const PERF_CACHE = '(toolya-public-perf-[a-f0-9]{16})(?:-outfits-v1)?';/,"const PERF_CACHE = '$1-outfits-v1';");
}
fs.writeFileSync(file,source);
