"""Report premultiplied difference distribution; never infer source equality from a bbox."""
import hashlib,zipfile,pathlib,json
from PIL import Image,ImageChops
P=pathlib.Path
assert hashlib.sha256(P("previous.zip").read_bytes()).hexdigest()=="55eb64a9c1a5a1f2dd81d9cdaded21d750a7c266b57950a411fa84606735e619"
zipfile.ZipFile("previous.zip").extractall("_previous")
def q(a,b,mask):
 d=[];count=0
 for x,y,m in zip(a.getdata(),b.getdata(),mask.getdata()):
  if not m:continue
  v=[abs(round(x[i]*x[3]/255)-round(y[i]*y[3]/255)) for i in range(3)]+[abs(x[3]-y[3])]
  d+=v;count+=1
 d.sort()
 return dict(pixels=count,mean=sum(d)/len(d),p95=d[int(.95*len(d))],p99=d[int(.99*len(d))],peak=max(d),above8=sum(x>8 for x in d),above16=sum(x>16 for x in d))
for id in ("layered-dome-lights","layered-observatory-rail"):
 r=lambda n:Image.open(P("_previous")/(id+"-"+n+".png")).convert("RGBA")
 canonical,before,source=r("canonical"),r("before"),r("source-only")
 mask=source.getchannel("A").point(lambda a:255 if a else 0)
 print("DOME_DELTA",json.dumps(dict(id=id,inside=q(canonical,before,mask),outside=q(canonical,before,ImageChops.invert(mask)),phase=q(r("at-0"),r("at-4000"),mask))),flush=True)
