const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');

const DPI=96;
const safe=value=>String(value).replace(/[^a-zA-Z0-9._-]/g,'-');
let serial=0;

// P6 raster from Poppler: count meaningful ink, not merely extractable PDF text.
// A white or almost empty page, full dark background, or dark ink at the
// physical paper edge should fail independently of the text-content gate.
function rasterStats(ppm){
 const header=/^P6\s+(\d+)\s+(\d+)\s+255\r?\n/.exec(ppm.subarray(0,100).toString('latin1'));
 assert(header,'Invalid P6 raster header');
 const width=+header[1],height=+header[2],offset=header[0].length;
 assert(width>0&&height>0&&ppm.length===offset+width*height*3,'Invalid P6 raster dimensions');
 let minX=width,maxX=-1,minY=height,maxY=-1,ink=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=offset+(y*width+x)*3;
  const r=ppm[i],g=ppm[i+1],b=ppm[i+2];
  if(Math.min(r,g,b)<170&&(r*299+g*587+b*114)/1000<205){
   ink++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
  }
 }
 return {width,height,ink,coverage:ink/(width*height),margins:{left:minX,top:minY,right:width-1-maxX,bottom:height-1-maxY}};
}
function assertRaster(stats,label){
 assert(stats.ink>=150,label+' visually empty or unreadable page');
 assert(stats.coverage<0.85,label+' excessive dark page coverage');
 assert(Math.min(...Object.values(stats.margins))>=6,label+' dark content too close to paper edge '+JSON.stringify(stats.margins));
}
function recordPdfVisual(pdf,label,format){
 const root=path.resolve('tmp','toolya-pdf-visual');
 const dir=path.join(root,String(++serial).padStart(3,'0')+'-'+safe(label)+'-'+safe(format));
 fs.mkdirSync(dir,{recursive:true});
 // Only called by synthetic, offline fixtures after content/privacy assertions.
 const source=path.join(dir,'source.pdf');
 fs.writeFileSync(source,pdf);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'toolya-raster-'));
 try{
  const raster=path.join(tmp,'page');
  execFileSync('pdftoppm',['-r',String(DPI),source,raster],{stdio:'pipe'});
  execFileSync('pdftoppm',['-r',String(DPI),'-png',source,path.join(dir,'page')],{stdio:'pipe'});
  const files=fs.readdirSync(tmp).filter(n=>/^page-\d+\.ppm$/.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  assert(files.length>0,label+' no rendered pages');
  const pages=files.map((file,i)=>({page:i+1,image:file.replace(/\.ppm$/,'.png'),...rasterStats(fs.readFileSync(path.join(tmp,file)))}));
  for(const p of pages){
   assert(fs.existsSync(path.join(dir,p.image)),label+' missing PNG evidence');
   const expected=format==='Letter'?[816,1056]:[794,1123];
   assert(Math.abs(p.width-expected[0])<=3&&Math.abs(p.height-expected[1])<=3,label+' unexpected paper dimensions '+p.width+'x'+p.height);
  }
  fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({label,format,dpi:DPI,pages},null,2));
  for(const p of pages)assertRaster(p,label+' page '+p.page);
  console.log('PREMIUM_PDF_VISUAL_PASS '+label+' '+format+' '+pages.length+' pages');
  return pages;
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
module.exports={recordPdfVisual,rasterStats,assertRaster};
