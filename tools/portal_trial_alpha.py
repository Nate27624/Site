"""Exact d932 source-alpha proof from an assembled stage; offline only."""
import hashlib,json,math,sys
from pathlib import Path
from PIL import Image
stage=Path(sys.argv[1]);p=stage/"test"
assert hashlib.sha256((p/"world.json").read_bytes()).hexdigest()=="7d1eac3f9d36fb2e21a13e5894d8da8b55d821202c551220f9e23f1cc4c29663"
assert 'realm-asset-set" content="52ebfb90bd7099b67988573db218a8180e5e086f3a940341301cc1eba3d2f091"' in (p/"index.html").read_text()
m=json.loads((p/"world.json").read_text())
box=(417.50666666666666,198.06027397260272,64.50333333333333,138.81643835616438)
l,t,w,h=box
R=(math.floor((l+28)*1.5)-6,math.floor((t+53)*1.5)-6,math.ceil((l+w+28)*1.5)+6,math.ceil((t+h+53)*1.5)+6)
proof=[]
for band,slots in m["painterBands"].items():
 for s in slots:
  if "plate" not in s:continue
  name=s["plate"];_,l,t,r,b=next(x for x in m["layers"] if x[0]==name)
  x=max(l,R[0]);y=max(t,R[1]);u=min(r,R[2]);v=min(b,R[3])
  if u<=x or v<=y:continue
  src=p/(name+".webp")
  a=Image.open(src).convert("RGBA").getchannel("A").crop((x-l,y-t,u-l,v-t));hist=a.histogram()
  n=sum(hist[1:]);solid=hist[255]
  if name=="base-consolidated-0":assert solid==a.width*a.height and (x,y,u,v)==R
  elif name not in ("house-3","sofa-0"):assert n==0,(name,n)
  proof.append({"band":band,"id":name,"nonzero":n,"opaque":solid,"partial":n-solid,
                "sha256":hashlib.sha256(src.read_bytes()).hexdigest()})
print(json.dumps({"sourceROI":R,"sourceProof":proof,"physicalDeviceVerified":False},indent=2))
