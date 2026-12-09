import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';

const basic=readFileSync(new URL('../../tools/baking/backstudio.js',import.meta.url),'utf8');
const pro=readFileSync(new URL('../../tools/baking/backstudio-pro.js',import.meta.url),'utf8');
function extract(source,start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);return source.slice(a,b);
}
function near(actual,expected){assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected)}
test('Backstudio dimensions in centimetres produce millilitres in every comparison shape and 3D calculation',()=>{
 const values={'orig-shape':'rect','orig-l':20,'orig-w':10,'bs-original-height':5,'target-shape':'rect','target-l':20,'target-w':10,'bs-height':4,'bs-form-height':5,'bs-maxfill':.7,'bs-volume':.8,'combinator-mode':'single','combo-d1':20,'combo-d2':10};
 const window={__toolyaUILocale:'de'};
 const proEn=()=>window.__toolyaUILocale==='en';
 const n=(id,d)=>values[id]??d;
 let statusText='',renders=0;
 const geometry=[];
 class Geometry{constructor(...args){this.args=args;geometry.push(args)}dispose(){}}
 class Mesh{constructor(geometry,material){this.geometry=geometry;this.material=material;this.position={set(){}}}}
 const T={MeshPhysicalMaterial:class{},MeshStandardMaterial:class{},LineBasicMaterial:class{},CylinderGeometry:Geometry,BoxGeometry:Geometry,EdgesGeometry:Geometry,Mesh,LineSegments:Mesh};
 const group={children:[],add(x){this.children.push(x)},remove(x){this.children.splice(this.children.indexOf(x),1)}};
 const ctx={window,proEn,proUi:(de,en)=>proEn()?en:de,n,$:id=>({value:values[id]}),
  state:{three:T,object:group},status:(_id,message)=>{statusText=message},render3D:()=>renders++,
  fmt:(v,d=1)=>Number(v).toLocaleString(proEn()?'en-GB':'de-DE',{maximumFractionDigits:d})};
 const {sourceVolume,desiredVolume,sourceFactor,panSpecs,redraw3D}=runInNewContext(
  extract(pro,'const circle=','const amazon=')+
  extract(pro,'function disposeGroup(','function render3D(){')+
  extract(pro,'const comparisonMeasure=','function initFinder(){')+
  '\n({sourceVolume,desiredVolume,sourceFactor,panSpecs,redraw3D})',ctx);
 const pans=[{shape:'rect',a:20,b:10},{shape:'round',a:20},{shape:'volume',a:1000},{shape:'muffin',a:10}];
 const before=JSON.stringify(pans);
 near(sourceVolume(),1000);near(desiredVolume(),800);near(sourceFactor(),.8);
 for(const locale of ['de','en','de']){
  window.__toolyaUILocale=locale;
  for(const [i,capacity] of [[0,700],[1,350*Math.PI],[2,700],[3,700]])near(panSpecs(pans[i]).capacity,capacity);
  redraw3D();
  assert.match(statusText,locale==='en'?/80% filled/:/80 % Füllung/);
  assert.equal(JSON.stringify(pans),before);
 }
 assert.equal(renders,3);
 values['combinator-mode']='double';
 near(desiredVolume(),500*Math.PI);
 values['bs-volume']=.5;
 near(sourceFactor(),Math.PI/2);
 redraw3D();assert.match(statusText,/25,5 % Füllung/);
});
test('Backstudio fill indicator, leftover batter and special pan ratio use the same physical volume',()=>{
 const values={'bs-height':4,'bs-form-height':5,'bs-volume':.8,'bs-maxfill':.7,'bs-original-height':5,'bs-special':1500,'bs-layers':3,'bs-filling':200,'base-time':45};
 const ids=['bs-fillbar','bs-filltext','bs-ratio','bs-scaled','bs-leftover','bs-material','bs-dough','bs-oven','bs-layers-result','bs-special-result','bs-pantry','bs-pantry-result','bs-height-warning'];
 const {document}=parseHTML('<html><body>'+ids.map(id=>'<div id="'+id+'"></div>').join('')+'</body></html>');
 const el=id=>document.getElementById(id);
 el('bs-material').value='light';el('bs-dough').value='sponge';
 const window={__toolyaUILocale:'de'},langEn=()=>window.__toolyaUILocale==='en';
 const ctx={el,window,number:(id,d)=>values[id]??d,orig:()=>200,target:()=>200,factor:()=>.8,parsed:()=>[],renderMissing:()=>{},
  fmt:v=>Number(v).toLocaleString(langEn()?'en-GB':'de-DE',{maximumFractionDigits:1}),ui:(de,en)=>langEn()?en:de};
 const {update}=runInNewContext(extract(basic,'function update(){','function displayLogDate(')+'\n({update})',ctx);
 const before=JSON.stringify(values);
 for(const locale of ['de','en','de']){
  window.__toolyaUILocale=locale;update();
  assert.equal(el('bs-fillbar').style.height,'80%');
  assert.match(el('bs-filltext').textContent,/80 %/);
  assert.match(el('bs-filltext').textContent,locale==='en'?/possible overfilling/:/mögliche Überfüllung/);
  assert.match(el('bs-leftover').textContent,/100 ml/);
  assert.match(el('bs-special-result').textContent,locale==='en'?/×1\.5$/:/×1,5$/);
  assert.equal(JSON.stringify(values),before);
 }
 values['bs-volume']=.6;update();
 assert.equal(el('bs-fillbar').style.height,'60%');assert.match(el('bs-leftover').textContent,/innerhalb/);
 values['bs-volume']=1.2;update();
 assert.equal(el('bs-fillbar').style.height,'100%');assert.match(el('bs-filltext').textContent,/120 %/);
 assert.match(el('bs-leftover').textContent,/500 ml/);
});
test('saved special pans and muffin cups are ranked with the same volume basis as straight pans',()=>{
 const {document}=parseHTML('<html><body><div id="bs-garage-items"></div></body></html>');
 const data={pans:[{shape:'rect',a:20,b:10},{shape:'volume',a:1000},{shape:'muffin',a:10}]};
 const before=JSON.stringify(data),window={__toolyaUILocale:'de'};
 const langEn=()=>window.__toolyaUILocale==='en';
 const ctx={document,data,window,langEn,el:id=>document.getElementById(id),
  number:(id,d)=>id==='bs-height'||id==='bs-original-height'?5:d,
  orig:()=>200,area:(s,a,b)=>s==='rect'?a*b:Math.PI*a*a/4,
  fmt:v=>Number(v).toLocaleString(langEn()?'en-GB':'de-DE'),ui:(de,en)=>langEn()?en:de,
  make:(tag,parent,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;parent.append(x);return x}
 };
 const {renderGarage,refreshGarageLocale}=runInNewContext(extract(basic,'const garageLocaleRows=','const pantryLocaleLabels=')+'\n({renderGarage,refreshGarageLocale})',ctx);
 renderGarage();
 const labels=()=>[...document.querySelectorAll('#bs-garage-items span')].map(x=>x.textContent);
 assert.equal(labels().length,3);assert.ok(labels().every(x=>x.endsWith('Abweichung 0 %')));
 window.__toolyaUILocale='en';refreshGarageLocale();
 assert.ok(labels().every(x=>x.endsWith('Difference 0 %')));
 assert.equal(JSON.stringify(data),before);
});
