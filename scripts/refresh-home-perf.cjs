// Rebuild the released homepage script copies in assets/perf from their current sources.
// build-home-perf.cjs only handles the original, unbundled pages. Same transform, no network.
// Usage: ESBUILD_PATH=<esbuild module> node scripts/refresh-home-perf.cjs
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),esbuild=require(process.env.ESBUILD_PATH||'esbuild');
const file=p=>path.join(root,p),read=p=>fs.readFileSync(file(p),'utf8'),sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const pages=['index.html','en/index.html'],manifest=JSON.parse(read('assets/perf/manifest.json'));
let worker=read('sw.js');
const listed=worker.match(/const PERF_ASSETS = (\{[^\n]+\});/),version=map=>sha(JSON.stringify(map)).slice(0,16);
let map=JSON.parse(listed[1]);const oldVersion=version(map);
assert.equal(worker.split("'toolya-public-perf-"+oldVersion+"'").length,2,'unexpected cache version');
for(const name of ['helferlein-b3-startseite','helferlein-accessibility','helferlein-dialogs','toolya-pwa']){
 const source=read('assets/'+name+'.js'),entry=manifest.staticAssets.find(x=>x.name===name),previous=entry.path;
 const code=esbuild.transformSync(source,{loader:'js',minifyWhitespace:true,minifyIdentifiers:false,minifySyntax:false,legalComments:'inline',target:'esnext'}).code;
 const next='assets/perf/'+name+'.'+sha(code)+'.js';
 entry.originalBytes=Buffer.byteLength(source);
 if(next===previous)continue;
 for(const page of pages){const html=read(page);assert.equal(html.split('/'+previous).length,2,page);fs.writeFileSync(file(page),html.replace('/'+previous,'/'+next));}
 fs.writeFileSync(file(next),code);fs.unlinkSync(file(previous));
 map=Object.fromEntries(Object.entries(map).map(([p,hash])=>p==='/'+previous?['/'+next,sha(code)]:[p,hash]));
 manifest.files=manifest.files.map(p=>p===previous?next:p).sort();
 Object.assign(entry,{bytes:Buffer.byteLength(code),path:next});
 console.log(name,'->',next);
}
// Keep the cache list in manifest order; assets from other manifests stay behind it.
const own=manifest.files.map(p=>'/'+p);
map=Object.fromEntries([...own,...Object.keys(map).filter(p=>!own.includes(p))].map(p=>[p,map[p]]));
worker=worker.replace(listed[1],JSON.stringify(map)).replace('toolya-public-perf-'+oldVersion,'toolya-public-perf-'+version(map));
fs.writeFileSync(file('sw.js'),worker);
fs.writeFileSync(file('assets/perf/manifest.json'),JSON.stringify(manifest,null,2)+'\n');
