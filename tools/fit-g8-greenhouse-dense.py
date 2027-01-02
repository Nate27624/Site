import pathlib,json,hashlib,zipfile,base64
import numpy as np
from PIL import Image
P=pathlib.Path
for name,hashv,dest in [("glass-dense.zip","0673a06089aeb751c744ba3904643ec353afd12b2063441cb2c550cc25ee9484","_source"),("exact74.zip","ab8fdb409469009a069ca3702050cab2391dd376d93b0773d6d29addcd8c2c51","_exact")]:
 p=P(name);assert hashlib.sha256(p.read_bytes()).hexdigest()==hashv
 with zipfile.ZipFile(p) as z:
  assert all(not pathlib.Path(n).is_absolute() and ".." not in pathlib.Path(n).parts for n in z.namelist());z.extractall(dest)
src=P("_source");out=P("_glass");out.mkdir()
m=json.loads((src/"manifest.json").read_text());assert len(m["fixed"])==97
stage=next(P("_exact").rglob("gear-variant/table-consolidated-2.webp"))
assert hashlib.sha256(stage.read_bytes()).hexdigest()=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
plate=Image.open(stage).convert("RGBA");sel=plate.crop((1493-159,209-219,1919-159,508-219))
def pm(im):
 a=np.asarray(im.convert("RGBA")).astype(np.float64);a[:,:,:3]*=a[:,:,3:]/255;return a
Q=pm(sel);base=pm(Image.open(src/"fixed-0.0000-actual.png"))
def summarize(v):
 a=np.asarray(v);return {"mean":float(a.mean()) if a.size else 0,"p95":float(np.percentile(a,95)) if a.size else 0,"peak":float(a.max()) if a.size else 0}
rows=[]
for i,r in enumerate(m["fixed"]):
 a=r["age"];actual=pm(Image.open(src/f"fixed-{a:.4f}-actual.png"));effect=pm(Image.open(src/f"fixed-{a:.4f}-projected.png"))
 A=effect[:,:,3:]/255
 rows.append((i,a,actual,A))
def fit(rows):
 N=np.zeros_like(base);den=np.zeros_like(base[:,:,:1])
 for i,age,actual,A in rows:
  N+=(actual-base)*A;den+=A*A
 return np.divide(N,den,out=np.zeros_like(N),where=den>0),den
k,d=fit(rows[::2]);allk,allD=fit(rows)
mask=allD[:,:,0]>0;print("FIT",json.dumps({"support":int(mask.sum()),"baseSelected":summarize(np.max(np.abs(base-Q),axis=2)[mask]),"maxAlpha":float(np.max([A.max() for _,_,_,A in rows]))}),flush=True)
tests=[]
for i,age,actual,A in rows[1::2]:
 predicted=base+A*k
 support=(A[:,:,0]>0)|(np.max(np.abs(actual-base),axis=2)>0)
 diff=np.max(np.abs(predicted-actual),axis=2)
 test={"age":age,"support":int(support.sum()),"error":summarize(diff[support]),"outsideAlpha":int(((A[:,:,0]==0)&(np.max(np.abs(actual-base),axis=2)>0)).sum()),"missingTrain":int((support&(d[:,:,0]<=1e-6)).sum())}
 tests.append(test)
 print("HOLDOUT",json.dumps(test),flush=True)
assert max(t["error"]["mean"] for t in tests)<=1.5 and max(t["error"]["p95"] for t in tests)<=6 and sum(t["outsideAlpha"] for t in tests)==0,tests
X=Q[:,:,:3]+allk[:,:,:3];clip=np.rint(np.clip(X,0,255)).astype(np.uint8)
# Transparent projected plate's premultiplied alpha response remains source
# over at exact source coverage, not a hidden replacement of selected art.
errs=[]
for i,age,actual,A in rows[1::2]:
 support=(A[:,:,0]>0)|(np.max(np.abs(actual-base),axis=2)>0)
 held=base.copy();held[:,:,:3]+=A*(clip-Q[:,:,:3]);held[:,:,3:]+=A*(255-Q[:,:,3:])
 e=np.max(np.abs(held-actual),axis=2);errs.append(summarize(e[support]))
print("SELECTED",json.dumps({"clamp":summarize(np.max(np.abs(X-clip),axis=2)[mask]),"effectiveResponse":{"maxMean":max(x["mean"] for x in errs),"maxP95":max(x["p95"] for x in errs),"peak":max(x["peak"] for x in errs)}}),flush=True)
assert max(x["mean"] for x in errs)<=1.5 and max(x["p95"] for x in errs)<=6
Image.fromarray(clip,"RGB").save(out/"foreground-color.png",optimize=True)
hit=np.asarray(Image.open(src/"glass-hit.png").convert("L"))>0;assert hit.shape==(196,281)
(out/"glass-hit.bin").write_bytes(np.packbits(hit.reshape(-1),bitorder="little").tobytes())
for p in out.iterdir():
 b=p.read_bytes();print("ASSET",p.name,len(b),hashlib.sha256(b).hexdigest(),base64.b64encode(b).decode(),flush=True)
