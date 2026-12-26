/** Public totals only. Who follows whom is readable just by the two accounts involved. */
export async function followCounts(db,ids){
 if(!ids.length)return new Map();
 let result;try{result=await db.rpc('wishlist_follow_counts',{p_profile_ids:ids.slice(0,100)})}catch{return null}
 if(result.error)return null;
 return new Map((result.data||[]).map(row=>[row.profile_id,{followers:Number(row.followers),following:Number(row.following)}]));
}
