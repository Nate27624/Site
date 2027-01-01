"""Exact private portal opening actual fixture derived from normal150b; no publication."""
from pathlib import Path
import hashlib,json,subprocess,shutil,sys
import stage_native_packed_sky_normal as n
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
ROOT=Path(__file__).resolve().parent.parent
BASE="150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34"
TREE="ff42ba93b8b61eda32168ab0d082c7e2c5fc54e0"
ENTRY="labs/world/native-portal-opening-actual-entry.js"
WANT={ENTRY,"labs/world/native-portal-threshold-source.js","labs/world/native-portal-threshold-assets.js","labs/world/native-portal-threshold-gpu.js","labs/world/native-asset-registry.js","labs/world/native-static-projected-plates.js","labs/world/native-private-responsive-atlas.js","labs/world/art/optional-portal-threshold/house-3.webp","labs/world/art/optional-portal-threshold/threshold-original-foreground-1.webp","labs/world/native-portal-opening-owner.js","labs/world/native-world-runtime.js","labs/world/gpu-packed-backend.js","tools/stage_native_portal_opening_actual.py","tools/world_native_portal_opening_actual.py",".github/workflows/native-portal-opening-actual.yml"}
sha=n.sha
def main(out):
    git=lambda *a:n.git(ROOT,*a)
    assert git("rev-parse","HEAD^")=="ba9b8367929577a79d67d2a4c4658a17ff30961b" and git("rev-parse","HEAD^^^")=="733b9a595a576e78f530c52ddfe6c9a714b93965" and git("rev-parse","HEAD^^^^^")==BASE and git("rev-parse",BASE+"^{tree}")==TREE
    assert set(git("diff","--name-only",BASE,"HEAD").splitlines())==WANT
    assert not out.exists();out.mkdir();stage=out/"stage"
    material=json.loads(n.call(ROOT,"python3","tools/world/materialize-frozen-art.py",str(ROOT),str(stage)))
    assert material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==n.ASSET_SET and material["stageArtManifestSHA256"]==n.ART and material["artifactInputs"] is False
    assert sha(n.manifest(n.inventory(stage)))==n.ART
    shutil.copyfile(ROOT/n.ART_SOURCE,stage/"frozen-art-manifest.json")
    html=(ROOT/n.HTML).read_text().replace("native-packed-sky-normal-entry.js","native-portal-opening-actual-entry.js").replace("Internal native packed sky 53-slot candidate","Private portal opening actual correctness fixture")
    (stage/"test/native-portal-opening-actual.html").write_text(html)
    planes=decode_planes((stage/"assets/layered/sky.webp").read_bytes(),(stage/"frozen-art-manifest.json").read_bytes());raw=pack_planes(planes);assert len(raw)==4064256 and sha(raw)==PACK_SHA
    payload=rowdelta_sidecar(planes);assert len(payload)==595474 and sha(payload)==SIDECAR_SHA
    sidecar=stage/"test/private/packed-yuv-sky-rowdelta.zlib";sidecar.parent.mkdir(exist_ok=True);sidecar.write_bytes(payload)
    glyphs=n.glyph_rows(ROOT);(stage/"test/mail-glyphs").mkdir()
    for name in glyphs:shutil.copyfile(ROOT/n.GLYPH_SOURCE/Path(name).name,stage/name)
    kitchen=(ROOT/"src/rooms/kitchen/kitchen-legacy-motion.js").read_bytes();radial=(ROOT/"src/engine/render/radial-light.js").read_bytes()
    assert n.blob(kitchen)=="9a31beb0bab44c176ac590556517e276ac245ffe" and n.blob(radial)=="208198b090880126eabc3a7875cc0265cf3a9c33"
    body="g.clip(opening);g.translate(55,98);"+kitchen.decode().split("g.clip(opening);g.translate(55,98);",1)[1].split("},{dirtyRegion:portalDirtyRegion});",1)[0]
    assert "g.globalCompositeOperation='lighter'" in body and "dot(g,0,0,1.7+pull*4,'#ecffff');" in body
    (stage/"test/portal-literal.json").write_text(json.dumps({"kitchenBlob":n.blob(kitchen),"radialBlob":n.blob(radial),"body":body,"bodySHA256":sha(body.encode())}))
    # Exact optional split captured against pristine native 465a/c75; no artifact fetch.
    d=stage/"test/private/portal-threshold";d.mkdir()
    for name,digest,blob in [
       ("house-3.webp","e9b11e655f0562c4eb824c5854563a7a138e2462277b47ab3128cc68bf4d6131","395d138ea8a5ac17d42d2ca7ded7c3285e20f3d4"),
       ("threshold-original-foreground-1.webp","08029f68eae03fab9a43144b02ce0932525dc4b2a892df9d5ed5649e78d72503","09ee01837c32a9a85a2f848f07b4c3416a23f7f7")]:
        p=ROOT/"labs/world/art/optional-portal-threshold"/name;raw=p.read_bytes();assert sha(raw)==digest and n.blob(raw)==blob
        (d/name).write_bytes(raw)
    layered=(ROOT/"src/engine/render/layered-editor.js").read_bytes()
    assert n.blob(layered)=="026d8ddc35af94324ebc57cd076800758bcdc34f"
    lit=layered.decode();body=lit.split("sprite('portal-return','Portal • threshold and reflected light',[365,151,184,225],t=>{",1)[1].split("\n});\nconst library=",1)[0]
    helper=lit.split("function path(color,width,...p){",1)[1].split("// All of these sprites",1)[0]
    helper="function path(color,width,...p){"+helper+"\nfunction contact(x,y,w,h){paintContactShadow(g,x,y,w,h);}"
    r=radial.decode();contact="function paintContactShadow"+r.split("export function paintContactShadow",1)[1].split("\n}\n",1)[0]+"\n}"
    halo="function paintRadialHalo"+r.split("export function paintRadialHalo",1)[1].split("\n}\n",1)[0]+"\n}"
    (stage/"test/portal-threshold-literal.json").write_text(json.dumps({"layeredBlob":n.blob(layered),"radialBlob":n.blob(radial),"body":body,"bodySHA256":sha(body.encode()),"helpers":helper,"contact":contact,"radial":halo}))
    esbuild=ROOT/"node_modules/.bin/esbuild";assert n.call(ROOT,str(esbuild),"--version")=="0.28.2"
    meta=out/"esbuild-meta.json";n.call(ROOT,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022",f"--metafile={meta}",f"--outfile={stage/'test/native-portal-opening-actual-entry.js'}")
    graph=sorted(json.loads(meta.read_bytes())["inputs"])
    for p in graph:assert git("rev-parse","HEAD:"+p)==n.blob((ROOT/p).read_bytes())
    rows=n.inventory(stage);assert len(rows)==104
    r0={x["destination"]:x["sha256"] for x in json.loads((ROOT/n.ART_SOURCE).read_bytes())["files"]}
    assert all(rows[k]==v for k,v in r0.items())
    manifest=n.manifest(rows);(out/"stage.sha256").write_bytes(manifest)
    (out/"provenance.json").write_text(json.dumps({"source":git("rev-parse","HEAD"),"tree":git("rev-parse","HEAD^{tree}"),"base":BASE,"baseTree":TREE,"stageSHA256":sha(manifest),"stagePaths":len(rows),"artifactInputs":False,"source":git("rev-parse","HEAD"),"fullWorld":False,"physicalDeviceVerified":False,"releaseGatePass":False,"thresholdQualified":False,"passageQualified":False,"flightQualified":False,"graph":graph},indent=2))
if __name__=="__main__":main(Path(sys.argv[1]).resolve())
