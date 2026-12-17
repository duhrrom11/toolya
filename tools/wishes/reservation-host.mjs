// Private integration candidate. No default endpoint, production client, key,
// storage or automatic registration. Only an embedding test/approved host binds it.
import {giftCode,giftLists} from './reservation-pilot.mjs';

const signatures=Object.freeze({
 session_valid:[],eligible_lists:['p_query'],create_room:['p_list','p_labels'],join_room:['p_token'],
 status:['p_room'],invite:['p_room'],reserve:['p_room','p_item'],
 release:['p_room','p_item'],my_rooms:[],revoke_invites:['p_room'],
 my_privacy_rooms:[],delete_room:['p_room'],leave_room:['p_room']
});
const failed=()=>({data:null,error:true});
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
   if(!response.ok)return failed();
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
  const rpc=async(name,args)=>{
   if(!current()||!validCall(name,args))return failed();
   try{
    const reply=await request({accessToken,name,args});
    return current()&&reply&&Object.hasOwn(reply,'data')&&!reply.error?reply:failed();
   }catch{return failed();}
  };
  pending=new Promise(resolve=>setTimeout(resolve,0)).then(async()=>{
   if(!current())return;
   const result=await auth.getUser(accessToken);
   const user=result?.data?.user;
   if(!current()||result?.error||giftCode(user?.id)!==accountId||user?.is_anonymous!==false
     ||!user?.email_confirmed_at||user?.deleted_at)return;
   const active=await rpc('session_valid',{});
   if(!current()||active.error||active.data!==true)return;
   const choices=await rpc('eligible_lists',{p_query:''});
   if(!current()||choices.error)return;
   const lists=choices.data===null?[]:giftLists(choices.data);
   if(!lists)return;
   view.setSession({verified:true,accountId,canCreate:choices.data!==null,lists,rpc});
  }).catch(()=>{if(current())view.setSession(null);});
 });
 return {settled:()=>pending,destroy(){
  if(closed)return;
  closed=true;generation++;view.setSession(null);subscription?.data?.subscription?.unsubscribe();
 }};
}
