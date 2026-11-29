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
  ['Monstera','Swiss cheese plant','Monstera deliciosa','half',null,null,null,null,null,'Araceae'],
  ['Bogenhanf','Snake plant','Dracaena trifasciata','half',null,null,null,null,null,'Asparagaceae'],
  ['Efeutute','Pothos','Epipremnum aureum','half',null,null,null,null,null,'Araceae'],
  ['Grünlilie','Spider plant','Chlorophytum comosum','half',null,null,null,null,null,'Asparagaceae']
].map(([de,en,scientific,light,spacing,sowFrom,sowTo,harvestFrom,harvestTo,family])=>Object.freeze({de,en,scientific,light,spacing,sowFrom,sowTo,harvestFrom,harvestTo,family}));
export function searchProfiles(query=''){
  const q=String(query).trim().toLowerCase();
  return profiles.filter(p=>[p.de,p.en,p.scientific].some(v=>v.toLowerCase().includes(q)));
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
  return ({
    yellow:['watering','light','nutrients'],
    brown:['watering','humidity','sunburn'],
    spots:['pests','fungus','sunburn'],
    wilt:['watering','roots','heat'],
    pests:['pests','isolate']
  })[symptom]||[];
}
