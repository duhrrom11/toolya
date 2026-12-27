import { accountKey, shopOptions } from '../kofi-webhook/orders.mjs';
import { redeem } from './code.mjs';

const origin='https://toolya.app';
const maxBodyBytes=999;
const headers={
  'Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff',
  Vary:'Origin',
};
const states=new Set(['none','pending','sent','delivery_failed','review']);

async function boundedClaim(request){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
    return {status:415};
  const claimed=request.headers.get('content-length');
  if(claimed!==null&&(!/^\d{1,3}$/.test(claimed)||Number(claimed)>maxBodyBytes))
    return {status:413};
  if(!request.body)return {status:400};
  const reader=request.body.getReader(),bytes=new Uint8Array(maxBodyBytes);
  let length=0;
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      if(length+value.byteLength>maxBodyBytes){
        void reader.cancel().catch(()=>{});
        return {status:413};
      }
      bytes.set(value,length);length+=value.byteLength;
    }
  }catch{return {status:400};}
  finally{reader.releaseLock();}
  if(claimed!==null&&Number(claimed)!==length)return {status:400};
  try{
    const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
    if(!body||typeof body!=='object'||Array.isArray(body)||!Object.hasOwn(body,'action'))return {status:400};
    const keys=Object.keys(body);
    if(body.action==='status'||body.action==='request'){
      if(keys.length!==1)return {status:400};
    }else if(body.action==='confirm'){
      if(keys.length!==3||body.consent!==true||!Object.hasOwn(body,'code')||typeof body.code!=='string'||!/^[0-9a-f]{12}$/i.test(body.code))
        return {status:400};
    }else return {status:400};
    return {body};
  }catch{return {status:400};}
}

// This Fetch handler is the actual Edge entry point's authorization boundary.
// Bind the verified identity and current session check to one caller token.
// The explicit switches gate new mail and offers independently of confirmation.
export function createClaimHandler({enabled,connect,receiptKey,mailReady,salesEnabled,catalog,pending,rpc,send,cancelDelivery,confirmAccess}){
  return async request=>{
    const reply=status=>Response.json({claimed:status===200},{status,headers});
    if(request.headers.get('origin')!==origin)return reply(403);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(request.method!=='POST')return reply(405);
    try{
      if(enabled()!==true)return reply(503);
      const token=request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
      if(!token)return reply(401);
      const parsed=await boundedClaim(request);
      if(!parsed.body)return reply(parsed.status);
      const {body}=parsed;
      const caller=connect(token);
      const user=await caller.identity();
      if(!user?.id||!user.email_confirmed_at||typeof user.email!=='string'||!user.email||user.is_anonymous)
        return reply(401);
      if(await caller.sessionValid()!==true)return reply(401);
      const secret=receiptKey();
      // Validate the verified identity's mailbox even on confirmation.
      const address_key=accountKey(secret,user.email);
      if(!address_key)return reply(400);
      if(body.action==='status'){
        const result=await pending({address_key});
        if(result?.error||!states.has(result?.data))return reply(503);
        const sell=result.data==='none'&&mailReady()===true&&salesEnabled()===true;
        return Response.json({state:result.data,products:sell?shopOptions(catalog()):[]},{headers});
      }
      if(body.action==='request'&&mailReady()!==true)return reply(503);
      const status=await redeem({user,body,secret,rpc,send,cancelDelivery});
      // The linked pass stays valid if only this receipt cannot be sent.
      if(body.action==='confirm'&&status===200&&confirmAccess){
        try{await confirmAccess(user.email);}catch{}
      }
      return reply(status);
    }catch{return reply(503);}
  };
}
