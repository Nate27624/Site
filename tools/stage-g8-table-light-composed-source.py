"""Offline only. Generate zero-overlap final selected table from exact full64/66.
Never ship or fetch predecessor table plates at runtime.
"""
import hashlib,json,pathlib,subprocess,sys,tempfile,copy,shutil
from PIL import Image
P=pathlib.Path
sha=lambda b:hashlib.sha256(b).hexdigest()
def raw(p):return Image.open(p).convert("RGBA").tobytes()
def group(m):return next(x for x in m["staticMerge"]["groups"] if x["name"]=="table-consolidated-2")
RACK="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
OLD="2b8de19c588235db6b7c07c5fb0048938c26fbd21630926723efa9af71736450"
MAP="3385a2965a16fd751eefeb93563ba3eff0c2399fe4e7dfbb145d3e1418efae73"
LIGHT="f2d228f391664752c0da48e8225993d8dfd3b97333e6eddbc8a9c7787d62bf98"
ROI=(557,465,740,565)
def write_json(m):return (json.dumps(m,separators=(",",":"),ensure_ascii=False)+"\n").encode()
def build(repo,stage):
 rack=repo/"labs/world/art/optional-server-rack/table-consolidated-2.webp"
 assert sha(rack.read_bytes())==RACK
 with tempfile.TemporaryDirectory() as td:
  t=P(td)
  subprocess.run([sys.executable,str(repo/"tools/stage-g8-study-workshop-table.py"),str(repo),str(t/"old")],check=True)
  old=t/"old/test/study-workshop-variant";plate=old/"table-consolidated-2.webp";mp=old/"world.json"
  assert sha(plate.read_bytes())==OLD and sha(mp.read_bytes())==MAP
  light=t/"light.webp";subprocess.run([sys.executable,str(repo/"tools/generate-g8-table-light-clean.py"),str(rack),str(light)],check=True)
  assert sha(light.read_bytes())==LIGHT
  base,prior,coffee=[raw(x) for x in (rack,plate,light)]
  assert len(base)==1793*957*4
  final=bytearray(prior);pc=lc=overlap=0
  for i in range(0,len(base),4):
   a,b,c=base[i:i+4],prior[i:i+4],coffee[i:i+4]
   p=b!=a;l=c!=a;pc+=p;lc+=l;overlap+=p and l
   assert not(p and l),"overlap with original study/workshop edit"
   if l:
    x=(i//4)%1793;y=i//4//1793
    assert ROI[0]<=x<ROI[2] and ROI[1]<=y<ROI[3] and c==bytes(4)
    final[i:i+4]=c
  assert pc==5607+6169 and lc>0 and overlap==0
  for i in range(0,len(base),4):
   a,b,c,d=base[i:i+4],prior[i:i+4],coffee[i:i+4],final[i:i+4]
   assert d==(c if c!=a else b)
  out=stage/"test/study-workshop-variant";out.mkdir(parents=True,exist_ok=False)
  dest=out/"table-consolidated-2.webp";Image.frombytes("RGBA",(1793,957),bytes(final)).save(dest,lossless=True,method=2,exact=True)
  assert raw(dest)==final
  pin=sha(dest.read_bytes());decoded=sha(final)
  m=json.loads(mp.read_bytes());original=copy.deepcopy(m);g=group(m)
  g["sha256"]=pin;g["nativeCoffeeTableLight"]={"sourceCommit":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","captureRun":53242547321,"parentSha256":OLD,"rackParentSha256":RACK,"standaloneSha256":LIGHT,"support":list(ROI),"changed":lc,"overlap":overlap,"decodedSha256":decoded}
  rev=copy.deepcopy(m);rg=group(rev);del rg["nativeCoffeeTableLight"];rg["sha256"]=OLD
  assert rev==original and write_json(rev)==mp.read_bytes()
  mb=write_json(m);(out/"world.json").write_bytes(mb)
  assert (pin,dest.stat().st_size,decoded,sha(mb),len(mb),lc)==("ec6f9428859762dbae427d9f25b25750de8d1fdaadd802b47acb527d92116cce",571782,"dc3ee3385627ae9c9bffdc9ddea2cac4d65ef69c2e1f8420ef54094c4601768c","6fa2cac56ecfff138d78080450cffbe350a1656b089e08f49d810cf72edb766e",135870,7094)
  for path in old.iterdir():
   if path.name not in ("world.json","table-consolidated-2.webp"):
    shutil.copy2(path,out/path.name);assert sha(path.read_bytes())==sha((out/path.name).read_bytes())
  receipt={"plate":{"destination":"test/study-workshop-variant/table-consolidated-2.webp","sha256":pin,"bytes":dest.stat().st_size,"dimensions":[1793,957]},"map":{"destination":"test/study-workshop-variant/world.json","sha256":sha(mb),"bytes":len(mb)},"seal":g["nativeCoffeeTableLight"],"studyChanged":6169,"workshopChanged":5607,"outside":1793*957-pc-lc,"reversedMapBytesExact":True,"hitAndPostFilesUnchanged":True,"selectedTablePaths":[str(dest.relative_to(stage))]}
  print(json.dumps(receipt))
  (stage/"coffee-table-composition-receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
if __name__=="__main__":build(P(sys.argv[1]).resolve(),P(sys.argv[2]).resolve())
