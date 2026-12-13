 // Pure offline domain helpers; integer cents, integer minutes; no network or storage.
export function calculateOffer({budget,materials,overhead,minutes,wage,reserve=0}){
  for(const [name,value] of Object.entries({budget,materials,overhead,minutes,wage,reserve})){
    if(!Number.isSafeInteger(value)||value<0||value>100000000)throw new RangeError("Invalid "+name);
  }
  if(minutes===0||wage===0||minutes>60000)throw new RangeError("Positive work time and wage required");
  const direct=materials+overhead;
  const labor=Math.ceil(minutes*wage/60);
  const minimum=direct+labor+reserve;
  const remainder=budget-minimum;
  const actualWage=Math.floor((budget-direct-reserve)*60/minutes);
  return {direct,labor,minimum,remainder,actualWage,feasible:remainder>=0,maxMinutes:Math.max(0,Math.floor((budget-direct-reserve)*60/wage))};
}
export function scaleRecipe(amount,from,to){
 if(![amount,from,to].every(Number.isFinite)||amount<0||from<=0||to<=0||from>200||to>200||amount>100000)throw new RangeError("Invalid recipe");
 return amount*(to/from)**2;
}
