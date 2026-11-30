import {indoorProfiles} from './indoor-profiles.mjs?v=1';

// Pure, network-free gardening calculations. Approximate temperate-climate guidance.
export const profiles = [
  ['Tomate','Tomato','Solanum lycopersicum','sun',50,3,5,7,10,'Solanaceae'],
  ['Paprika','Pepper','Capsicum annuum','sun',45,2,5,7,10,'Solanaceae'],
  ['Gurke','Cucumber','Cucumis sativus','sun',60,4,5,7,9,'Cucurbitaceae'],
  ['Zucchini','Courgette','Cucurbita pepo','sun',100,4,5,7,10,'Cucurbitaceae'],
  ['Karotte','Carrot','Daucus carota','sun',5,3,6,6,10,'Apiaceae'],
  ['Radieschen','Radish','Raphanus sativus','half',5,3,9,4,10,'Brassicaceae'],
  ['Salat','Lettuce','Lactuca sativa','half',25,3,8,5,10,'Asteraceae'],
  ['Basilikum','Basil','Ocimum basilicum','sun',25,4,6,6,9,'Lamiaceae'],
  ['Erdbeere','Strawberry','Fragaria × ananassa','sun',30,3,5,5,8,'Rosaceae'],
  ['Erbse','Pea','Pisum sativum','sun',8,3,5,6,8,'Fabaceae'],
  ['Bohne','Bean','Phaseolus vulgaris','sun',15,5,7,7,10,'Fabaceae'],
  ['Spinat','Spinach','Spinacia oleracea','half',10,3,5,4,6,'Amaranthaceae'],
  ["Kartoffel","Potato","Solanum tuberosum","sun",35,4,5,6,10,"Solanaceae"],
  ["Knoblauch","Garlic","Allium sativum","sun",15,3,4,6,8,"Amaryllidaceae"],
  ["Zwiebel","Onion","Allium cepa","sun",10,3,4,7,9,"Amaryllidaceae"],
  ["Rote Bete","Beetroot","Beta vulgaris","sun",10,4,6,7,10,"Amaranthaceae"],
  ["Mangold","Swiss chard","Beta vulgaris subsp. vulgaris","half",30,4,7,6,10,"Amaranthaceae"],
  ["Brokkoli","Broccoli","Brassica oleracea var. italica","sun",50,3,6,6,10,"Brassicaceae"],
  ["Kohlrabi","Kohlrabi","Brassica oleracea var. gongylodes","sun",25,3,7,5,10,"Brassicaceae"],
  ["Lauch","Leek","Allium ampeloprasum","sun",15,3,5,8,11,"Amaryllidaceae"],
  ["Petersilie","Parsley","Petroselinum crispum","half",15,3,7,5,10,"Apiaceae"],
  ["Dill","Dill","Anethum graveolens","sun",20,4,7,6,10,"Apiaceae"],
  ["Schnittlauch","Chives","Allium schoenoprasum","half",20,3,5,5,10,"Amaryllidaceae"],
  ["Kürbis","Pumpkin","Cucurbita maxima","sun",150,4,5,9,10,"Cucurbitaceae"],
  ['Monstera','Swiss cheese plant','Monstera deliciosa','half',null,null,null,null,null,'Araceae'],
  ['Bogenhanf','Snake plant','Dracaena trifasciata','half',null,null,null,null,null,'Asparagaceae'],
  ['Efeutute','Pothos','Epipremnum aureum','half',null,null,null,null,null,'Araceae'],
  ['Grünlilie','Spider plant','Chlorophytum comosum','half',null,null,null,null,null,'Asparagaceae']
].map(([de,en,scientific,light,spacing,sowFrom,sowTo,harvestFrom,harvestTo,family])=>Object.freeze({de,en,scientific,light,spacing,sowFrom,sowTo,harvestFrom,harvestTo,family}));
export function searchProfiles(query=''){
  const normalize=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/g,'ss');
  const q=normalize(query).trim();
  return profiles.filter(p=>[p.de,p.en,p.scientific].some(v=>normalize(v).includes(q)));
}
export function capacity(length,width,spacing){
  if(![length,width,spacing].every(v=>Number.isFinite(v)&&v>0))return null;
  const n=Math.floor(length/spacing)*Math.floor(width/spacing);
  return Number.isSafeInteger(n)?n:null;
}
export function waterAdvice({outdoor,rain,temperature,soil}){
  if(soil==='wet')return 'wet';
  if(soil==='dry')return 'dry';
  if(outdoor&&Number.isFinite(temperature)&&temperature<=0)return 'frost';
  if(outdoor&&Number.isFinite(rain)&&rain>=5)return 'rain';
  return 'check';
}
export function harvestPlan(people,weeklyKg,weeks,expectedKg){
  if(![people,weeklyKg,weeks,expectedKg].every(v=>Number.isFinite(v)&&v>=0)||!Number.isInteger(people)||people<1)return null;
  const demand=people*weeklyKg*weeks;
  return Number.isFinite(demand)?{demand,gap:Math.max(0,demand-expectedKg),surplus:Math.max(0,expectedKg-demand)}:null;
}
export function seasonTasks(month){
  return profiles.filter(p=>p.sowFrom!==null).map(p=>({p,sow:month>=p.sowFrom&&month<=p.sowTo,harvest:month>=p.harvestFrom&&month<=p.harvestTo})).filter(x=>x.sow||x.harvest);
}
export function symptomAdvice(symptom){
  return Object.hasOwn(symptoms,symptom)?symptoms[symptom]:[];
}
const symptoms = {
    yellow:['watering','light','nutrients'],
    brown:['watering','humidity','sunburn'],
    spots:['pests','fungus','sunburn'],
    wilt:['watering','roots','heat'],
    pests:['pests','isolate']
};

// Independent warnings: wet or dry soil must not suppress a frost alert.
export function careWarnings({outdoor=false,rain,temperature,maximum,soil,container=false}={}){
 const warnings=[];
 if(outdoor&&Number.isFinite(temperature)&&temperature<=0)warnings.push('frost');
 if(outdoor&&Number.isFinite(maximum)&&maximum>=30)warnings.push('heat');
 if(soil==='wet')warnings.push('wet');
 else if(soil==='dry')warnings.push('dry');
 else if(outdoor&&!container&&Number.isFinite(rain)&&rain>=5)warnings.push('rain');
 else warnings.push('check');
 if(container)warnings.push('container');
 return warnings;
}

// Conservative species-specific guidance, not a watering schedule or fertilizer dose.
const careTraits=new Map([
 ['Solanum lycopersicum',['even','high']],['Capsicum annuum',['even','high']],
 ['Cucumis sativus',['even','high']],['Cucurbita pepo',['even','high']],
 ['Cucurbita maxima',['even','high']],['Brassica oleracea var. italica',['even','high']],
 ['Dracaena trifasciata',['dry','low']],['Monstera deliciosa',['almostDry','moderate']],
 ['Epipremnum aureum',['surface','moderate']],['Chlorophytum comosum',['surface','low']],
 ['Pisum sativum',['even','low']],['Phaseolus vulgaris',['even','low']]
]);
export function individualCare({scientific,soil='unknown',phase='unknown',recentFeed=false,nutrients='unknown',outdoor=false,rain,temperature,maximum,container=false}={}){
 const traits=traitsFor(resolveCarePlant(scientific));
 const warnings=careWarnings({outdoor,rain,temperature,maximum,soil,container});
 let water=soil==='wet'?'avoid':soil==='dry'?'checkRootZone':'check';
 if(soil!=='wet'&&traits?.[0]==='dry')water='dryThoroughly';
 if(soil!=='wet'&&traits?.[0]==='almostDry')water='almostDry';
 if(soil!=='wet'&&traits?.[0]==='surface')water='checkSurface';
 if(soil!=='wet'&&traits?.[0]==='even')water='evenMoisture';
 if(warnings.includes('frost'))water='frostCheck';
 let feed='unknown';
 if(recentFeed||nutrients==='rich'||phase==='rest'||phase==='stressed'||soil==='wet'||soil==='dry'||warnings.includes('frost')||warnings.includes('heat'))feed='hold';
 else if(traits&&phase==='active'&&nutrients==='low')feed=traits[1];
 else if(traits&&phase==='seedling'&&nutrients==='low')feed='seedling';
 return {known:!!traits,water,feed,warnings};
}

const indoorCropNames = new Set([
 'Solanum lycopersicum','Capsicum annuum','Cucumis sativus','Raphanus sativus','Lactuca sativa',
 'Ocimum basilicum','Fragaria × ananassa','Spinacia oleracea','Petroselinum crispum',
 'Anethum graveolens','Allium schoenoprasum','Beta vulgaris subsp. vulgaris'
]);
const careProfiles = [...indoorProfiles,...profiles.filter(p=>indoorCropNames.has(p.scientific))];
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'')
 .toLowerCase().trim().replace(/\s+/g,' ').replace(/ß/g,'ss');
const indexedCare = careProfiles.map(profile=>({
 profile,
 names:[profile.de,profile.en,profile.scientific,...(profile.aliases?.split('|')??[])].map(normalize)
}));
const byScientific = new Map(profiles.map(p=>[normalize(p.scientific),p]));
export function resolveCarePlant(species) {
 const query = normalize(species);
 if (!query) return null;
 let best = null;
 let length = 0;
 for (const {profile,names} of indexedCare) {
  for (const name of names) {
   if (name.length>length && (query===name||query.startsWith(name+' '))) {
    best=profile;
    length=name.length;
   }
  }
 }
 return best ?? byScientific.get(query) ?? profiles.find(p=>[p.de,p.en].some(name=>normalize(name)===query)) ?? null;
}
export function isSearchablePlant(species) {
 return careProfiles.includes(resolveCarePlant(species));
}
export function searchCarePlants(query='') {
 const term = normalize(query);
 return indexedCare.filter(({names})=>names.some(n=>n.includes(term))).map(({profile})=>profile);
}
function traitsFor(profile) {
 if (!profile) return null;
 return profile.moisture ? [profile.moisture,profile.appetite] : careTraits.get(profile.scientific);
}

// Planning defaults are deliberately approximate. Use soil moisture and the
// fertilizer label to decide whether to carry out each scheduled task.
// General guidance: https://www.rhs.org.uk/plants/types/houseplants/growing-guide
export function calculateCarePlan({species, light, setting, potSize, size, growth = 'active', soil, nutrients}) {
 const profile = resolveCarePlant(species);
 const diameter = Number(potSize);
 if (!profile || diameter < 5 || diameter > 100 || !Number.isFinite(diameter)) return null;

 const [moisture, appetite] = traitsFor(profile) ??
  (profile.spacing ? ['even', 'moderate'] : ['surface', 'low']);
 const baseDays = {even: 3, surface: 6, almostDry: 8, dry: 18}[moisture];
 const lightFactor = light === 'sun' ? .75 : light === 'shade' ? 1.35 : 1;
 const settingFactor = setting === 'outdoors' ? .8 : 1;
 const sizeFactor = size === 'small' ? .8 : size === 'large' ? 1.2 : 1;
 const potFactor = Math.min(2, Math.max(.65, Math.sqrt(diameter / 15)));
 const interval = Math.max(1, Math.round(baseDays * lightFactor * settingFactor * potFactor / sizeFactor));
 const waterMl = Math.max(25, Math.round(300 * (diameter / 15) ** 2 * sizeFactor *
  ({even: 1.1, surface: .9, almostDry: .85, dry: .65}[moisture]) / 25) * 25);
 return {
  interval, waterMl, moisture, preferredLight: profile.light,
  ...(soil==='wet'?{soil}:{}),
  ...(nutrients==='rich'?{nutrients}:{}),
  feedDays: growth === 'active' && appetite !== 'low' && nutrients !== 'rich' ? {high: 14, moderate: 28}[appetite] : null,
  fertilizer: profile.fertilizer ?? (profile.family === 'Solanaceae' && appetite === 'high' ? 'tomato' :
   moisture === 'dry' ? 'succulent' : profile.spacing ? 'vegetable' : 'houseplant')
 };
}
