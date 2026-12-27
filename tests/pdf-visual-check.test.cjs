const test=require('node:test');
const assert=require('node:assert/strict');
const {rasterStats,assertRaster}=require('./pdf-visual-check.cjs');
function sample(draw){
 const width=100,height=100,data=Buffer.alloc(width*height*3,255);
 const fill=(x0,y0,x1,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)data.fill(0,(y*width+x)*3,(y*width+x)*3+3)};
 draw(fill);
 return Buffer.concat([Buffer.from('P6\n100 100\n255\n'),data]);
}
test('visible page with safe margins passes and reports real raster bounds',()=>{
 const stats=rasterStats(sample(fill=>fill(20,25,40,45)));
 assert.equal(stats.ink,400);
 assert.deepEqual(stats.margins,{left:20,top:25,right:60,bottom:55});
 assertRaster(stats,'control');
});
test('blank page, dark full page and edge-clipped content fail',()=>{
 assert.throws(()=>assertRaster(rasterStats(sample(()=>{})),'blank'),/visually empty/);
 assert.throws(()=>assertRaster(rasterStats(sample(fill=>fill(0,0,100,100))),'dark'),/excessive dark/);
 assert.throws(()=>assertRaster(rasterStats(sample(fill=>fill(0,20,20,40))),'edge'),/paper edge/);
});
test('truncated raster fails rather than passing empty or corrupt evidence',()=>{
 assert.throws(()=>rasterStats(sample(()=>{}).subarray(0,500)),/dimensions/);
});
