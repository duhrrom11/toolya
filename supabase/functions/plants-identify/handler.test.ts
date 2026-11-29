import {createIdentifyHandler} from './handler.ts';
function eq(a:unknown,b:unknown){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({a,b}));}
Deno.test('auth, image validation, provider payload, normalization and rate',async()=>{
 let calls=0;
 const mock:typeof fetch=async(input,init)=>{
 const u=new URL(String(input));if(u.hostname==='auth.invalid')return Response.json({id:new Headers(init?.headers).get('authorization'),is_anonymous:false});
 calls++;eq(u.hostname,'my-api.plantnet.org');eq(u.searchParams.get('api-key'),'fake');const form=init?.body as FormData;eq(form.get('organs'),'auto');eq((form.get('images') as File).name,'plant.jpg');
 return Response.json({results:[{score:0.8,species:{scientificNameWithoutAuthor:'Monstera deliciosa',commonNames:['Monstera']}},{score:2,species:{scientificNameWithoutAuthor:'invalid'}}]});
 };
 const h=createIdentifyHandler({url:'https://auth.invalid',key:'fake',providerKey:'fake',request:mock});
 const call=(token:string,body=new Uint8Array([255,216,255,217]),type='image/jpeg')=>h(new Request('https://edge.invalid',{method:'POST',headers:{origin:'https://toolya.app',authorization:token?'Bearer '+token:'','content-type':type},body}));
 eq((await call('')).status,401);eq((await call('invalid',new Uint8Array([1,2]))).status,400);eq((await call('type',undefined,'text/plain')).status,415);eq(calls,0);
 const res=await call('user');eq(res.status,200);eq(await res.json(),{matches:[{name:'Monstera deliciosa',score:0.8,common:'Monstera'}],source:'Pl@ntNet'});eq((await call('user')).status,429);eq(calls,1);
});

Deno.test('missing provider key fails closed without image forwarding',async()=>{
 let calls=0;const mock:typeof fetch=async(input)=>{calls++;eq(new URL(String(input)).hostname,'auth.invalid');return Response.json({id:'isolated',is_anonymous:false});};
 const h=createIdentifyHandler({url:'https://auth.invalid',key:'fake',providerKey:'',request:mock});const res=await h(new Request('https://edge.invalid',{method:'POST',headers:{authorization:'Bearer isolated','content-type':'image/jpeg'},body:new Uint8Array([255,216,255,217])}));eq(res.status,503);eq(await res.json(),{error:'not_configured'});eq(calls,1);
});
