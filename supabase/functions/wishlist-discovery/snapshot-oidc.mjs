// Only the specific protected main-branch workflow may access the limited renderer API.
export const issuer='https://token.actions.githubusercontent.com';
export const audience='https://toolya.app/wishlist-snapshot-renderer';
const repository='duhrrom11/toolya';
const workflowFile=name=>repository+'/.github/workflows/'+name+'@refs/heads/main';
export const snapshotAccess={audience,workflow:workflowFile('wishlist-snapshot-renderer.yml')};
// The weekly search has its own audience and workflow; neither token opens the other endpoint.
export const weeklyAccess={audience:'https://toolya.app/wishlist-weekly-search',workflow:workflowFile('wishlist-weekly-search.yml')};
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const json=s=>JSON.parse(new TextDecoder().decode(decode(s)));
export function workflowRun(claims,now=Math.floor(Date.now()/1000),{audience,workflow}=snapshotAccess){
 if(!claims||claims.iss!==issuer||claims.aud!==audience||claims.repository!==repository||claims.repository_id!=='1456749014'||claims.ref!=='refs/heads/main'||claims.ref_type!=='branch'||claims.workflow_ref!==workflow||claims.runner_environment!=='github-hosted'||!['schedule','workflow_dispatch','push'].includes(claims.event_name))return '';
 if(claims.job_workflow_ref&&claims.job_workflow_ref!==workflow)return '';
 if(!/^[a-f0-9]{40}$/.test(claims.sha||'')||claims.workflow_sha!==claims.sha)return '';
 if(![claims.iat,claims.nbf,claims.exp].every(Number.isInteger)||claims.iat>now+10||claims.nbf>now+10||claims.exp<=now||claims.exp-claims.iat>600||claims.iat<now-600||claims.exp<=claims.iat)return '';
 if(typeof claims.run_id!=='string'||typeof claims.run_attempt!=='string'||!/^\d{1,24}$/.test(claims.run_id)||!/^\d{1,8}$/.test(claims.run_attempt))return '';
 return claims.run_id+':'+claims.run_attempt;
}
export async function verifyWorkflowToken(token,getKeys,now=Math.floor(Date.now()/1000),access=snapshotAccess){
 try{
  if(typeof token!=='string'||token.length>16000||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))return '';
  const [headerPart,payloadPart,signature]=token.split('.'),header=json(headerPart),claims=json(payloadPart);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||header.kid.length>256||header.crit||!workflowRun(claims,now,access))return '';
  const keys=await getKeys();
  const matches=keys.filter(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(matches.length!==1)return '';
  const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(signature),new TextEncoder().encode(headerPart+'.'+payloadPart)))return '';
  return workflowRun(claims,now,access);
 }catch{return '';}
}
