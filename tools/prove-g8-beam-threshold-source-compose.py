"""Independent exact beam-clean / native threshold cel composability source gate."""
import hashlib,json,pathlib,sys
from PIL import Image,ImageChops
P=pathlib.Path
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def support(a,b):
 d=ImageChops.difference(a,b)
 m=d.getchannel("R")
 for k in "GBA":m=ImageChops.lighter(m,d.getchannel(k))
 w=a.width
 return {(i%w,i//w) for i,v in enumerate(m.getdata()) if v},m.getbbox()
def rect_support(rect,guard=0):
 l,t,r,b=rect;return {(x,y) for y in range(max(0,t-guard),min(650,b+guard)) for x in range(max(0,l-guard),min(956,r+guard))}
def dist(point,rect):
 x,y=point;l,t,r,b=rect
 return max(0,l-x,x-(r-1),t-y,y-(b-1))
beam,threshold,clean,out=map(P,sys.argv[1:]);out.mkdir()
canonical=beam/"labs/world/art/frozen-c75/house-3.webp";assert sha(canonical)=="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"
assert sha(threshold/"labs/world/art/frozen-c75/house-3.webp")==sha(canonical)
assert sha(clean)=="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed"
old=Image.open(canonical).convert("RGBA");beamclean=Image.open(clean).convert("RGBA");assert old.size==beamclean.size==(956,650)
bd,bb=support(old,beamclean);assert bd
beammeta=json.loads((beam/"labs/world/art/optional-star-beam/manifest.json").read_text());beamrect=tuple(beammeta["clean"]["rect"]);assert bd<=rect_support(beamrect)
root=threshold/"labs/world/art/optional-portal-threshold-cels";cert=json.loads((root/"threshold-cels.json").read_text())
assert cert["nativeArtifactSHA256"]=="38d022a56286bff7d867cce7ffe50374cb7d0898f42114dd5d27dda2f18ef1d5" and cert["frames"]==37 and cert["pass"]
assert [q["sourceRect"] for q in cert["assets"]]==[[377,277,409,308],[400,321,558,405]]
sheets=[]
for q in cert["assets"]:
 p=root/q["name"];assert sha(p)==q["sha256"] and p.stat().st_size==q["bytes"];a=Image.open(p).convert("RGBA");assert list(a.size)==q["dimensions"];sheets.append(a)
rects=[tuple(q["sourceRect"]) for q in cert["assets"]];guards=[rect_support(r,8) for r in rects];merged=(min(r[0] for r in rects),min(r[1] for r in rects),max(r[2] for r in rects),max(r[3] for r in rects))
report={"scope":"exact original source-pixel composition only; no browser runtime or physical performance","canonicalSHA256":sha(canonical),"beamCleanSHA256":sha(clean),"beamChangedPixels":len(bd),"beamChangedBounds":bb,"beamPatchRect":beamrect,"thresholdRects":rects,"guardSourcePixels":8,"beamOverlapPerGrownRect":[len(bd&g) for g in guards],"beamOverlapMergedGrownRect":len(bd&rect_support(merged,8)),"minimumChebyshevDistanceToThresholdRect":[min(dist(p,r) for p in bd) for r in rects],"phases":[],"pass":False}
union=set()
for i in range(37):
 fromCanonical=old.copy();fromBeam=beamclean.copy()
 for q,sheet in zip(cert["assets"],sheets):
  l,t,r,b=q["sourceRect"];w,h=q["celSize"];x=i%8*w;y=i//8*h;cel=sheet.crop((x,y,x+w,y+h))
  fromCanonical.paste(cel,(l,t));fromBeam.paste(cel,(l,t))
 td,tb=support(old,fromCanonical);union|=td
 assert not(td&bd),("changed source overlap",i)
 mergedA=fromCanonical.copy();mergedA.paste(beamclean.crop(beamrect),beamrect[:2])
 cd,cb=support(fromBeam,mergedA)
 assert not cd,("order-dependent source composition",i,len(cd),cb)
 assert support(beamclean,fromBeam)[0]==td
 report["phases"].append({"halfPhase":i,"changedPixels":len(td),"beamOverlap":len(td&bd),"compositionMismatch":len(cd)})
 if i==36:fromBeam.save(out/"beam-clean-plus-threshold-peak.png")
report["thresholdUnionPixels"]=len(union);report["unrelatedPixelsUnchanged"]=956*650-len(bd|union)
report["pass"]=not any(report["beamOverlapPerGrownRect"]) and report["beamOverlapMergedGrownRect"]==0 and len(report["phases"])==37 and all(q["beamOverlap"]==q["compositionMismatch"]==0 for q in report["phases"]) and report["phases"][0]["changedPixels"]==0
(out/"report.json").write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2));assert report["pass"]
