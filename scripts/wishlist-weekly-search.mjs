// Advances the weekly finder run in small steps. Prints counts only; new findings wait for manual review.
const audience='https://toolya.app/wishlist-weekly-search';
const endpoint='https://yheogmeaosuigyaxkwth.supabase.co/functions/v1/wishlist-weekly-search';
const deadline=Date.now()+45*60000;
let token='',issued=0;
async function bearer(){
 if(Date.now()-issued<180000)return token;
 const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);url.searchParams.set('audience',audience);
 const response=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('OIDC unavailable');
 token=(await response.json()).value;issued=Date.now();return token;
}
let errors=0,last={};
while(Date.now()<deadline){
 try{
  const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+await bearer(),'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(45000)});
  if(!response.ok)throw Error('Weekly search status '+response.status);
  last=await response.json();errors=0;
  if(last.state!=='active')break;
  await new Promise(resolve=>setTimeout(resolve,500));
 }catch(error){
  if(++errors>=5)throw error;
  await new Promise(resolve=>setTimeout(resolve,errors*8000));
 }
}
console.log(JSON.stringify(last));
