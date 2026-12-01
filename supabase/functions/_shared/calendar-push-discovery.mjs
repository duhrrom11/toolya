// Bounded discovery: persisted cursor per scheduler, never a global first-N scan.
export async function discoverPushBatch(db,readConnected,now,limit=20){
 const {data:cursor,error:ce}=await db.rpc('dashboard_push_scan_cursor');
 if(ce)throw ce;
 let query=db.from('dashboard_push_subscriptions').select('id,user_id,sources,locale').order('id').limit(limit);
 if(cursor)query=query.gt('id',cursor);
 const {data:subs,error}=await query;if(error)throw error;
 let queued=0,failed=0,last=cursor,processed=0;
 for(const sub of subs||[]){
  try{
   const {data:count,error:ownError}=await db.rpc('dashboard_push_enqueue_own',{p_subscription:sub.id});
   if(ownError)throw ownError;queued+=Number(count)||0;
   const events=await readConnected(sub,now);
   for(let i=0;i<events.length;i+=100){
    const {data:n,error:e}=await db.rpc('dashboard_push_enqueue_connected',{p_subscription:sub.id,p_owner:sub.user_id,p_sources:sub.sources||[],p_events:events.slice(i,i+100)});
    if(e)throw e;queued+=Number(n)||0;
   }
  processed++;
  }catch{failed++;}
  last=sub.id;
 }
 const next=(subs||[]).length<limit?null:last;
 const {data:advanced,error:advance}=await db.rpc('dashboard_push_advance_cursor',{p_expected:cursor,p_next:next});
 if(advance)throw advance;
 return {queued,failed,scan_advanced:advanced===true&&processed>0&&failed===0};
}
