"""Compose the two separately verified clean table plates over the pinned rack.
Source-only qualification. Produces no public/production files.
Run: python tools/stage-g8-study-workshop-table.py REPO STAGE
"""
import hashlib,json,pathlib,sys,subprocess,copy,shutil,tempfile
from PIL import Image
P=pathlib.Path
sha=lambda b:hashlib.sha256(b).hexdigest()
read=lambda p:json.loads(p.read_text())
RACK="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
RACK_MAP="47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879"
WORKSHOP="7f7156fd2b262a6fdb94b1f9ed2ae75976d51c97d783849050c4fba4731e2ba7"
WORKSHOP_MAP="8e7dc314d7fa114206232121e304c5dddec3236b553c9c253c6166444d932e96"
STUDY="0175ddc75687ef1499a4052f54c63860fe11fbdef8e15fd8be2b3c6f63841682"
STUDY_SRC="85b15169e8890fe03782565399982f7868b2cb7f6693944fbb46c876e5318db6"
COMBINED="2b8de19c588235db6b7c07c5fb0048938c26fbd21630926723efa9af71736450"
COMBINED_RAW="7a94b39116f9e90debf97376f6cef77bb1976ba7bc6c5da3e9cc339a1c632fcf"
MAP_PIN="3385a2965a16fd751eefeb93563ba3eff0c2399fe4e7dfbb145d3e1418efae73"
MAP_BYTES=135368
STUDY_BOX=[893,251,114.984375,64.984375]
STUDY_RECT=[1228,262,1352,335]
STUDY_ROW={"id":"layered-study-books","band":"table","z":710,"order":110,"box":STUDY_BOX,"visible":True,"originallyHidden":False,"axisAligned":True,"nativeSmallMotion":"study-books"}
STUDY_META={"native":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","box":STUDY_BOX,"size":[115,65],"source":[1127,316,133,79],"sourceCrop":[1125,314,137,83],"sourceSha256":STUDY_SRC,"sourceBytes":33144,"cleanPlateSha256":STUDY,"parentPlateSha256":RACK,"cleanPlateRect":STUDY_RECT,"nativeCaptureRun":53240242369,"affectedPixels":6169}
STUDY_GROUP={"parentSha256":RACK,"support":STUDY_RECT,"affectedPixels":6169}
def group(m):
 rows=[x for x in m["staticMerge"]["groups"] if x["name"]=="table-consolidated-2"];assert len(rows)==1
 return rows[0]
def study_map(rack):
 m=copy.deepcopy(rack);g=group(m);assert g["sha256"]==RACK
 assert [x for x in m["captureMembers"] if x["id"]=="layered-study-books"]==[{"id":"layered-study-books","z":710,"order":110,"originalBand":"table","capture":"table-1"}]
 assert m["painterBands"]["table"][1:4]==[{"plate":"table-consolidated-2"},{"effect":"server-rack"},{"effect":"lab-puppy"}]
 assert "study-books" not in m["boxes"] and "studyBooksMotion" not in m
 m["studyBooksMotion"]=STUDY_META;m["boxes"]["study-books"]=STUDY_BOX;m["painterBands"]["table"].insert(2,{"effect":"study-books"});g["sha256"]=STUDY;g["nativeStudyBooks"]=STUDY_GROUP;m["effectSources"].append(STUDY_ROW)
 return m
def compose_map(rack,workshop):
 assert group(rack)["sha256"]==RACK and group(workshop)["sha256"]==WORKSHOP
 study=study_map(rack);m=copy.deepcopy(workshop)
 assert m["painterBands"]["table"][1:6]==[{"plate":"table-consolidated-2"},{"effect":"server-rack"},{"effect":"lab-displays"},{"effect":"lab-scope"},{"effect":"lab-puppy"}]
 assert not set(study["boxes"]).difference(rack["boxes"]).intersection(set(workshop["boxes"]).difference(rack["boxes"]))
 m["studyBooksMotion"]=study["studyBooksMotion"];m["boxes"]["study-books"]=study["boxes"]["study-books"];m["painterBands"]["table"].insert(2,{"effect":"study-books"});m["effectSources"].append(STUDY_ROW)
 g=group(m);g["sha256"]=COMBINED;g["nativeStudyBooks"]=STUDY_GROUP
 g["nativeComposedTable"]={"parentSha256":RACK,"workshopPlateSha256":WORKSHOP,"studyPlateSha256":STUDY,"workshopChanged":5607,"studyChanged":6169,"overlap":0,"decodedSha256":COMBINED_RAW}
 # Reverse just study additions and combined seal; original workshop remains exact.
 r=copy.deepcopy(m);del r["studyBooksMotion"];del r["boxes"]["study-books"];r["painterBands"]["table"].remove({"effect":"study-books"});r["effectSources"].remove(STUDY_ROW);g=group(r);g["sha256"]=WORKSHOP;del g["nativeStudyBooks"];del g["nativeComposedTable"];assert r==workshop
 # Reverse just workshop additions and combined seal; original study remains exact.
 r=copy.deepcopy(m);del r["workshopDisplayScopeMotion"]
 for k in ("lab-displays","lab-scope"):
  del r["boxes"][k];r["painterBands"]["table"].remove({"effect":k});rows=[x for x in r["effectSources"] if x.get("nativeSmallMotion")==k];assert len(rows)==1;r["effectSources"].remove(rows[0])
 g=group(r);g["sha256"]=STUDY;del g["nativeWorkshopDisplayScope"];del g["nativeComposedTable"];assert r==study
 return m
def build(repo,stage):
 rackroot=repo/"labs/world/art/optional-server-rack";rackplate=rackroot/"table-consolidated-2.webp"
 assert sha(rackplate.read_bytes())==RACK and sha((rackroot/"world.json").read_bytes())==RACK_MAP
 out=stage/"test/study-workshop-variant";out.mkdir(parents=True,exist_ok=False)
 with tempfile.TemporaryDirectory() as td:
  t=P(td);subprocess.run([sys.executable,str(repo/"tools/stage-g8-workshop-display-scope-assets.py"),str(repo),str(t)],check=True);subprocess.run([sys.executable,str(repo/"tools/build-study-books-variant.py"),str(repo),str(t/"test/study-variant")],check=True)
  w=t/"test/workshop-variant";s=t/"test/study-variant"
  assert sha((w/"world.json").read_bytes())==WORKSHOP_MAP and sha((w/"table-consolidated-2.webp").read_bytes())==WORKSHOP and sha((s/"table-consolidated-2.webp").read_bytes())==STUDY
  imgs=[Image.open(p).convert("RGBA") for p in (rackplate,w/"table-consolidated-2.webp",s/"table-consolidated-2.webp")]
  assert all(x.size==(1793,957) for x in imgs);base,work,study=[x.tobytes() for x in imgs]
  both=bytearray(base);wc=sc=overlap=0
  for i in range(0,len(base),4):
   a,b,c=base[i:i+4],work[i:i+4],study[i:i+4];wd=b!=a;sd=c!=a
   wc+=wd;sc+=sd;overlap+=wd and sd
   assert not (wd and sd),"overlapping decoded edits"
   if wd:both[i:i+4]=b
   elif sd:both[i:i+4]=c
  assert (wc,sc,overlap)==(5607,6169,0) and sha(both)==COMBINED_RAW
  for i in range(0,len(base),4):
   a,b,c,d=base[i:i+4],work[i:i+4],study[i:i+4],both[i:i+4]
   assert d==(b if b!=a else c if c!=a else a)
  plate=out/"table-consolidated-2.webp";Image.frombytes("RGBA",imgs[0].size,bytes(both)).save(plate,lossless=True,method=2,exact=True)
  assert sha(plate.read_bytes())==COMBINED and plate.stat().st_size==584448 and Image.open(plate).convert("RGBA").tobytes()==both
  rack=read(rackroot/"world.json");workshop=read(w/"world.json");m=compose_map(rack,workshop)
  mb=(json.dumps(m,separators=(",",":"),ensure_ascii=False)+"\n").encode()
  assert sha(mb)==MAP_PIN and len(mb)==MAP_BYTES
  (out/"world.json").write_bytes(mb)
  for k in ("lab-displays","lab-scope"):
   row=next(r for r in m["workshopDisplayScopeMotion"]["rows"] if r["id"]==k)
   for kind,name in (("hit",k+"-hit.bin"),("post",k+"-post.rgba")):
    b=(w/name).read_bytes();assert len(b)==row[kind]["bytes"] and sha(b)==row[kind]["sha256"];(out/name).write_bytes(b)
  b=(s/"study-source.png").read_bytes();assert len(b)==33144 and sha(b)==STUDY_SRC;(out/"study-source.png").write_bytes(b)
  receipt={"plate":{"bytes":plate.stat().st_size,"sha256":sha(plate.read_bytes()),"decodedSHA256":sha(both),"changed":{"workshop":wc,"study":sc,"overlap":overlap,"outside":1793*957-wc-sc}},"map":{"bytes":len(mb),"sha256":sha(mb)},"selectedTable":m["painterBands"]["table"],"files":{p.name:{"bytes":p.stat().st_size,"sha256":sha(p.read_bytes())} for p in sorted(out.iterdir())}}
  print(json.dumps(receipt,indent=2))
if __name__=="__main__":build(P(sys.argv[1]).resolve(),P(sys.argv[2]).resolve())
