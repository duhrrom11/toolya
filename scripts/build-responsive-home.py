"""Generate isolated responsive public image candidates; never overwrite originals."""
import pathlib,sys,hashlib,json,io,math,base64
from PIL import Image,ImageChops,ImageStat
root=pathlib.Path(sys.argv[1]).resolve()
assert root!=pathlib.Path.cwd() and (root/'.toolya-perf-candidate').is_file()
results=[]
for name,source,widths in [
 ('hero','assets/toolya/home/hero-adventure-20261130.webp',[480,720,957]),
 ('inside','assets/toolya/inside/romi-toolya-toolina.webp',[320,480,640,960])
]:
 raw=(root/source).read_bytes()
 with Image.open(io.BytesIO(raw)) as im:
  original=im.convert('RGB')
 for width in widths:
  if width>original.width:continue
  height=round(original.height*width/original.width)
  resized=original.resize((width,height),Image.Resampling.LANCZOS)
  for quality in [78,82,86,90,94]:
   buf=io.BytesIO()
   resized.save(buf,'WEBP',quality=quality,method=6)
   data=buf.getvalue()
   with Image.open(io.BytesIO(data)) as check:
    mse=sum(x*x for x in ImageStat.Stat(ImageChops.difference(resized,check.convert('RGB'))).rms)/3
   psnr=99 if mse==0 else 10*math.log10(255**2/mse)
   if psnr>=35:break
  assert psnr>=35,(name,width,psnr)
  digest=hashlib.sha256(data).hexdigest()
  dest=f'assets/toolya/optimized/home-{name}-{width}.{digest}.webp'
  (root/dest).parent.mkdir(parents=True,exist_ok=True)
  (root/dest).write_bytes(data)
  results.append(dict(name=name,source=source,sourceSHA256=hashlib.sha256(raw).hexdigest(),sourceBytes=len(raw),path=dest,width=width,height=height,bytes=len(data),sha256=digest,psnr=round(psnr,2)))
  assert (root/source).read_bytes()==raw
print('RESPONSIVE_MANIFEST '+json.dumps(results,separators=(',',':')))
# Emit base64 in bounded lines so connector clients can promote exact tested bytes.
for item in results:
 data=base64.b64encode((root/item['path']).read_bytes()).decode('ascii')
 for i in range(0,len(data),4096):
  print('RESPONSIVE_BLOB',item['sha256'],i//4096,data[i:i+4096])
