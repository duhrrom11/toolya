// Exact responsive image promotion/replay on an isolated public snapshot.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd()&&fs.existsSync(path.join(root,'.toolya-perf-candidate')),'isolated candidate required');
const manifestPath='assets/toolya/optimized/home-responsive.json';
const sources={hero:'assets/toolya/home/hero-adventure-20261130.webp',inside:'assets/toolya/inside/romi-toolya-toolina.webp'};
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const read=p=>fs.readFileSync(path.join(root,p));
const reverse=process.argv[3]==='--reverse';
function validate(r){
 assert.equal(r.source,sources[r.name]);
 assert.match(r.sha256,/^[a-f0-9]{64}$/);
 assert.equal(r.path,'assets/toolya/optimized/home-'+r.name+'-'+r.width+'.'+r.sha256+'.webp');
 assert.ok(Number.isInteger(r.width)&&Number.isInteger(r.height)&&r.width>0&&r.height>0&&r.width<=r.sourceWidth);
 assert.equal(r.height,Math.round(r.sourceHeight*r.width/r.sourceWidth));
 const source=read(r.source),data=read(r.path);
 assert.equal(source.length,r.sourceBytes);assert.equal(hash(source),r.sourceSHA256);
 assert.equal(data.length,r.bytes);assert.equal(hash(data),r.sha256);
 assert.ok(r.alphaExact===true&&r.psnr>=35&&r.bytes<=r.sourceBytes);
 if(r.mode==='original-copy'){assert.equal(r.width,r.sourceWidth);assert.equal(r.sha256,r.sourceSHA256);}
 else{assert.ok(r.width<r.sourceWidth&&r.bytes<r.sourceBytes);}
}
let rows;
if(reverse){rows=JSON.parse(read(manifestPath));rows.forEach(validate);}
else{
 const line=fs.readFileSync(process.argv[3],'utf8').split('\n').find(s=>s.startsWith('RESPONSIVE_MANIFEST '));
 assert.ok(line,'missing generator manifest');
 const generated=JSON.parse(line.slice('RESPONSIVE_MANIFEST '.length));
 generated.forEach(validate);
 rows=[];
 for(const name of ['hero','inside']){
  const subset=generated.filter(r=>r.name===name).sort((a,b)=>a.width-b.width);
  assert.ok(subset.length,name+' missing');
  const useful=subset.filter(r=>!subset.some(t=>t.width>r.width&&t.bytes<=r.bytes));
  rows.push(...useful);
  for(const r of subset)if(!useful.includes(r))fs.unlinkSync(path.join(root,r.path));
  const r=subset[0];
  const copy={name,source:r.source,sourceSHA256:r.sourceSHA256,sourceBytes:r.sourceBytes,sourceWidth:r.sourceWidth,sourceHeight:r.sourceHeight,path:'assets/toolya/optimized/home-'+name+'-'+r.sourceWidth+'.'+r.sourceSHA256+'.webp',width:r.sourceWidth,height:r.sourceHeight,bytes:r.sourceBytes,sha256:r.sourceSHA256,psnr:99,alphaExact:true,mode:'original-copy',quality:null};
  fs.copyFileSync(path.join(root,r.source),path.join(root,copy.path));
  validate(copy);rows.push(copy);
 }
 fs.writeFileSync(path.join(root,manifestPath),JSON.stringify(rows,null,2)+'\n');
}
const heroSizes="(max-width: 400px) calc(100vw - 24px), (max-width: 680px) 94vw, (max-width: 1333px) calc(50.76vw - 6.48px), (max-width: 1520px) calc(54vw - 49.68px), 772px",insideSizes="(max-width: 400px) calc(100vw - 58px), (max-width: 680px) calc(94vw - 34px), (max-width: 1000px) calc(94vw - 42px), (max-width: 1333px) calc(28.923vw - 46.923px), (max-width: 1520px) calc(30.769vw - 71.538px), 397px";
const oldHero='/'+sources.hero,oldInside='/'+sources.inside,oldSizes='(max-width: 680px) 95vw, 55vw';
const srcset=name=>rows.filter(r=>r.name===name).map(r=>'/'+r.path+' '+r.width+'w').join(', ');
const fullHero=rows.filter(r=>r.name==='hero').at(-1),fullInside=rows.filter(r=>r.name==='inside').at(-1);
const fallbackInside=rows.find(r=>r.name==='inside'&&r.width===960)||fullInside;
const edits=[
 ['imagesrcset="'+oldHero+' 957w" imagesizes="'+oldSizes+'"','imagesrcset="'+srcset('hero')+'" imagesizes="'+heroSizes+'"'],
 ['class="ty-hero-art" src="'+oldHero+'" srcset="'+oldHero+' 957w" sizes="'+oldSizes+'" width="957" height="439"','class="ty-hero-art" src="/'+fullHero.path+'" srcset="'+srcset('hero')+'" sizes="'+heroSizes+'" width="'+fullHero.width+'" height="'+fullHero.height+'"'],
 ['class="ty-inside-feature-photo" src="'+oldInside+'" width="640" height="360"','class="ty-inside-feature-photo" src="/'+fallbackInside.path+'" srcset="'+srcset('inside')+'" sizes="'+insideSizes+'" width="'+fullInside.width+'" height="'+fullInside.height+'"']
];
for(const file of ['index.html','en/index.html']){
 const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');
 for(const [a,b] of edits){const [from,to]=reverse?[b,a]:[a,b];assert.equal(s.split(from).length,2,file+' ambiguous responsive edit');s=s.replace(from,to);}
 fs.writeFileSync(p,s);
}
console.log('RESPONSIVE_REPLAY',JSON.stringify({reverse,files:rows.map(r=>r.path)}));
