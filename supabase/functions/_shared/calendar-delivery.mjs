// Shared private-feed and push validation; no network or credentials.
export const tokenPattern=/^[a-f0-9]{64}$/;
export function newToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')}
export async function tokenHash(token){if(!tokenPattern.test(token))throw Error('invalid_token');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('')}
export function safeSubscription(value){
 if(!value||typeof value.endpoint!=='string'||value.endpoint.length>2048)return null;
 let url;try{url=new URL(value.endpoint)}catch{return null}
 const hosts=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns.windows.com'];
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||!hosts.some(h=>url.hostname===h||(h==='wns.windows.com'&&url.hostname.endsWith('.'+h))))return null;
 const keys=value.keys;
 if(!keys||typeof keys.p256dh!=='string'||! /^[A-Za-z0-9_-]{87}$/.test(keys.p256dh)||typeof keys.auth!=='string'||! /^[A-Za-z0-9_-]{22}$/.test(keys.auth))return null;
 return {endpoint:url.href,keys:{p256dh:keys.p256dh,auth:keys.auth}};
}
export function reminderEvents(rows,uid){
 return (rows||[]).filter(r=>r?.user_id===uid&&!r.deleted_at&&typeof r.title==='string'&&typeof r.id==='string'&&typeof r.due_at==='string'&&Number.isFinite(Date.parse(r.due_at))).map(r=>({id:'own:'+r.id,date:new Date(r.due_at).toISOString().slice(0,10),due:r.due_at,title:r.title.slice(0,160),source:'Toolya'}));
}
export function dueReminder(row,now=Date.now()){
 const due=Date.parse(row?.due_at);
 return row?.completed===false&&!row.deleted_at&&Number.isFinite(due)&&due<=now&&due>now-86400000;
}
