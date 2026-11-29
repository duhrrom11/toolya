// Non-mutating deployment checks. No real user token, no database access.
import assert from 'node:assert/strict';
const endpoint='https://yheogmeaosuigyaxkwth.supabase.co/functions/v1/plants-weather';
const origin='https://toolya.app';
const call=(method,headers={},body)=>fetch(endpoint,{method,headers:{Origin:origin,...headers},body,redirect:'error',signal:AbortSignal.timeout(15000)});
const pre=await call('OPTIONS',{'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,apikey,content-type'});
assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),origin);console.log('PROD_CORS_OK',pre.status);
const denied=await call('POST',{'Content-Type':'application/json'},'{}');assert.equal(denied.status,401);assert.equal((await denied.json()).error,'auth');console.log('PROD_NO_AUTH_OK',denied.status);
const invalid=await call('POST',{'Content-Type':'application/json',Authorization:'Bearer invalid-not-a-user-token'},'{}');assert.equal(invalid.status,401);console.log('PROD_INVALID_TOKEN_OK',invalid.status);
const other=await call('OPTIONS',{Origin:'https://untrusted.invalid','Access-Control-Request-Method':'POST'});assert.equal(other.status,403);assert.notEqual(other.headers.get('access-control-allow-origin'),'https://untrusted.invalid');console.log('PROD_ORIGIN_DENIED_OK',other.status);
const get=await call('GET');assert.equal(get.status,405);console.log('PROD_METHOD_OK',get.status);
