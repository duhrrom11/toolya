async function encodePhoto(image,width,height){
 if(!width||!height)throw Error('image');
 const scale=Math.min(1,1600/Math.max(width,height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(width*scale));
 canvas.height=Math.max(1,Math.round(height*scale));
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('canvas');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(image,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.9));
 if(!blob||blob.size>5000000)throw Error('image');
 return blob;
}

// Decode and re-encode locally to remove the original filename and metadata.
export async function preparePlantPhoto(file){
 if(!file||!['image/jpeg','image/png'].includes(file.type)||file.size<=0||file.size>5000000)throw Error('image');
 const bitmap=await createImageBitmap(file);
 try{return await encodePhoto(bitmap,bitmap.width,bitmap.height);}
 finally{bitmap.close();}
}

export function capturePlantPhoto(video){
 return encodePhoto(video,video.videoWidth,video.videoHeight);
}
