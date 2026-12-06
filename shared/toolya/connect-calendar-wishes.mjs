import {validDay} from './connect-due-sources.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function projectWishOccasions(rows,uid){
 if(!uid)return [];
 return (rows||[]).filter(r=>r?.user_id===uid&&uuid.test(r.id)&&validDay(r.occasion_date)&&typeof r.title==='string'&&r.title.trim()).map(r=>({
 id:'wish-occasion:'+r.id,date:r.occasion_date,titleDe:'Anlass · '+r.title.trim().slice(0,160),titleEn:'Occasion · '+r.title.trim().slice(0,160),sourceDe:'Geschenkeplaner',sourceEn:'Gift planner',done:false,repeatYearly:r.repeats_yearly===true,url:'/tools/wishes/occasions.html'
 }));
}
export async function readWishOccasions(client,uid){
 const checked=async()=>{const {data,error}=await client.auth.getUser();if(error||!data?.user?.id||data.user.is_anonymous||data.user.id!==uid)throw Error('Account changed');};
 await checked();
 const {data,error}=await client.from('wishlist_occasions').select('id,user_id,title,occasion_date,repeats_yearly').eq('user_id',uid).order('id',{ascending:true}).limit(1000);
 await checked();if(error)throw error;
 return {events:projectWishOccasions(data,uid),partial:(data||[]).length===1000};
}
