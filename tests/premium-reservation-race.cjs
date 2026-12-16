// Offline only. Requires pg and an unprivileged user with initdb/pg_ctl on PATH.
// Always create a temporary password-protected loopback instance, never reuse a database or a connection URL.
const {execFileSync}=require('node:child_process');
const {mkdtempSync,readFileSync,rmSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {Client}=require('pg');
const migration=name=>readFileSync(join(__dirname,'../supabase/migrations',name),'utf8');
const schema=migration('20261113212707_toolya_staging_gift_plans_reservations_locked_rls.sql');
const rpc=migration('20261113214224_toolya_staging_audited_reservation_gift_definer_functions.sql');
const table=schema.match(/create table public\.wishlist_gift_reservations\([^;]+;/i)[0];
const functions=['cancel_wish_reservation','reserve_wish','reservation_status'].map(name=>{
 const start=rpc.indexOf('CREATE OR REPLACE FUNCTION public.wishlist_'+name+'(');
 assert.ok(start>=0);
 const body=rpc.slice(start).split('$function$');
 assert.ok(body.length>=3);
 return body[0]+'$function$'+body[1]+'$function$;';
}).join('\n');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
(async()=>{
 const dir=mkdtempSync('/tmp/toolya-wishes-');
 const data=join(dir,'pg');
 const clients=[];
 const password=require('node:crypto').randomBytes(32).toString('hex');
 const port=require('node:crypto').randomInt(49000,61000);
 const pw=join(dir,'password');
 require('node:fs').writeFileSync(pw,password+'\n',{mode:0o600});
 let started=false;
 try{
  execFileSync('initdb',['-D',data,'-U','fixture','--no-locale','-E','UTF8','--auth=scram-sha-256','--pwfile='+pw]);
  execFileSync('pg_ctl',['-D',data,'-l',join(dir,'log'),'-o',"-c unix_socket_directories='' -h 127.0.0.1 -p "+port,'-w','start']);
  started=true;
  for(let i=1;i<=3;i++){
   const client=new Client({user:'fixture',database:'postgres',host:'127.0.0.1',port,password,ssl:false,statement_timeout:5000});
   await client.connect();clients.push(client);
   await client.query("select set_config('request.jwt.claim.sub',$1,false)",[id(i)]);
  }
  const [owner,a,b]=clients;
  await owner.query(`create schema auth;
   create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub')::uuid$$;
   create table public.wishlist_wishes(id bigint primary key,user_id uuid,visibility text);
   create table public.wishlist_lists(id bigint primary key,user_id uuid,visibility text,archived boolean);
   create table public.wishlist_list_items(list_id bigint,wish_id bigint);
   ${table}
   ${functions}
   insert into auth.users values ('${id(1)}'),('${id(2)}'),('${id(3)}');
   insert into wishlist_wishes values(1,'${id(1)}','public');
   insert into wishlist_lists values(1,'${id(1)}','public',false);
   insert into wishlist_list_items values(1,1);`);
  const scalar=async(c,sql)=>(await c.query('select '+sql+' as v')).rows[0].v;
  const reserve=c=>scalar(c,'wishlist_reserve_wish(1)');
  const cancel=c=>scalar(c,'wishlist_cancel_wish_reservation(1)');
  await assert.rejects(reserve(owner),{code:'42501'});
  await a.query('begin');
  assert.equal(await reserve(a),'reserved_by_you');
  const second=reserve(b);
  // Observe real lock contention before allowing the first transaction to commit.
  let blocked=false;
  try{
   for(let i=0;i<100&&!blocked;i++)
    blocked=(await owner.query('select $1::integer=any(pg_blocking_pids($2::integer)) as held',[a.processID,b.processID])).rows[0].held;
  }finally{await a.query('commit');}
  assert.equal(await second,'already_reserved');
  assert.equal(blocked,true);
  assert.equal(await scalar(owner,'(select count(*)::int from wishlist_gift_reservations)'),1);
  assert.deepEqual((await owner.query('select * from wishlist_reservation_status(array[1]::bigint[])')).rows,[]);
  assert.deepEqual((await b.query('select * from wishlist_reservation_status(array[1]::bigint[])')).rows,
    [{wish_id:'1',reservation_state:'already_reserved'}]);
  assert.equal(await cancel(b),false);
  assert.equal(await cancel(a),true);
  assert.equal(await reserve(b),'reserved_by_you');
  console.log('PASS concurrent reservation, owner redaction, cancellation and reallocation');
 }finally{
  if(!started&&require('node:fs').existsSync(join(dir,'log')))console.error(readFileSync(join(dir,'log'),'utf8'));
  await Promise.allSettled(clients.map(c=>c.end()));
  if(started)execFileSync('pg_ctl',['-D',data,'-m','fast','-w','stop']);
  rmSync(dir,{recursive:true,force:true});
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
