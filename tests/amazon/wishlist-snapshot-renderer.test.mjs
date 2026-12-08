import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {cropRect} from '../../admin-stats-dashboard/snapshot-crop.mjs';
import {workflowRun,verifyWorkflowToken,issuer,audience} from '../../supabase/functions/wishlist-discovery/snapshot-oidc.mjs';
test('crop clamps bounds, supports reversed dragging, rejects tiny areas',()=>{
 assert.deepEqual(cropRect(1200,750,[1000,700,100,50]),{x:100,y:50,w:900,h:650});
 assert.deepEqual(cropRect(1200,750,[-5,-2,1300,900]),{x:0,y:0,w:1200,h:750});
 assert.throws(()=>cropRect(1200,750,[0,0,50,50]));
});
const now=1800000000,sha='a'.repeat(40),workflow='duhrrom11/toolya/.github/workflows/wishlist-snapshot-renderer.yml@refs/heads/main';
const claims={iss:issuer,aud:audience,repository:'duhrrom11/toolya',repository_id:'1456749014',ref:'refs/heads/main',ref_type:'branch',workflow_ref:workflow,workflow_sha:sha,sha,runner_environment:'github-hosted',event_name:'schedule',iat:now,nbf:now,exp:now+300,run_id:'123',run_attempt:'1'};
test('only specific workflow identity passes',()=>{
 assert.equal(workflowRun(claims,now),'123:1');
 for(const altered of [{repository_id:'1'},{ref:'refs/heads/evil'},{event_name:'pull_request'},{aud:'wrong'},{workflow_sha:'b'.repeat(40)},{exp:now-1},{workflow_ref:'other'},{runner_environment:'self-hosted'}])assert.equal(workflowRun({...claims,...altered},now),'');
});
test('JWT must have valid RSA signature from fixed key set',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256'};
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
 const payload=encode({alg:'RS256',kid:'fixture'})+'.'+encode(claims);
 const token=payload+'.'+sign('RSA-SHA256',Buffer.from(payload),privateKey).toString('base64url');
 assert.equal(await verifyWorkflowToken(token,async()=>[jwk],now),'123:1');
 assert.equal(await verifyWorkflowToken(token,async()=>[],now),'');
 assert.equal(await verifyWorkflowToken(payload+'.'+Buffer.alloc(256).toString('base64url'),async()=>[jwk],now),'');
});
