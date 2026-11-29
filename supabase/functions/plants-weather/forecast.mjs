// MET Norway compact forecast: complete, contiguous next 24 forecast hours.
export function summarizeForecast(payload, now=Date.now()) {
 const rows=payload?.properties?.timeseries;
 if(!Array.isArray(rows)) throw Error('forecast');
 const first=rows.findIndex(r=>Date.parse(r.time)>=now);
 if(first<0) throw Error('forecast');
 const start=Date.parse(rows[first].time);
 if(start-now>3600000) throw Error('forecast');
 const temps=[];let rain=0;
 for(let i=0;i<24;i++){
  const r=rows[first+i], t=r?.data?.instant?.details?.air_temperature;
  const p=r?.data?.next_1_hours?.details?.precipitation_amount;
  if(Date.parse(r?.time)!==start+i*3600000||!Number.isFinite(t)||!Number.isFinite(p)||p<0) throw Error('incomplete forecast');
  temps.push(t);rain+=p;
 }
 const end=rows[first+24], last=end?.data?.instant?.details?.air_temperature;
 if(Date.parse(end?.time)!==start+86400000||!Number.isFinite(last))throw Error('incomplete forecast');
 temps.push(last);
 return {temperature:Math.min(...temps),maximum:Math.max(...temps),rain:Math.round(rain*10)/10,from:new Date(start).toISOString(),to:new Date(start+86400000).toISOString(),source:'MET Norway'};
}
export function roundedLocation(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('coordinates');
 return {lat:Math.round(lat*100)/100,lon:Math.round(lon*100)/100};
}
