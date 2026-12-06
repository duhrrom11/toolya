import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {mayLoadClarity,startClarity,stopClarity,PUBLIC_CLARITY_PATHS} from '../../shared/toolya/clarity-public.mjs';

const origin='https://toolya.app';
test('allowlisted public routes and exact index aliases only',()=>{
  for(const path of PUBLIC_CLARITY_PATHS) {
    assert.equal(mayLoadClarity(origin+path),true,path);
    if(path.endsWith('/')) assert.equal(mayLoadClarity(origin+path+'index.html'),true,path);
  }
  for(const path of ['/','/en/','/dashboard/','/admin-stats-dashboard/','/tools/baking/','/tools/budget/','/tools/estate/','/tools/pet-health/','/tools/wishes/public.html','/labs/erste-nacht/','/unknown/','/backform-rechner/','/en/cake-pan-calculator/','/haushaltsbuch/','/en/household-budget/','/autokosten/','/en/vehicle-costs/','/digitaler-nachlass/','/en/digital-estate/','/tiergesundheit/','/en/pet-health/','/umzugskisten/?token=fake','/umzugskisten/#secret']) {
    assert.equal(mayLoadClarity(origin+path),false,path);
  }
  assert.equal(mayLoadClarity('https://example.test/umzugskisten/'),false);
  assert.equal(mayLoadClarity(origin+'/umzugskisten/',origin+'/tools/budget/'),false);
  assert.equal(mayLoadClarity(origin+'/umzugskisten/',origin+'/?code=synthetic'),false);
  assert.equal(mayLoadClarity(origin+'/umzugskisten/','https://example.test/private'),false);
});
function fixture(path='/umzugskisten/') {
  const elements=new Map(),attributes=[],cookies=[];
  const doc={referrer:'',documentElement:{setAttribute:(...x)=>attributes.push(x)},body:{setAttribute:(...x)=>attributes.push(x)},head:{appendChild:tag=>elements.set(tag.id,tag)},getElementById:id=>elements.get(id),querySelector:()=>null,createElement:()=>({}),set cookie(v){cookies.push(v)}};
  const win={location:{href:origin+path}};
  return {doc,win,elements,attributes,cookies};
}
test('consent gate, masking, analytics-only consent and duplicate suppression',()=>{
  const f=fixture();
  assert.equal(startClarity(f.win,f.doc,null),false);
  assert.equal(startClarity(f.win,f.doc,'no'),false);
  assert.equal(f.elements.size,0);
  assert.equal(startClarity(f.win,f.doc,'yes'),true);
  assert.equal(f.elements.get('toolya-clarity-tag').src,'https://www.clarity.ms/tag/zg3qhq036h');
  assert.equal(f.attributes.length,2);
  assert.deepEqual(Array.from(f.win.clarity.q[0]),['consentv2',{ad_Storage:'denied',analytics_Storage:'granted'}]);
  assert.equal(startClarity(f.win,f.doc,'yes'),false);
  assert.equal(stopClarity(f.win,f.doc),true);
  assert.equal(f.win.clarity.q.length,1,'Pending grant must be removed before the late script executes');
  assert.deepEqual(Array.from(f.win.clarity.q[0]),['consentv2',{ad_Storage:'denied',analytics_Storage:'denied'}]);
  assert.ok(f.cookies.some(s=>s.startsWith('_clck=')));
  assert.ok(f.cookies.some(s=>s.startsWith('_clsk=')));
});
test('private routes and explicit unmask elements never request Clarity',()=>{
  const f=fixture('/tools/budget/');
  assert.equal(startClarity(f.win,f.doc,'yes'),false);
  const g=fixture();g.doc.querySelector=()=>({});
  assert.equal(startClarity(g.win,g.doc,'yes'),false);
});
const source=readFileSync(new URL('../../assets/toolya-consent.js',import.meta.url),'utf8');
test('shared consent does not inherit v2 approval, preserves refusal',()=>{
  for (const [prior,expected] of [['yes',undefined],['no','no']]) {
    const store=new Map([['toolya.analytics.consent.v2',prior]]);
    const window={};
    const context={window,location:{href:origin+'/umzugskisten/',pathname:'/umzugskisten/'},URL,URLSearchParams,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem:()=>null},document:{readyState:'loading',addEventListener(){}}};
    vm.runInNewContext(source,context);
    const saved=store.get('toolya.analytics.consent.v5');
    if(expected==='no'){const v=JSON.parse(saved);assert.equal(v.statistics.decision,'denied');assert.equal(v.clarity.decision,'denied');assert.equal(v.schemaVersion,5);}else assert.equal(saved,undefined);
    assert.equal(window.gtag,undefined);
    assert.equal(window.clarity,undefined);
  }
});
test('single existing consent UI includes all three providers',()=>{
  assert.match(source,/Nutzungsstatistik \(Google Analytics, Metricool\)/);
  assert.match(source,/Bedienbarkeit \(Microsoft Clarity\)/);
  assert.match(source,/Usage statistics \(Google Analytics, Metricool\)/);
  assert.match(source,/Usability \(Microsoft Clarity\)/);
  assert.match(source,/toolya-consent-statistics/);
  assert.match(source,/toolya-consent-clarity/);
  assert.match(source,/toolya-consent-panel/);
  assert.doesNotMatch(source,/toolya-clarity-panel|toolya\.clarity\.consent/);
});

test('every allowlisted public page exists and uses a shared consent entrypoint',()=>{
  const sitemap=readFileSync(new URL('../../sitemap.xml',import.meta.url),'utf8');
  for(const path of PUBLIC_CLARITY_PATHS){
    assert.ok(sitemap.includes('<loc>'+origin+path+'</loc>'),path+' must be in public sitemap');
    const file=path.slice(1)+(path.endsWith('/')?'index.html':'');
    const html=readFileSync(new URL('../../'+file,import.meta.url),'utf8');
    assert.match(html,/<script\b[^>]*src=["'][^"']*(?:platform\.mjs|i18n\/(?:marketing|switcher)\.mjs|toolya-consent\.js)[^"']*["']/i,path+' must load a shared entrypoint');
    assert.doesNotMatch(html,/<script\b[^>]*src=["'][^"']*(?:supabase-client|helferlein-cloud-store|cloud-controller|toolya-auth)[^"']*["']/i,path+' must not load a private account runtime');
    assert.doesNotMatch(html,/data-clarity-unmask\s*=/i,path+' must not override masking');
    assert.doesNotMatch(html,/<(?:input|textarea|select|form)\b|\bcontenteditable\s*=|\brole\s*=\s*["']textbox["']/i,path+' must not contain a static editor; review dynamic platform controls separately');
  }
});
