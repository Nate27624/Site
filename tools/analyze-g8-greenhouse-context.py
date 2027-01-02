import pathlib,json,hashlib,zipfile
from PIL import Image
P=pathlib.Path
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(P("glass-context.zip"))=="43bfa479f50df22107a379826911689477125c478e4a3a6dc058aa42d94dd1b7"
assert sha(P("exact74.zip"))=="ab8fdb409469009a069ca3702050cab2391dd376d93b0773d6d29addcd8c2c51"
for nm,dest in [("glass-context.zip","_source"),("exact74.zip","_exact")]:
 with zipfile.ZipFile(nm) as z:
  assert all(not pathlib.Path(n).is_absolute() and ".." not in pathlib.Path(n).parts for n in z.namelist())
  z.extractall(dest)
src=P("_source")
m=json.loads((src/"manifest.json").read_text())
print("MANIFEST",m["registration"],flush=True)
stage=next(P("_exact").rglob("gear-variant/table-consolidated-2.webp"))
assert sha(stage)=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
plate=Image.open(stage).convert("RGBA")
box=(1493-159,209-219,1919-159,508-219)
sel=plate.crop(box)
def premul(x):return [x[k]*x[3]/255 for k in range(3)]+[x[3]]
def err(a,b):return max(abs(x-y) for x,y in zip(a,b))
def summary(v):
 v=sorted(v)
 return [round(sum(v)/len(v),3),round(v[int(.95*(len(v)-1))],3),round(v[-1],3)]
for delay in [180,350,520,700,900]:
 data={n:list(Image.open(src/f"context-{delay}-{n}.png").convert("RGBA").getdata()) for n in ["active","base","effect","post"]}
 rows=list(zip(*(data[n] for n in ["active","base","effect","post"]),sel.getdata()))
 errors={k:[] for k in ["post-aware","plain","delta","base-vs-selected","alpha-predicted","actual-effect-alpha","opaque-post-change"]}
 worst=[]
 for i,(ac,ba,ef,po,se) in enumerate(rows):
  if not ef[3]:continue
  A=ef[3]/255;P=po[3]/255;B=premul(ba);R=premul(ac)
  pred=[A*(po[k]*P+ef[k]*(1-P))+(1-A)*B[k] for k in range(3)]+[255*A+(1-A)*B[3]]
  plain=[A*ef[k]+(1-A)*B[k] for k in range(3)]+[255*A+(1-A)*B[3]]
  e=err(R,pred);errors["post-aware"].append(e);errors["plain"].append(err(R,plain));errors["delta"].append(err(R,B));errors["base-vs-selected"].append(err(B,premul(se)));errors["alpha-predicted"].append(abs(R[3]-pred[3]));errors["actual-effect-alpha"].append(ef[3])
  if po[3]>=250:errors["opaque-post-change"].append(err(R,B))
  worst.append((e,i,ac,ba,ef,po,se))
 print("ANALYSIS",json.dumps({"delay":delay,"stats":{k:summary(v) for k,v in errors.items() if v},"worst":sorted(worst,reverse=True)[:4]}),flush=True)
