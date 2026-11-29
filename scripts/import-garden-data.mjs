// Import public datasets explicitly at build time, never from a user's browser.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const [plantFile,varietyFile]=process.argv.slice(2);
if(!plantFile||!varietyFile)throw Error('Usage: node scripts/import-garden-data.mjs plants.json varieties.csv');
function csv(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(!quoted&&c===','){row.push(cell);cell='';}else if(!quoted&&c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw Error('Unclosed CSV quote');if(cell||row.length){row.push(cell);rows.push(row);}const head=rows.shift();if(!head||!head.includes('scientific_name'))throw Error('CSV schema mismatch');return rows.filter(r=>r.some(Boolean)).map(r=>{if(r.length!==head.length)throw Error('CSV column mismatch');return Object.fromEntries(head.map((k,i)=>[k,r[i]]));});
}
const plants=JSON.parse(await readFile(plantFile,'utf8'));const varieties=csv(await readFile(varietyFile,'utf8'));
if(!Array.isArray(plants)||plants.length<200||varieties.length<1000)throw Error('Incomplete source data');
const rawRecords=[...plants.map(p=>({id:'open:'+p.slug,name:p.common_name,scientific:p.scientific_name,light:p.sun,water:p.water,spacingCm:p.spacing_in?.min==null?null:Math.round(p.spacing_in.min*2.54),germination:p.days_to_germination,maturity:p.days_to_maturity,planting:p.planting,source:'OpenPlantDB',license:'CC0'})),...varieties.map(p=>({id:'variety:'+p.slug,name:p.name,scientific:p.scientific_name,light:p.sun_requirement,water:p.water_requirement,spacing:p.plant_spacing,maturity:p.days_to_harvest,source:'Wind River Greens',license:'CC BY 4.0'}))];
// Preserve distinct varieties sharing a slug; collapse only identical mapped records.
// All members of a collision group receive a stable content-derived ID.
const groups=new Map();
for(const r of rawRecords){if(!groups.has(r.id))groups.set(r.id,[]);groups.get(r.id).push(r);}
const records=[];let identicalDuplicates=0,distinctCollisions=0;
for(const group of groups.values()){
 const unique=new Map(group.map(r=>[JSON.stringify(r),r]));
 identicalDuplicates+=group.length-unique.size;
 if(group.length===1||!group[0].id.startsWith('variety:')||/:(?:undefined|null)?$/.test(group[0].id)){records.push(...group);continue;}
 if(unique.size===1){records.push(group[0]);continue;}
 distinctCollisions+=unique.size;
 for(const [key,r] of unique)records.push({...r,id:r.id+':'+createHash('sha256').update(key).digest('hex')});
}
console.log('Catalogue collision resolution:',JSON.stringify({input:rawRecords.length,output:records.length,identicalDuplicates,distinctCollisions}));
const seen=new Set(),issues={missingId:0,missingName:0,missingScientific:0,duplicateId:0},bySource={};
for(const r of records){
 const counts=bySource[r.source]??={total:0,invalid:0,duplicate:0};
 counts.total++;
 const invalidId=typeof r.id!=='string'||/:(?:undefined|null)?$/.test(r.id);
 const invalidName=typeof r.name!=='string'||!r.name.trim();
 const invalidScientific=typeof r.scientific!=='string'||!r.scientific.trim();
 const duplicate=seen.has(r.id);
 if(invalidId)issues.missingId++;
 if(invalidName)issues.missingName++;
 if(invalidScientific)issues.missingScientific++;
 if(duplicate){issues.duplicateId++;counts.duplicate++;}
 if(invalidId||invalidName||invalidScientific||duplicate)counts.invalid++;
 seen.add(r.id);
}
console.log('Catalogue validation:',JSON.stringify({issues,bySource}));
if(Object.values(issues).some(Boolean))throw Error('Invalid or duplicate catalogue records; see validation counts above');
await mkdir('tools/plants/data',{recursive:true});await writeFile('tools/plants/data/catalogue.json',JSON.stringify(records));console.log('Imported '+records.length+' records');

// Compact search-only shards, indexed by first normalized character of either name.
const normalize=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const buckets=new Map();
for(const r of records){const entry={id:r.id,name:r.name,scientific:r.scientific,source:r.source,license:r.license};for(const key of new Set([normalize(r.name)[0],normalize(r.scientific)[0]].map(c=>/^[a-z]$/.test(c)?c:'other'))){if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(entry);}}
await mkdir('tools/plants/data/search',{recursive:true});
for(const [key,entries] of buckets){await writeFile('tools/plants/data/search/'+key+'.json',JSON.stringify(entries));}
await writeFile('tools/plants/data/search/manifest.json',JSON.stringify({version:1,total:records.length,keys:[...buckets.keys()].sort(),modified:'Selected fields; identical mapped entries merged; colliding IDs changed'}));
console.log('Search shards generated:',buckets.size);
