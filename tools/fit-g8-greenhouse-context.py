import pathlib,json,hashlib,zipfile
import numpy as np
from PIL import Image
P=pathlib.Path
for name,hashv,dest in [("glass-fixed.zip","f84a623530d663b3b8017407923be4c0042dd412aea9178e220d905cda678d72","_source"),("exact74.zip","ab8fdb409469009a069ca3702050cab2391dd376d93b0773d6d29addcd8c2c51","_exact")]:
 p=P(name);assert hashlib.sha256(p.read_bytes()).hexdigest()==hashv
 with zipfile.ZipFile(p) as z:
  assert all(not pathlib.Path(n).is_absolute() and ".." not in pathlib.Path(n).parts for n in z.namelist());z.extractall(dest)
src=P("_source")
m=json.loads((src/"manifest.json").read_text())
stage=next(P("_exact").rglob("gear-variant/table-consolidated-2.webp"))
assert hashlib.sha256(stage.read_bytes()).hexdigest()=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
plate=Image.open(stage).convert("RGBA")
sel=plate.crop((1493-159,209-219,1919-159,508-219))
def pm(im):
 a=np.asarray(im.convert("RGBA")).astype(np.float64);a[:,:,:3]*=a[:,:,3:]/255;return a
Q=pm(sel)
base=pm(Image.open(src/"fixed-0.00-actual.png"))
def summarize(v):
 a=np.asarray(v);return {"mean":float(a.mean()) if a.size else 0,"p95":float(np.percentile(a,95)) if a.size else 0,"peak":float(a.max()) if a.size else 0}
rows=[]
for r in m["fixed"]:
 a=r["age"];actual=pm(Image.open(src/f"fixed-{a:.2f}-actual.png"));effect=pm(Image.open(src/f"fixed-{a:.2f}-projected.png"))
 A=effect[:,:,3:]/255
 rows.append((a,actual,A))
# Fit the independently witnessed fixed original compositor response at all
# source ages. Use leave-one-phase-out, with strong-alpha fit weights only.
N=np.zeros_like(base);den=np.zeros_like(base[:,:,:1])
for age,actual,A in rows:
 N+=(actual-base)*A;den+=A*A
coef=np.divide(N,den,out=np.zeros_like(N),where=den>0)
mask=den[:,:,0]>0
print("FIT",json.dumps({"support":int(mask.sum()),"baseSelected":summarize(np.max(np.abs(base-Q),axis=2)[mask]),"maxAlpha":float(np.max([A.max() for _,_,A in rows])),"coefRange":[float(coef.min()),float(coef.max())]}),flush=True)
for age,actual,A in rows:
 others=N-(actual-base)*A;d=den-A*A;k=np.divide(others,d,out=coef.copy(),where=d>1e-6)
 predicted=base+A*k
 support=(A[:,:,0]>0)|(np.max(np.abs(actual-base),axis=2)>0)
 diff=np.max(np.abs(predicted-actual),axis=2)
 print("PHASE",json.dumps({"age":age,"support":int(support.sum()),"error":summarize(diff[support]),"outsideAlpha":int(((A[:,:,0]==0)&(np.max(np.abs(actual-base),axis=2)>0)).sum()),"actualChange":summarize(np.max(np.abs(actual-base),axis=2)[support]),"overlapObserved":int(((A[:,:,0]>0)&(d[:,:,0]>1e-6)).sum())}),flush=True)
# Derive resident effective color using selected exact parent as backdrop.
# No effect pixels outside source support. Validate saturating result against
# original actual local delta instead of copying arbitrary later art.
X=Q[:,:,:3]+coef[:,:,:3];clipped=np.clip(X,0,255)
print("SELECTED",json.dumps({"clamp":summarize(np.max(np.abs(X-clipped),axis=2)[mask]),"alphaFit":summarize(np.abs(coef[:,:,3]-(255-Q[:,:,3]))[mask])}),flush=True)
