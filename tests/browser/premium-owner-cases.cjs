// Synthetic records only. Shared by the owner and pointer tests.
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const cases=[
 {tool:'moving',key:'toolyaMovingPremiumSnapshot',title:['Helferliste aus meinem Umzug','Helper list from my move'],
  expected:'Fixture trip · Fixture kitchen · Level B',state:{locations:[],boxes:[{id:2,name:'PRIVATE BOX',contents:[]},{id:7,name:'OTHER BOX',contents:[]}],moving:{schemaVersion:1,
  projects:[{id:id(1),name:'Fixture move',status:'active'}],rooms:[{id:id(2),name:'Fixture kitchen',floor:'Level B',projectId:id(1)},
   {id:id(4),name:'Fixture kitchen',floor:'Level A',projectId:id(1)}],
  assignments:[{id:id(3),boxId:2,projectId:id(1),targetRoomId:id(2),trip:'Fixture trip',status:'loaded',priority:'normal'},
   {id:id(5),boxId:7,projectId:id(1),targetRoomId:id(4),trip:'Fixture trip',status:'loaded',priority:'normal'}]}}},
 {tool:'housemates',key:'toolyaHousematesPremiumSnapshot',query:'&id=secure_'+id(109),title:['Aufgabentausch ausprobieren','Preview a task swap'],
  expected:'Fixture bins · Kim',state:{__wg:{id:id(109),updated_at:'2026-11-17T00:00:00Z',payload:{
  flatmates:[{vorname:'Kim',nachname:'Test'},{vorname:'Kai',nachname:'Test'}],notes:[],data:[],budgets:{},goals:[],
  events:[],inventory:[],diets:{},cleaning:[{id:11,task:'Fixture bins',assignee:'Kim'},{id:12,task:'Fixture dishes',assignee:'Kai'}],
  shopping:[],contracts:[],cooking:[],infoboard:{wifi:'',landlord:'',caretaker:'',trash:''}}}}},
 {tool:'wishes',key:'toolyaWishesPremiumSnapshot',path:'/dashboard/index.html',title:['Geschenkbudget prüfen','Check a gift budget'],
  expected:'Fixture birthday list',state:{__dashboard:true,__wishes:{
  wishlist_directory_profiles:[{id:id(31),owner_id:'ui-fixture-user',kind:'individual',display_name:'Fixture profile',visibility:'private'}],
  wishlist_directory_lists:[{id:id(32),owner_id:'ui-fixture-user',profile_id:id(31),name:'Fixture birthday list',visibility:'private',
   wishlist_directory_profiles:{owner_id:'ui-fixture-user',managed_by_finder:false}}],
  wishlist_card_drafts:[]}}},
 {tool:'baking',key:'toolyaBakingPremiumSnapshot',title:['Nächsten Backversuch planen','Plan the next baking trial'],
  expected:'Fixture lemon cake',state:{recipes:[{id:1,name:'Fixture lemon cake',text:'PRIVATE-RECIPE',factor:1}]}},
 {tool:'pet-health',key:'toolyaPetPremiumSnapshot',title:['Besuchsübersicht aus meinem Tagebuch','Visit summary from my diary'],
  expected:'Fixture cat',state:{pets:[{id:1,name:'Fixture cat',species:'Katze'}],events:[],meds:[]}},
 {tool:'car',key:'toolyaCarPremiumSnapshot',title:['Reparieren oder ersetzen?','Repair or replace?'],
  expected:'Fixture hatchback',state:{cars:[{id:1,name:'Fixture hatchback',km:2000}],events:[],tires:[]}},
 {tool:'meters',key:'toolyaMetersPremiumSnapshot',title:['Preisänderung durchrechnen','Compare a price change'],
  expected:/Strom \(HT|Electricity \(day/,state:{readings:[{id:1,type:'Strom',name:'Fixture meter',date:'2026-09-01',value:1000},
   {id:2,type:'Strom',name:'Fixture meter',date:'2026-12-01',value:1500}],tarifs:{Strom:{priceHT:.30,abschlag:50}}}},
 {tool:'plants',key:'toolyaPlantsPremiumSnapshot',title:['Gießliste für die Vertretung','Watering checklist for a sitter'],
  expected:'Fixture fern',state:{plants:[{id:1,name:'Fixture fern',lastWatered:'2026-12-10',interval:14}],monthWaterLiters:0,totalHarvestGrams:0,
   inventory:[],seeds:[],beetSlots:Array(16).fill(null),cisternMax:500,cisternCurrent:500}},
 {tool:'loans',key:'toolyaLoansPremiumSnapshot',title:['Teilrückgabe prüfen','Check a partial return'],
  expected:'Fixture drill',state:{items:[{id:1,title:'Fixture drill',person:'DO NOT EXPORT',date:'2026-11-18',status:'active'}],contacts:[],inventory:[]}},
 {tool:'parking',key:'toolyaParkingPremiumSnapshot',title:['Rückweg ohne GPS festhalten','Save a return route without GPS'],
  expected:'Fixture garage · -2 / C17',state:{sessions:[{id:1764520180000,timestamp:1764520180000,desc:'Fixture garage',sector:'-2 / C17',cost:2}],activeEndTime:null}}
];
module.exports={id,cases};
