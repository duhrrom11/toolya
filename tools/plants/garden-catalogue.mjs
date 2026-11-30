const normalize=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const sources=Object.freeze({
 OpenPlantDB:Object.freeze({url:'https://github.com/cwfrazier1/openplantdb',license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/'}),
 'Wind River Greens':Object.freeze({url:'https://github.com/bripatch/plant-variety-database',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/'})
});
export function createCatalogue(fetcher=globalThis.fetch,base=new URL('./data/search/',import.meta.url)){
 let manifest;const cache=new Map();
 async function load(file){const r=await fetcher(new URL(file,base),{credentials:'same-origin'});if(!r.ok)throw Error('Catalogue unavailable');return r.json();}
 async function index(){if(!manifest){const m=await load('manifest.json');if(m?.version!==1||!Number.isSafeInteger(m.total)||m.total<0||!Array.isArray(m.keys)||!m.keys.every(k=>typeof k==='string'&&/^(?:[a-z]|other)$/.test(k)))throw Error('Invalid catalogue index');manifest=m;}return manifest;}
 return {async search(query, include = () => true){
  const q=normalize(query);if(q.length<2)return {matches:[],total:0};
  const key=/^[a-z]/.test(q)?q[0]:'other';const m=await index();if(!m.keys.includes(key))return {matches:[],total:0};
  let rows=cache.get(key);
  if(!rows){rows=await load(key+'.json');if(!Array.isArray(rows)||!rows.every(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.scientific==='string'&&Object.hasOwn(sources,r.source)&&r.license===sources[r.source].license))throw Error('Invalid catalogue data');cache.set(key,rows);if(cache.size>3)cache.delete(cache.keys().next().value);}
  const seen=new Set(),matches=[];let total=0;
  for(const r of rows){if(seen.has(r.id)||![r.name,r.scientific].some(v=>normalize(v).startsWith(q)))continue;if(!include(r))continue;seen.add(r.id);total++;if(matches.length<30)matches.push(r);}
  return {matches,total};
 }};
}
