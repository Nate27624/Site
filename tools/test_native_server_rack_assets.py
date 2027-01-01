"""Source-only optional rack asset proof. No renderer, browser or downloads."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
import hashlib, json, subprocess
root=Path(__file__).resolve().parent.parent
base=root/"labs/world/art/frozen-c75"
optional=root/"labs/world/art/optional-server-rack"
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
m=json.loads((optional/"manifest.json").read_bytes())
assert m["schema"]=="native-optional-server-rack-source-precursor-v1"
assert m["baseSource"]=="b83d149948a6a8bf8e3c676172063eb4d95ff070"
assert all(m[k] is False for k in ("enabledByDefault","normalRegistryIntegrated","artifactInputs","priorActualQualified","nativeRegistryPhaseQualified","mailTransientOverlapQualified","strictRasterQualified","physicalDeviceVerified","releaseGatePass"))
assert sha((base/"full-world-manifest.json").read_bytes())==m["originalManifestSHA256"]=="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
assert blob((root/"src/rooms/workshop/workshop.js").read_bytes())==m["originalWorkshopBlob"]=="8129c5ca7bff6a0fc8750844b2cd2205aa58efff"
assert blob((root/"src/engine/animation/paint-scheduler.js").read_bytes())==m["originalSchedulerBlob"]=="8134c414eb8caae40b6eb29a5f1296e55a3ad292"
exact={"world.json":("47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879",131934),"table-consolidated-2.webp":("2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c",594260),"server-rack-hit.bin":("0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140",12573)}
assert len(m["assets"])==3 and {x["name"] for x in m["assets"]}==set(exact)
assert {p.name for p in optional.iterdir()}==set(exact)|{"manifest.json"}
for row in m["assets"]:
    p=optional/row["name"];raw=p.read_bytes()
    assert p.is_file() and not p.is_symlink() and row["destination"]=="test/"+row["name"]
    assert (sha(raw),len(raw))==exact[row["name"]]==(row["sha256"],row["bytes"])
    assert blob(raw)==row["gitBlob"]==subprocess.check_output(["git","rev-parse","HEAD:"+str(p.relative_to(root))],cwd=root,text=True).strip()
    if "oldSHA256" in row:assert sha((base/row["name"]).read_bytes())==row["oldSHA256"]
a=Image.open(base/"table-consolidated-2.webp").convert("RGBA")
b=Image.open(optional/"table-consolidated-2.webp").convert("RGBA")
assert a.size==b.size==(1793,957)
assert sha((base/"table-consolidated-2.webp").read_bytes())=="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"
assert sha((base/"world.json").read_bytes())=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
map_=json.loads((optional/"world.json").read_bytes());g=next(x for x in map_["staticMerge"]["groups"] if x["name"]=="table-consolidated-2")
assert g["nativeServerRack"]["support"]==m["support"] and len(m["support"])==12 and m["plateOrigin"]==[159,219]
mask=Image.new("L",a.size);paint=ImageDraw.Draw(mask)
for x,y,r,d in m["support"]:
    l,t=x-159,y-219;u,v=r-159,d-219
    assert 0<=l<u<=a.width and 0<=t<v<=a.height
    paint.rectangle((l,t,u-1,v-1),fill=255)
delta=ImageChops.difference(a,b)
outside=ImageChops.invert(mask)
assert all(ImageChops.multiply(band,outside).getextrema()[1]==0 for band in delta.split())
bands=delta.split();diffmax=ImageChops.lighter(ImageChops.lighter(bands[0],bands[1]),ImageChops.lighter(bands[2],bands[3]))
changed=sum(diffmax.histogram()[1:])
assert changed>0
hit=(optional/"server-rack-hit.bin").read_bytes()
assert set(hit)=={0,1} and sum(hit)==7605
print(json.dumps({"sourceOnly":True,"sourceFiles":3,"rawOutsidePeakRGBA":0,"changedPixels":changed,"supportWindows":12,"allowedHitCells":sum(hit),"newTexturePagesPlanned":0,"historicalDownloads":False,"physicalDeviceVerified":False,"releaseGatePass":False},indent=2))
