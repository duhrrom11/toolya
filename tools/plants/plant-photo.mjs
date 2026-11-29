// Decode and re-encode locally: removes original filename and embedded metadata.
export async function preparePlantPhoto(file){
 if(!file||!['image/jpeg','image/png'].includes(file.type)||file.size<=0||file.size>5000000)throw Error('image');
 const bitmap=await createImageBitmap(file);
 try{
 const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.9));if(!blob||blob.size>5000000)throw Error('image');return blob;
 }finally{bitmap.close();}
}
