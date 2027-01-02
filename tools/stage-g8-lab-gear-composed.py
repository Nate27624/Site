"""Source-only gear table composition on exact selected coffee predecessor."""
import hashlib,json,pathlib,sys,shutil,zlib
from PIL import Image,ImageChops
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
capture,selected,rack,out=map(P,sys.argv[1:]);out.mkdir()
pins=json.loads("{\"gear-clean.png\":{\"sha256\":\"c749c3575f09c01892c886afcf32f1acc5f173af42f1410c7d0b4456d8a2c426\",\"bytes\":17864},\"gear-post.png\":{\"sha256\":\"96e8c3f6455a333d953819935d724f57e56ed51106def376dcfb76683360b53a\",\"bytes\":143},\"gear-rest-actor.png\":{\"sha256\":\"2c7ce568ba2b2755195da18e4d4a02937fdfb52fe7dab6fd7a9c4350189c5fd4\",\"bytes\":18149},\"gear-rest-on.png\":{\"sha256\":\"fffb639d96afbc9be5d07444526bfc3eda814849016cd5513fa1225d9839b7e8\",\"bytes\":27375},\"gear-frozen-rest.png\":{\"sha256\":\"34d54b94bd735ac359abd0f38ac0077c77aaf2eebf7699fbb1e6652365b2718a\",\"bytes\":27372},\"gear-removal-mask.png\":{\"sha256\":\"830efffc09862f50be85c0aefd5ca34d4a1d081a7d704b635fcd1c7dfe8b0d23\",\"bytes\":512},\"gear-original-effect.png\":{\"sha256\":\"8842fdd5046ccd46f4ec864a9f7fcad02c23b54483f7d9a20685e668b5196b9f\",\"bytes\":8753},\"gear-part.png\":{\"sha256\":\"a3d8dfb2629ef9fe60bf2f26128d8636a8a92b8e8d484140c57a5b5735db9f75\",\"bytes\":14768},\"gear-front.png\":{\"sha256\":\"5753dff5bfe0b7dcd98439635d5e8a0d1d63b649f6fac517c5143540bb90d8a2\",\"bytes\":2622},\"gear-cels.webp\":{\"sha256\":\"0783a9617e4a608d74cc50a15da9fbaee9c1789aa6b86e014cf3a98a92a92fb7\",\"bytes\":986922},\"gear-hit.zlib\":{\"sha256\":\"889c630838bcc532bc5c810b4ef58c88f8eb1b43798db39cc9ca43fb0fe7efc3\",\"bytes\":9058},\"lab-planter-alpha.bin\":{\"sha256\":\"76749a0164e6e18e175c733105b1ed08f45c12a31974cb1b0ba2c3e1ff6d0cd9\",\"bytes\":2744}}")
proof=json.loads((capture/"capture-proof.json").read_text());assert proof["pass"] and proof["rows"][0]["actualChanged"]==6523 and proof["cels"]["count"]==136
for name in ('gear-clean.png','gear-removal-mask.png','gear-frozen-rest.png','gear-cels.webp','gear-hit.zlib','lab-planter-alpha.bin'):
 pin=pins[name]
 b=(capture/name).read_bytes();assert len(b)==pin["bytes"] and sha(b)==pin["sha256"],name
parentPlate=(selected/"table-consolidated-2.webp").read_bytes();parentMap=(selected/"world.json").read_bytes()
assert sha(parentPlate)=="ec6f9428859762dbae427d9f25b25750de8d1fdaadd802b47acb527d92116cce" and sha(parentMap)=="6fa2cac56ecfff138d78080450cffbe350a1656b089e08f49d810cf72edb766e"
assert sha(rack.read_bytes())=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
a=Image.open(selected/"table-consolidated-2.webp").convert("RGBA");r=Image.open(rack).convert("RGBA")
roi=(1511,674,1621,820);crop=a.crop(roi);mask=Image.open(capture/"gear-removal-mask.png").convert("L");clean=Image.open(capture/"gear-clean.png").convert("RGBA")
assert crop.tobytes()==Image.open(capture/"gear-frozen-rest.png").convert("RGBA").tobytes()
assert crop.tobytes()==r.crop(roi).tobytes(),"three-scope overlap"
assert clean.size==mask.size==crop.size
delta=ImageChops.difference(crop,clean);outside=ImageChops.invert(mask)
assert max(v for b in delta.split() for v in ImageChops.multiply(b,outside).getextrema())==0
z=a.copy();z.paste(clean,roi[:2]);rawA=a.tobytes();rawR=r.tobytes();rawZ=z.tobytes()
changed=prior=0
for i in range(0,len(rawA),4):
 da=rawA[i:i+4]!=rawZ[i:i+4];dr=rawA[i:i+4]!=rawR[i:i+4]
 assert not (da and dr),"changed source pixels overlap preceding composed support"
 changed+=da;prior+=dr
assert changed==6523
cab=(1616,516,1672,576)
cb1=a.crop(cab).tobytes();cb2=z.crop(cab).tobytes();assert len(cb1)==13440 and cb1==cb2,"Original lab cabinet crop altered"
print("CABINET_CROP_IDENTICAL",sha(cb1),len(cb1),flush=True)
f=out/"table-consolidated-2.webp";z.save(f,format="WEBP",lossless=True,exact=True,method=2);assert Image.open(f).convert("RGBA").tobytes()==rawZ
plate={"destination":"test/gear-variant/table-consolidated-2.webp","bytes":f.stat().st_size,"sha256":sha(f.read_bytes()),"decodedSha256":sha(rawZ)}
m=json.loads(parentMap);g=next(x for x in m["staticMerge"]["groups"] if x["name"]=="table-consolidated-2");assert g["sha256"]==sha(parentPlate)
assert "lab-gear" not in m["boxes"] and not m.get("labGearMotion")
b=proof["rows"][0]["native"]["box"];m["boxes"]["lab-gear"]=b
slots=m["painterBands"]["table"];i=slots.index({"effect":"lab-scope"});assert slots[i+1]=={"effect":"lab-puppy"}
slots.insert(i+1,{"effect":"lab-gear"})
m["effectSources"].append({"id":"layered-lab-gear","band":"table","z":1050,"order":158,"box":b,"visible":True,"originallyHidden":False,"axisAligned":True,"nativeSmallMotion":"lab-gear"})
m["labGearMotion"]={"native":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","box":b,"sourceRect":[484,23,98,119],"size":[67,91],"partSize":[98,119],"returnSeconds":2.25,"fps":60,"captureArtifact":18446125776,"captureSHA256":"ad55fc61eec9ab6a6901be353eed967db48dd01e6e78a72df50262381348120c","parentPlateSha256":sha(parentPlate),"cleanPlateSha256":plate["sha256"],"support":list(roi),"affectedPixels":6523,"part":pins["gear-part.png"],"front":pins["gear-front.png"],"cels":proof["cels"],"blocker":proof["blockers"][0]}
g["sha256"]=plate["sha256"];g["nativeGear"]={"parentSha256":sha(parentPlate),"support":list(roi),"affectedPixels":6523,"priorChanged":prior,"overlap":0}
mb=(json.dumps(m,ensure_ascii=False,separators=(",",":"))+"\n").encode();(out/"world.json").write_bytes(mb)
hit=zlib.decompress((capture/"gear-hit.zlib").read_bytes());assert len(hit)==106352 and sha(hit)=="4330962bfbb3155f897d4bdaff8563c4cf7d6172f18f69aeddb787ff2a81e6cf";(out/"gear-hit.bin").write_bytes(hit)
for name in ("gear-cels.webp","lab-planter-alpha.bin"):shutil.copy2(capture/name,out/name)
result={"pass":True,"overlap":0,"priorChanged":prior,"gearChanged":changed,"outsideUnchanged":len(rawA)//4-changed,"plate":plate,"map":{"destination":"test/gear-variant/world.json","bytes":len(mb),"sha256":sha(mb)},"assets":pins}
(out/"composition-proof.json").write_text(json.dumps(result,indent=2)+"\n");print("COMPOSED_GEAR",json.dumps(result),flush=True)
