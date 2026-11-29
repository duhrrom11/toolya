import {legacyCents} from './budget-domain.mjs';
import {requireVerifiedUser} from '../../shared/toolya/cloud-auth-gate.mjs';
const uuid=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))throw Error('invalid id');return v;};
export function sharedBooking(householdId,authorId,booking){
 const title=String(booking.title||'').trim(),cents=legacyCents(booking.price);
 if(!Number.isSafeInteger(booking.id)||booking.id<0||!title||title.length>200||cents<=0||booking.transferId!=null||booking.refundOf!=null||booking.entryType==='einnahme'||booking.category==='Einnahme')throw Error('invalid expense');
 const d=new Date(booking.date+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==booking.date)throw Error('invalid date');
 return {household_id:uuid(householdId),author_id:uuid(authorId),booking_id:booking.id,title,booking_date:booking.date,cents};
}
export function createHouseholdApi(client){
 const check=async expected=>{const u=await requireVerifiedUser(client);if(expected&&u.id!==expected)throw Error('account changed');return u.id;};
 async function request(uid,build){
  const {data:session,error:sessionError}=await client.auth.getSession();
  const token=session?.session?.access_token;
  if(sessionError||typeof token!=='string'||!token)throw Error('invalid session');
  const {data:verified,error:verificationError}=await client.auth.getUser(token);
  if(verificationError||!verified?.user?.id||verified.user.is_anonymous)throw Error('invalid session');
  if(verified.user.id!==uid)throw Error('account changed');
  // Bind the request to the verified token even if the active account changes in flight.
  const result=await build().setHeader('Authorization','Bearer '+token);
  await check(uid);
  if(result.error)throw result.error;
  return result.data;
 }
 return {
 async identity(){return check();},
 async list(uid){
  const households=await request(uid,()=>client.from('budget_households').select('id,owner_id,title'));
  const invites=await request(uid,()=>client.from('budget_household_invites').select('household_id,owner_id,invitee_id,accepted'));
  const shares=await request(uid,()=>client.from('budget_household_shares').select('household_id,author_id,booking_id,title,booking_date,cents'));
  return {households,invites,shares};
 },
 async create(uid,title){title=String(title).trim();if(!title||title.length>120)throw Error('title');return request(uid,()=>client.from('budget_households').insert({owner_id:uid,title}).select('id').single());},
 async invite(uid,household,invitee){return request(uid,()=>client.from('budget_household_invites').insert({household_id:uuid(household),owner_id:uid,invitee_id:uuid(invitee)}).select('household_id').single());},
 async accept(uid,household){return request(uid,()=>client.from('budget_household_invites').update({accepted:true}).eq('household_id',uuid(household)).eq('invitee_id',uid).select('household_id').single());},
 async revokeMember(uid,household,invitee){return request(uid,()=>client.from('budget_household_invites').delete().eq('household_id',uuid(household)).eq('invitee_id',uuid(invitee)).select('household_id').single());},
 async share(uid,household,booking){return request(uid,()=>client.from('budget_household_shares').insert(sharedBooking(household,uid,booking)).select('booking_id').single());},
 async revokeShare(uid,household,id){return request(uid,()=>client.from('budget_household_shares').delete().eq('household_id',uuid(household)).eq('author_id',uid).eq('booking_id',id).select('booking_id').single());}
 };
}
