// Real upstream request through the production handler; auth is isolated in memory.
// Public reference location: Oslo city centre, not a customer's location.
import {createWeatherHandler} from './handler.ts';
let upstream=0;
const request:typeof fetch=async(input,init)=>{
 const u=new URL(String(input));
 if(u.origin==='https://auth.invalid')return Response.json({id:'isolated-smoke',is_anonymous:false});
 if(u.origin!=='https://api.met.no')throw Error('Unexpected network destination');
 upstream++;
 const response=await fetch(input,init);
 console.log('MET upstream HTTP',response.status);
 return response;
};
const handler=createWeatherHandler({url:'https://auth.invalid',key:'not-a-real-key',request});
const response=await handler(new Request('https://edge.invalid',{method:'POST',headers:{origin:'https://toolya.app',authorization:'Bearer isolated-smoke','content-type':'application/json'},body:JSON.stringify({lat:59.91,lon:10.75})}));
if(response.status!==200)throw Error('Weather handler HTTP '+response.status);
const f=await response.json();
if(upstream!==1||f.source!=='MET Norway'||![f.temperature,f.maximum,f.rain].every(Number.isFinite)||f.temperature>f.maximum||f.rain<0||Date.parse(f.to)-Date.parse(f.from)!==86400000)throw Error('Invalid live forecast');
console.log('MET_LIVE_OK',JSON.stringify(f));
