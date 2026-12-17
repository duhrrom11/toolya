// Private integration candidate. No default endpoint, production client, key,
// storage or automatic registration. Only an embedding test/approved host binds it.
import {giftCode,giftLists} from './reservation-pilot.mjs';

const signatures=Object.freeze({
 session_valid:[],eligible_lists:['p_query'],create_room:['p_list','p_labels'],join_room:['p_token'],
 status:['p_room'],invite:['p_room'],reserve:['p_room','p_item'],
 release:['p_room','p_item'],my_rooms:[],revoke_invites:['p_room'],
 my_privacy_rooms:[],delete_room:['p_room'],leave_room:['p_room']
});
const failed=(reason)=>reason?{data:null,error:true,reason}:{data:null,error:true};
function validCall(name,args){
 return Object.hasOwn(signatures,name)&&args&&typeof args==='object'&&!Array.isArray(args)
 &&Object.keys(args).length===signatures[name].length&&signatures[name].every(key=>Object.hasOwn(args,key));
}

// Explicit token per request: never consult a mutable auth client while a write
// is queued. A production API URL/key must NOT be configured by this draft.
export function createGiftGroupTransport({endpoint,publishableKey,fetchImpl=globalThis.fetch}={}){
 const base=new URL(endpoint);
 const loopback=base.protocol==='http:'&&base.hostname==='127.0.0.1'&&!!base.port&&base.pathname==='/';
 const publicKey=typeof publishableKey==='string'&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey);
 if ((publishableKey!=null&&!publicKey)||(!loopback&&(base.protocol!=='https:'||base.pathname!=='/rest/v1/'||!publicKey))||
     base.username||base.password||base.search||base.hash||typeof fetchImpl!=='function')
  throw new Error('Invalid gift group endpoint');
 return async({accessToken,name,args})=>{
  if(typeof accessToken!=='string'||!accessToken||!validCall(name,args))return failed();
  try{
   const response=await fetchImpl(new URL('rpc/'+name,base),{
    method:'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json',
     'Content-Profile':'toolya_reservation_api',...(publishableKey?{apikey:publishableKey}:{})},
    body:JSON.stringify(args),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    signal:AbortSignal.timeout(10000)
   });
   if(!response.ok)return failed(response.status===429?'rateLimited':response.status===401?'sessionEnded':undefined);
   return {data:await response.json(),error:null};
  }catch{return failed();}
 };
}

// The Supabase Auth callback is intentionally synchronous. Clear private data
// immediately; verify the event's token outside the callback/auth lock. Auth's
// getUser(token) verifies with the server, unlike the locally cached session.
export function bindGiftGroupAccount({auth,view,request}){
 if(typeof auth?.onAuthStateChange!=='function'||typeof auth?.getUser!=='function'
 ||typeof view?.setSession!=='function'||typeof request!=='function')throw new Error('Invalid gift group host');
 let generation=0,closed=false,pending=Promise.resolve();
 view.setSession(null);
 const subscription=auth.onAuthStateChange((event,session)=>{
  const epoch=++generation;
  view.setSession(null);
  const accessToken=session?.access_token,accountId=giftCode(session?.user?.id);
  if(closed||event==='SIGNED_OUT'||!accountId||typeof accessToken!=='string'||!accessToken){
   pending=Promise.resolve();return;
  }
  const current=()=>!closed&&epoch===generation;
  const invalidate=(reason)=>{
   if(!current())return;
   generation++;view.setSession(null,reason);
  };
  const raw=async(name,args)=>{
   if(!current()||!validCall(name,args))return failed();
   try{
    const reply=await request({accessToken,name,args});
    if(!current()||!reply||!Object.hasOwn(reply,'data'))return failed();
    if(reply.error)return failed(['rateLimited','sessionEnded'].includes(reply.reason)?reply.reason:undefined);
    return {data:reply.data,error:null};
   }catch{return failed();}
  };
  const checkActive=async()=>{
   const active=await raw('session_valid',{});
   if(!current())return false;
   if(active.data===true&&!active.error)return true;
   invalidate(active.data===false&&!active.error||active.reason==='sessionEnded'?'sessionEnded':'sessionUnconfirmed');
   return false;
  };
  const rpc=async(name,args)=>{
   if(!current()||!validCall(name,args))return failed();
   const reply=await raw(name,args);
   if(!current())return failed();
   // An expired JWT can be rejected by the gateway. A still-signed but
   // revoked JWT instead receives an ordinary denial from the private RPC.
   // Verify only the caller's own session; never expose why a target failed.
   if(reply.reason==='sessionEnded'){invalidate('sessionEnded');return failed();}
   if(name==='session_valid'){
    if(reply.data!==true||reply.error){invalidate(reply.data===false?'sessionEnded':'sessionUnconfirmed');return failed();}
   }else if(reply.reason!=='rateLimited'&&(reply.error||reply.data===null||reply.data==='unavailable'||reply.data===false)){
    if(!await checkActive())return failed();
   }
   return current()?reply:failed();
  };
  pending=new Promise(resolve=>setTimeout(resolve,0)).then(async()=>{
   if(!current())return;
   const result=await auth.getUser(accessToken);
   const user=result?.data?.user;
   if(!current())return;
   if(result?.error){invalidate([401,403].includes(result.error.status)?'sessionEnded':'sessionUnconfirmed');return;}
   if(giftCode(user?.id)!==accountId||user?.is_anonymous!==false||!user?.email_confirmed_at||user?.deleted_at){
    invalidate('sessionEnded');return;
   }
   if(!await checkActive())return;
   const choices=await rpc('eligible_lists',{p_query:''});
   if(!current())return;
   // A search limit is temporary, not a lost entitlement. Do not infer
   // Premium from a rate response: allow a later search, not creation.
   if(choices.reason==='rateLimited'){
    view.setSession({verified:true,accountId,canCreate:false,canSearch:true,lists:[],rpc},'rateLimited');return;
   }
   if(choices.error){invalidate('sessionUnconfirmed');return;}
   const lists=choices.data===null?[]:giftLists(choices.data);
   if(!lists){invalidate('sessionUnconfirmed');return;}
   view.setSession({verified:true,accountId,canCreate:choices.data!==null,lists,rpc});
  }).catch(()=>invalidate('sessionUnconfirmed'));
 });
 return {settled:()=>pending,destroy(){
  if(closed)return;
  closed=true;generation++;view.setSession(null);subscription?.data?.subscription?.unsubscribe();
 }};
}
