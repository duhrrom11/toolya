import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function handler(path,name,context){
 const html=readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 const start=html.indexOf('async function '+name+'(');
 const end=html.indexOf('\n        }',start);
 assert.ok(start>=0&&end>start);
 return runInNewContext('('+html.slice(start,end+10)+')',context);
}
for(const path of ['index.html','en/index.html']){
 for(const [name,method] of [['registerUser','signUp'],['loginUser','signInWithPassword'],['logoutUser','signOut']]){
  test(path+' '+name+' hides rejected and thrown provider details',async()=>{
   for(const throws of [false,true])for(const changed of [false,true]){
    const fields={loginEmail:{value:'local@example.invalid',checkValidity:()=>true},loginPassword:{value:'example-pass'},loginMessage:{},loginSubmit:{}};
    const alerts=[];
    const auth={[method]:async()=>{
     if(changed)fields.loginPassword.value='next-pass';
     const error=new Error('PRIVATE_FIXTURE');
     if(throws)throw error;
     return {error};
    }};
    await handler(path,name,{window:{supabaseClient:{auth}},document:{getElementById:id=>fields[id]},alert:m=>alerts.push(m),setTimeout,clearTimeout})();
    const message=alerts[0]||fields.loginMessage.textContent;
    assert.ok(message);
    assert.doesNotMatch(message,/PRIVATE_FIXTURE/);
    assert.match(message,path==='index.html'?/fehlgeschlagen|nicht erreichbar/:/failed|unavailable/);
    if(method!=='signOut')assert.equal(fields.loginPassword.value,changed?'next-pass':'');
   }
  });
 }
}
for(const tool of ['budget','car','meters','moving','pet-health']){
 test(tool+' shows sign-out only for signed-in accounts',async()=>{
  const path='tools/'+tool+'/index.html';
  assert.match(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),/id="accountSignOut" hidden/);
  const fields={accountSignOut:{hidden:true},userInfo:{},cloudStatus:{}};
  let user;
  const auth={getUser:async()=>({data:{user}})};
  const update=handler(path,'updateUserDisplay',{window:{supabaseClient:{auth}},document:{getElementById:id=>fields[id]},userDisplayRequest:0});
  for(user of [null,{id:'fixture',email:'local@example.invalid'},{is_anonymous:true},null]){
   await update();
   assert.equal(fields.accountSignOut.hidden,!user||!!user.is_anonymous);
  }
 });
}
