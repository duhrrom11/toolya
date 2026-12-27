import { createHmac, randomBytes } from 'node:crypto';
import { accountKey } from '../kofi-webhook/orders.mjs';

export async function redeem({user, body, secret, rpc, send, cancelDelivery}) {
  if(!user?.id || !user.email_confirmed_at || user.is_anonymous) return 401;
  const address_key=accountKey(secret,user.email);
  const issue=body?.action==='request';
  if(!address_key || (!issue && (body?.action!=='confirm' ||
     typeof body.code!=='string' || !/^[0-9a-f]{12}$/i.test(body.code)))) return 400;
  const code=issue ? randomBytes(6).toString('hex') : body.code.toLowerCase();
  const code_key=createHmac('sha256',secret).update('code:'+user.id+':'+address_key+':'+code).digest('hex');
  const {data,error}=await rpc({buyer:user.id,address_key,code_key,issue});
  if(error) return 503;
  if(!issue) return data===true ? 200 : 409;
  if(data===true){
    try { await send(user.email,code); }
    catch {
      await cancelDelivery({address_key,code_key});
      return 503;
    }
  }
  // Identical response for an unavailable, recently mailed or unknown order.
  return 202;
}
