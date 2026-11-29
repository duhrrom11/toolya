// Import public datasets explicitly at build time, never from a user's browser.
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
const records=[...plants.map(p=>({id:'open:'+p.slug,name:p.common_name,scientific:p.scientific_name,light:p.sun,water:p.water,spacingCm:p.spacing_in?.min==null?null:Math.round(p.spacing_in.min*2.54),germination:p.days_to_germination,maturity:p.days_to_maturity,planting:p.planting,source:'OpenPlantDB',license:'CC0'})),...varieties.map(p=>({id:'variety:'+p.slug,name:p.name,scientific:p.scientific_name,light:p.sun_requirement,water:p.water_requirement,spacing:p.plant_spacing,maturity:p.days_to_harvest,source:'Wind River Greens',license:'CC BY 4.0'}))];
if(records.some(r=>!r.id||r.id.endsWith(':undefined')||typeof r.name!=='string'||!r.name.trim()||typeof r.scientific!=='string')||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Invalid or duplicate catalogue records');
await mkdir('tools/plants/data',{recursive:true});await writeFile('tools/plants/data/catalogue.json',JSON.stringify(records));console.log('Imported '+records.length+' records');
