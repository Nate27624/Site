"""Exact c75 internal portal candidate. Never publish or claim release/physical pass."""
import argparse,copy,hashlib,io,json,re,subprocess,zipfile
from pathlib import Path,PurePosixPath
from PIL import Image,ImageChops
from world_noon_stage import manifest_bytes,verify_stage,parse_manifest
from world_profile_stamp import stamp_world_profile
SHA=lambda b:hashlib.sha256(b).hexdigest()
BASE="c75cf3221d10c9365889d8c5d1638bd71c513ec4"
BASE_TREE="f845aa83d7d2f71f559c924de90256928e73c00c"
ARCHIVE="7b0aa87147a9c9b0e091a80fbd7d3b1610c1cb7b0050e27f8262d7d218024034"
CAPTURE="014e9c7a3e088f98155dd487f358ebf8243820d17907b623ada5cd485ec0cbcd"
MANIFEST="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
BUILD="d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0"
ASSETS="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
HOUSE_OLD="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"
HOUSE_NEW="e9b11e655f0562c4eb824c5854563a7a138e2462277b47ab3128cc68bf4d6131"
FRONT="threshold-original-foreground-1"
FRONT_SHA="08029f68eae03fab9a43144b02ce0932525dc4b2a892df9d5ed5649e78d72503"
def verify_inputs(base_bytes,capture_bytes):
    assert SHA(base_bytes)==ARCHIVE and SHA(capture_bytes)==CAPTURE
    with zipfile.ZipFile(io.BytesIO(base_bytes)) as z,zipfile.ZipFile(io.BytesIO(capture_bytes))as c:
        raw=z.read("_stage/candidate/stage.sha256");assert SHA(raw)==MANIFEST
        rows=parse_manifest(raw);assert len(rows)==85
        prefix="_stage/candidate/"
        assert set(rows)=={n[len(prefix):] for n in z.namelist() if n.startswith(prefix+"stage/") and not n.endswith("/")}
        files={n:z.read(prefix+n) for n in rows}
        assert all(SHA(files[n])==h for n,h in rows.items())
        assert SHA(files["stage/test/world.js"])==BUILD
        assert SHA(files["stage/test/world.json"])=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
        proof=json.loads(c.read("threshold/capture-proof.json"));assert proof["pass"] is True and proof["source"]=="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"
        assert proof["nativeBuild"]["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
        p=proof["targets"]["threshold"]
        assert p["source"]["order"]==87 and p["source"]["z"]==420 and not p["errors"]
        assert p["outsidePeakRGBA"]==p["nativeRemovalOutsidePeakRGBA"]==p["guardPeakRGBA"]==0
        assert all(w["alphaPeak"]==w["oldVsNativeWithTargetPeak"]==w["guardPeakRGBA"]==0 and w["cleanSplitPeakRGBA"]<=1 and w["fullSplitPainterPeakRGBA"]<=1 for w in p["windows"])
        pulse=p["nativePulse"];assert pulse["sourceSize"]==[184,225] and pulse["changed"]>=20 and pulse["escaped"]==pulse["escapedRest"]==0 and pulse["returnFrames"]>=6 and pulse["nearPeak"]>0 and pulse["nearPeakMaxDelta"]>0
        house=c.read("threshold/house-3.webp");front=c.read("threshold/"+FRONT+".webp")
        assert SHA(house)==p["newPlateSha256"]==HOUSE_NEW and SHA(front)==p["windows"][1]["foreground"]["sha256"]==FRONT_SHA and SHA(files["stage/test/house-3.webp"])==HOUSE_OLD
        # Verify actual old/new raw outside of capture regions early, independently.
        a=Image.open(io.BytesIO(files["stage/test/house-3.webp"])).convert("RGBA");b=Image.open(io.BytesIO(house)).convert("RGBA")
        d=ImageChops.difference(a,b)
        for w in p["windows"]:
            l,t,r,b=w["sourceROI"];d.paste((0,0,0,0),(l-258,t-205,r-258,b-205))
        assert all(v==0 for _,v in d.getextrema())
        return files,p,house,front
def portal_map(original,p):
    m=copy.deepcopy(original)
    assert next(x for x in m["layers"] if x[0]=="house-3")==["house-3",258,205,1214,855]
    target=next(q for q in m["captureMembers"] if q["order"]==87);assert target==p["source"]
    assert not any(g["name"]=="house-3" or "house-3" in g["sources"] for g in m["staticMerge"]["groups"])
    assert "portalMotion" not in m and "portal-return" not in m["boxes"]
    native=p["native"];assert native["box"]==[365,151,184,225]
    assert native["opening"]["box"]==[396.578125,172.5,107.5,174.234375] and native["door"]["box"]==[419.828125,199.796875,70.3125,131.84375]
    assert native["clickBounds"]==[398.1762325538595,254.49510013125837,14.999574951465675,47.99910848864782]
    m["portalMotion"]={"capture":18298174864,"opening":native["opening"]["box"],"threshold":native["box"],"door":native["door"]["box"],"stone":native["clickBounds"],"passageQualified":False,"flightQualified":False}
    m["boxes"]["portal-return"]=native["box"]
    fg=p["windows"][1]["foreground"]["layer"];assert fg==[FRONT,643,520,866,644]
    m["layers"].append(fg)
    slots=m["painterBands"]["house"];i=slots.index({"plate":"house-3"})
    slots[i+1:i+1]=[{"effect":"portal-return"},{"plate":FRONT}]
    target["capture"]="live"
    m["effectSources"].append({"nativePortal":"portal-return","id":"layered-portal-return","z":420,"order":87,"sourceSize":[184,225],"box":native["box"],"capture":18298174864})
    # Old house alpha support conservatively contains removed pixels; leave it
    # unchanged. New thin foreground has no sparse metadata (normal full/crop).
    clone=copy.deepcopy(m);clone.pop("portalMotion");clone["boxes"].pop("portal-return");clone["layers"].pop()
    del clone["painterBands"]["house"][i+1:i+3];next(q for q in clone["captureMembers"] if q["order"]==87)["capture"]="house-3";clone["effectSources"].pop()
    assert clone==original
    return m
def main():
    ap=argparse.ArgumentParser();ap.add_argument("base",type=Path);ap.add_argument("capture",type=Path);ap.add_argument("out",type=Path);a=ap.parse_args()
    git=lambda *x:subprocess.check_output(["git",*x],text=True).strip()
    assert git("rev-parse","HEAD^")==BASE and git("rev-parse",BASE+"^{tree}")==BASE_TREE and not a.out.exists()
    files,p,house,front=verify_inputs(a.base.read_bytes(),a.capture.read_bytes())
    root=a.out/"candidate";stage=root/"stage";test=stage/"test";a.out.mkdir()
    for n,b in files.items():
        q=root/PurePosixPath(n);q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(b)
    m=portal_map(json.loads(files["stage/test/world.json"]),p)
    (test/"world.json").write_text(json.dumps(m,indent=2)+"\n",encoding="utf-8",newline="\n")
    (test/"house-3.webp").write_bytes(house);(test/(FRONT+".webp")).write_bytes(front)
    subprocess.run(["node","node_modules/esbuild/bin/esbuild","labs/world/world.js","--bundle","--format=esm","--outfile="+str((test/"world.js").resolve())],check=True)
    build,assets=stamp_world_profile(stage)
    raw=manifest_bytes(root);(root/"stage.sha256").write_bytes(raw);rows=verify_stage(root,SHA(raw))
    changed={n for n,b in files.items() if SHA(b)!=rows[n]}
    assert changed=={"stage/test/world.js","stage/test/index.html","stage/test/world.json","stage/test/house-3.webp"}
    assert set(rows)-set(files)=={"stage/test/"+FRONT+".webp"} and len(rows)==86
    unstamp=lambda text:re.sub(r'^<meta name="realm-(?:build|asset-set)" content="[a-f0-9]{64}">\n?', "",text,flags=re.M)
    assert unstamp((test/"index.html").read_text())==unstamp(files["stage/test/index.html"].decode())
    prov={"source":git("rev-parse","HEAD"),"base":BASE,"baseManifest":MANIFEST,"capture":18298174864,"captureSha256":CAPTURE,"manifest":SHA(raw),"bundle":build,"assets":assets,"unchangedFiles":81,"sourceCaptureQualified":True,"combinedRuntimeQualified":False,"passageQualified":False,"flightQualified":False,"physicalDeviceVerified":False,"releaseGatePass":False}
    (a.out/"provenance.json").write_text(json.dumps(prov,indent=2)+"\n",encoding="utf-8")
if __name__=="__main__":main()
