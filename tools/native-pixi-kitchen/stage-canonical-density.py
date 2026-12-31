"""Build the exact canonical native kitchen density slice from checkout only.

Requires the reviewed npm lock installed with npm ci --ignore-scripts.
No Actions artifact is an input. Any source or output drift requires an
explicit reviewed repin, not automatic acceptance. Scope is kitchen only.
"""
import argparse,hashlib,json,runpy,stat,subprocess,sys,tempfile
from pathlib import Path,PurePosixPath

ART_MANIFEST="labs/world/art/frozen-c75/manifest.json"
MATERIALIZER="tools/native-pixi-kitchen/materialize-art.py"
ASSET_COMMIT="b39f8e1c21d21bca3db5b8c06eabf4f71b694f95"
DENSITY_SOURCE="5a441f0e6f92ce7d84b6f587113cc1ebac97d7b4"
RESIZE_BASE_SOURCE="d16867b2707beab913d83bbf9ff24cbac778bcfc"
RESIZE_SOURCE_BLOBS={"labs/world/native-preview-layout.js":"21de74c383d859413cbeb054be1f095c84a0cbf9","labs/world/pixi-native-entry-density.js":"52a2b91c3b08e49c88dae5ca86302fd10f71647b"}
BODY_WIDTH_BASE_SOURCE="151d0777af48900fdbd9da5598416b661f45cd40"
BODY_WIDTH_SOURCE_BLOB="228e05ae583a2e62eccde7a8e293840665b23fd7"
BODY_WIDTH_REFERENCE_ARTIFACT=18304591455 # comparison only, not an input
BODY_WIDTH_REFERENCE_MANIFEST="c617e214fa5ac79cc95b0540843b167153288aa547ed5e9553ef95f3d561a785"
STABLE_REFERENCE_ARTIFACT=18304220781 # comparison only, not an input
STABLE_REFERENCE_MANIFEST="571d40a2704e2c68d9a1499be98137767eafd74d1cb72a1968d305d5425f2036"
ART_MANIFEST_SHA="06ad0cc50f658e669d1b8409e35ce877fb8ad4def8c63d23e0ea7957af2ed52a"
REFERENCE_ARTIFACT=18303273487 # provenance comparison only; never downloaded
REFERENCE_MANIFEST="89d0bab5e4759f5380a30af96be97521b536cc2dd94c3cabd6580e6910b7c153"
SUBSET_MANIFEST="ba646c63732862e0c9ddcd62c29b1089acd27232c01ebde5947217eec0a59550"
SUBSET_COUNT=24
SUBSET_BYTES=5950624
STABLE_SOURCE="624f6cc383329803bc68ebc2dcb9816ef1cfc731"
STABLE_HTML="labs/world/pixi-native-density-stable.html"
STABLE_HTML_BLOB="141f7e9c3026f1a3ec3e02030d4ed1fdde4b28fd"
STABLE_HTML_SHA="ee8d83435b09c6790014a3b0e474093b9027dfd41335e33504ea0f6f1286e0a5"
STABLE_SUBSET_MANIFEST="40e3e6d50122e115960a6eb6fd75003aa514288f871c3c3a35b62f3bc1489c68"
STABLE_SUBSET_BYTES=5951263
STRICT_SOURCE='correctnessOnly=fixture&&qs.get("correctnessOnly")==="1"'
SOURCE_BLOBS={
    "labs/world/art/frozen-c75/manifest.json": "64e488195b74b74f6cf838e526b23c6c51830e68",
    "labs/world/depth-occlusion.js": "ed339b0929460f16fdc7dd2d2b7435d9dc855ad7",
    "labs/world/gpu-command-stream.js": "4b726458f66f00b58977503bec249b3d609bdc2e",
    "labs/world/gpu-native-shapes.js": "a71c473b4ecc2a88bf7621c5dd260dbe1df0a638",
    "labs/world/gpu-packed-backend.js": "7b8022c074869cd477e245fbb9e10f1133af0426",
    "labs/world/kitchen-actors.js": "f29ff2c53b93b79342ecf49c0273f1982aac1939",
    "labs/world/kitchen-gpu-scene.js": "e6952193e469bc6de0fc3870f3b518f427ae1797",
    "labs/world/lounge-cat.js": "f4d7601174ab370ad2692db66a851a102efad722",
    "labs/world/native-frame-lifecycle.js": "ec204eb24d09cb2c47e54e1d9475dd2f8ad8feeb",
    "labs/world/native-gpu-slice.js": "62e160880998028899b283a8f84a0a4f1ef64a93",
    "labs/world/native-preview-layout.js": "21de74c383d859413cbeb054be1f095c84a0cbf9",
    "labs/world/painter-slots.js": "e5547e617d4dbb8d65821251a834addc98c7b00f",
    "labs/world/pixi-native-density.html": "6f9e765ff004a51564a057dadb8c75cd91a93979",
    "labs/world/pixi-native-entry-density.js": "228e05ae583a2e62eccde7a8e293840665b23fd7",
    "labs/world/pixi-native-renderer-shapes.js": "f3098a4d7fac6ebbf63038fff9146dcb56090624",
    "labs/world/player-atlas.js": "392a311d66b33399f0b8e9ae18e06c517c2181f5",
    "labs/world/player-drive.js": "98c0a55f492f20acd5b3f972d8fc4734eb918acd",
    "labs/world/raw-native-kitchen-backend.js": "b5a5b98227267fc707ab386fb32b3ae39eb6c07b",
    "labs/world/raw-native-kitchen-preview-backend.js": "8c7408c5224f3184a4519eea4e945d41bed00add",
    "labs/world/sprite-hit.js": "92b5f0b51de88a9f97a04a9f989ef339081fcc85",
    "labs/world/stool-atlas.js": "19a9738a2e5b88c732dacf00c13cdd80cf4d6d9e",
    "labs/world/trimmed-atlas.js": "c1996e15afa84cf4f58c972833eba118da732d1b",
    "labs/world/wii-motion.js": "d3367d84b5e9b71534252d808393c712301a9fd1",
    "src/app/runtime-options.js": "f858daffc806133ab4e991cbffadfc877db718ad",
    "src/engine/core/scene-space.js": "4a06e84e9e9069fff3ac9bff79e70262dbc65ebf",
    "src/engine/render/adaptive-context.js": "5a370eb8525e6c737e1d24bb9f7e1aff28ce8711",
    "src/engine/render/canvas-context.js": "e561997e5334791cd8d6c8662a587fbf40cb79b4",
    "src/engine/render/scene-v2/atlas-pack.js": "b648685016c6dd7a30d813622b157d21b0589a16",
    "src/engine/render/scene-v2/direct-composite.js": "cb82983e361c38ac018920a19775b8f907508593",
    "src/engine/render/scene-v2/gpu-backend.js": "3a0494c41de41973265ce2d26226dddf6de9ba1a",
    "src/engine/render/scene-v2/gpu-static-runs.js": "47e6e0179bffeaa91b8206879591ce997dfe9f22",
    "src/engine/render/scene-v2/gpu-world-cache-layout.js": "ab628ad13b71971ef90a2f3e1bc7b0708166d3c9",
    "src/engine/render/scene-v2/gpu-world-cache-shader.js": "41b7170261c3a356071d970816eb78c6a974a42c",
    "src/engine/render/scene-v2/gpu-world-live-cache.js": "fc08432d923541b2d3a1157595818b3db55c32d9",
    "src/engine/render/scene-v2/gpu-world-retention.js": "069d740fa7d50a23eee4797fc9c5ac8e2b6c3a67",
    "src/engine/render/scene-v2/retained-scene.js": "ca3bb797095d781789daf4e23ba8ea9f1db25c95",
    "src/engine/scene/contact-query.js": "c2bffaa4de46e245317a528093d31626fdc7bee2",
    "src/engine/scene/placement-data.js": "e3c50ec26654f0bd31b4296355c26902c6749d3e",
    "src/engine/scene/scene-layout-model.js": "8428d777c502192c6069987ebce90bcd44e7c4c8",
    "src/player/effects/trails.js": "ca6d1847eafee58d2620834695f8234b3835d769",
    "src/player/interactions/seats.js": "ccd44a26a6ce5b0d77077745810836badf45616c",
    "src/player/motion/facing.js": "2898161a5bcdee6ca1e97b769da2182ae7ada3da",
    "src/rooms/exterior/windmill-motion.js": "8380a245208e4a894f6f1730811088ad2cee813d",
    "src/rooms/kitchen/bistro-art-data.js": "b8bae6d8f44a63dd5e8b2f8bc90a28b1846d5e7a",
    "tools/native-pixi-kitchen/materialize-art.py": "c54f96f941bb97533888d97274eb8672f947e1bf",
    "tools/native-pixi-kitchen/package-lock.json": "8c78a49f4d30138bf38da58cfb9881ee7f4156d7",
    "tools/native-pixi-kitchen/package.json": "8df6b70132b24198233e1aa6ef8b57b6e2018be1"
}
BUNDLES=[
    {
        "entry": "labs/world/pixi-native-entry-density.js",
        "output": "pixi-native-entry-density.js",
        "external": [
            "./pixi.vendor.mjs",
            "./raw-native-kitchen-backend.mjs",
            "./raw-native-kitchen-preview-backend.mjs"
        ],
        "inputs": [
            "labs/world/depth-occlusion.js",
            "labs/world/gpu-command-stream.js",
            "labs/world/kitchen-actors.js",
            "labs/world/kitchen-gpu-scene.js",
            "labs/world/lounge-cat.js",
            "labs/world/native-frame-lifecycle.js",
            "labs/world/native-preview-layout.js",
            "labs/world/painter-slots.js",
            "labs/world/pixi-native-entry-density.js",
            "labs/world/pixi-native-renderer-shapes.js",
            "labs/world/player-atlas.js",
            "labs/world/player-drive.js",
            "labs/world/sprite-hit.js",
            "labs/world/stool-atlas.js",
            "labs/world/trimmed-atlas.js",
            "labs/world/wii-motion.js",
            "src/engine/core/scene-space.js",
            "src/engine/scene/contact-query.js",
            "src/engine/scene/placement-data.js",
            "src/engine/scene/scene-layout-model.js",
            "src/player/effects/trails.js",
            "src/player/interactions/seats.js",
            "src/player/motion/facing.js",
            "src/rooms/kitchen/bistro-art-data.js"
        ]
    },
    {
        "entry": "labs/world/raw-native-kitchen-preview-backend.js",
        "output": "raw-native-kitchen-preview-backend.mjs",
        "external": [],
        "inputs": [
            "labs/world/gpu-native-shapes.js",
            "labs/world/gpu-packed-backend.js",
            "labs/world/native-gpu-slice.js",
            "labs/world/native-preview-layout.js",
            "labs/world/player-atlas.js",
            "labs/world/raw-native-kitchen-backend.js",
            "labs/world/raw-native-kitchen-preview-backend.js",
            "src/app/runtime-options.js",
            "src/engine/render/adaptive-context.js",
            "src/engine/render/canvas-context.js",
            "src/engine/render/scene-v2/atlas-pack.js",
            "src/engine/render/scene-v2/direct-composite.js",
            "src/engine/render/scene-v2/gpu-backend.js",
            "src/engine/render/scene-v2/gpu-static-runs.js",
            "src/engine/render/scene-v2/gpu-world-cache-layout.js",
            "src/engine/render/scene-v2/gpu-world-cache-shader.js",
            "src/engine/render/scene-v2/gpu-world-live-cache.js",
            "src/engine/render/scene-v2/gpu-world-retention.js",
            "src/engine/render/scene-v2/retained-scene.js",
            "src/player/motion/facing.js",
            "src/rooms/exterior/windmill-motion.js"
        ]
    },
    {
        "entry": "labs/world/raw-native-kitchen-backend.js",
        "output": "raw-native-kitchen-backend.mjs",
        "external": [],
        "inputs": [
            "labs/world/gpu-native-shapes.js",
            "labs/world/gpu-packed-backend.js",
            "labs/world/native-gpu-slice.js",
            "labs/world/player-atlas.js",
            "labs/world/raw-native-kitchen-backend.js",
            "src/app/runtime-options.js",
            "src/engine/render/adaptive-context.js",
            "src/engine/render/canvas-context.js",
            "src/engine/render/scene-v2/atlas-pack.js",
            "src/engine/render/scene-v2/direct-composite.js",
            "src/engine/render/scene-v2/gpu-backend.js",
            "src/engine/render/scene-v2/gpu-static-runs.js",
            "src/engine/render/scene-v2/gpu-world-cache-layout.js",
            "src/engine/render/scene-v2/gpu-world-cache-shader.js",
            "src/engine/render/scene-v2/gpu-world-live-cache.js",
            "src/engine/render/scene-v2/gpu-world-retention.js",
            "src/engine/render/scene-v2/retained-scene.js",
            "src/player/motion/facing.js",
            "src/rooms/exterior/windmill-motion.js"
        ]
    }
]
OUTPUT_SHA={
    "stage/test/pixi-native-entry-density.js": "4a540fcee112aaf191e897f485324433bbef258833dc65420aeb91f929fc79d7",
    "stage/test/raw-native-kitchen-preview-backend.mjs": "5657a0b7265b67399e44129668aa7d380f640b77b68567b66b52f1764e1e3c85",
    "stage/test/raw-native-kitchen-backend.mjs": "341afdd2ae0c3b1b147044f37d9258a5cb17087378edf8355734415d9aac4507",
    "stage/test/pixi.vendor.mjs": "d0bc562e9339a24c361f39f62728b9ee822d175d9f38bb299ec9b701ef6c05b5",
    "stage/test/pixi-native-density.html": "4bb465d619d5c9cdbf3f34e1e5b92692b7f94b572b511868ea76a3efe83e1dd9"
}
FLAGS=["--bundle","--format=esm","--platform=browser","--target=es2022","--minify"]
PKG="tools/native-pixi-kitchen"
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def require(ok,why):
    if not ok:raise RuntimeError(why)
def safe(n):
    p=PurePosixPath(n)
    require(bool(n) and p.as_posix()==n and not p.is_absolute() and all(k not in ("",".","..") for k in n.split("/")) and not any(k in n for k in ("\\",":","\n","\r","\x00")),f"Unsafe path {n!r}")
    return p
def regular(repo,n):
    p=repo
    for part in safe(n).parts:
        p=p/part
        require(not p.is_symlink(),f"Linked source {n}")
    require(stat.S_ISREG(p.lstat().st_mode),f"Nonregular source {n}")
    return p.read_bytes()
def source_pin(data,wanted,n):
    require(blob(data)==wanted,f"Source pin drift: {n}; review and repin explicitly")
def strict_source(data):
    require(data.count(STRICT_SOURCE.encode())==1 and b"diagnosticInteraction" not in data,"Normal hardware gate changed; review and repin")
def validate_sources(repo,variant="density"):
    require(SOURCE_BLOBS.get("labs/world/native-preview-layout.js")==RESIZE_SOURCE_BLOBS["labs/world/native-preview-layout.js"] and SOURCE_BLOBS.get("labs/world/pixi-native-entry-density.js")==BODY_WIDTH_SOURCE_BLOB,"Body-width source repin inconsistent")
    for n,h in SOURCE_BLOBS.items():source_pin(regular(repo,n),h,n)
    strict_source(regular(repo,"labs/world/pixi-native-entry-density.js"))
    if variant=="stable":source_pin(regular(repo,STABLE_HTML),STABLE_HTML_BLOB,STABLE_HTML)
    variant_spec(variant)
    # Every bundled import is explicitly pinned; esbuild metafiles independently
    # verify the actual transitive graph after compilation.
    require(set.union(*(set(b["inputs"]) for b in BUNDLES)) <= SOURCE_BLOBS.keys(),"Missing source graph pin")
def variant_spec(variant):
    require(variant in ("density","stable"),"Unknown canonical variant")
    if variant=="density":
        return {"htmlSource":"labs/world/pixi-native-density.html","htmlOutput":"pixi-native-density.html",
                "outputs":dict(OUTPUT_SHA),"manifest":SUBSET_MANIFEST,"bytes":SUBSET_BYTES}
    outputs=dict(OUTPUT_SHA);outputs.pop("stage/test/pixi-native-density.html")
    outputs["stage/test/pixi-native-density-stable.html"]=STABLE_HTML_SHA
    return {"htmlSource":STABLE_HTML,"htmlOutput":"pixi-native-density-stable.html",
            "outputs":outputs,"manifest":STABLE_SUBSET_MANIFEST,"bytes":STABLE_SUBSET_BYTES}
def expected_inventory(manifest,variant="density"):
    spec=variant_spec(variant);outputs=spec["outputs"]
    require(sha(manifest)==ART_MANIFEST_SHA,"Canonical art manifest changed; explicit repin required")
    q=json.loads(manifest)
    require(q["schema"]=="native-kitchen-frozen-art-v1","Wrong art schema")
    art={}
    for r in q["files"]:
        n="stage/"+r["destination"];safe(n)
        require(n.casefold() not in {x.casefold() for x in art},"Duplicate/case-colliding art path")
        art[n]=r["sha256"]
    require(len(art)==19 and not art.keys()&outputs.keys(),"Wrong art/output inventory")
    expected=art|outputs
    require(len(expected)==SUBSET_COUNT and sha(manifest_bytes(expected))==spec["manifest"],"Reviewed subset manifest mismatch")
    return expected
def manifest_bytes(inventory):
    return "".join(inventory[n]+"  "+n+"\n" for n in sorted(inventory,key=lambda n:safe(n).parts)).encode("utf-8")
def verify_inventory(actual,expected,variant="density"):
    spec=variant_spec(variant)
    bad={"changed":[n for n in expected if n in actual and expected[n]!=actual[n]],
         "missing":sorted(expected.keys()-actual.keys()),"extra":sorted(actual.keys()-expected.keys())}
    require(not any(bad.values()),"Canonical density byte/inventory mismatch: "+json.dumps(bad))
    require(len(actual)==SUBSET_COUNT and sha(manifest_bytes(actual))==spec["manifest"],"Subset inventory fingerprint changed")
def inventory(root,variant="density"):
    spec=variant_spec(variant)
    stages=root/"stage";require(stages.is_dir() and not stages.is_symlink(),"Invalid staged root")
    out={};case=set();total=0
    for p in stages.rglob("*"):
        n=p.relative_to(root).as_posix();safe(n)
        require(not p.is_symlink(),f"Linked staged path {n}")
        mode=p.lstat().st_mode
        if stat.S_ISDIR(mode):continue
        require(stat.S_ISREG(mode) and p.lstat().st_nlink==1,f"Nonregular staged path {n}")
        require(n.casefold() not in case,f"Case collision {n}");case.add(n.casefold())
        b=p.read_bytes();out[n]=sha(b);total+=len(b)
    require(total==spec["bytes"],f"Canonical subset byte count changed: {total}")
    return out
def check_metafile(raw,bundle):
    inputs=set(json.loads(raw)["inputs"])
    for n in inputs:safe(n)
    require(inputs==set(bundle["inputs"]),f"Unexpected bundled input graph for {bundle['output']}")
def command(repo,bundle,dest,metafile):
    return ["node",str(repo/PKG/"node_modules/esbuild/bin/esbuild"),bundle["entry"]]+FLAGS+["--external:"+x for x in bundle["external"]]+["--outfile="+str(dest),"--metafile="+str(metafile)]
def verify_tools(repo):
    versions={"esbuild":"0.28.2","pixi.js":"8.24.0"}
    for package,v in versions.items():
        metadata=json.loads(regular(repo,PKG+"/node_modules/"+package+"/package.json"))
        require(metadata["version"]==v,f"Unexpected {package} version")
    exe=repo/PKG/"node_modules/esbuild/bin/esbuild"
    actual=subprocess.check_output(["node",str(exe),"--version"],cwd=repo,text=True).strip()
    require(actual=="0.28.2","Unexpected esbuild executable")
    vendor=regular(repo,PKG+"/node_modules/pixi.js/dist/pixi.min.mjs")
    require(sha(vendor)==OUTPUT_SHA["stage/test/pixi.vendor.mjs"],"Pixi vendor bytes changed")
    return vendor
def write_verified(path,data,expected):
    require(sha(data)==expected,f"Output byte mismatch {path.name}; review and repin explicitly")
    require(not path.exists() and not path.is_symlink(),f"Refusing overwrite {path}")
    path.write_bytes(data)
def build(repo,out,variant="density"):
    spec=variant_spec(variant)
    repo=repo.resolve()
    require(not out.exists() and not out.is_symlink(),"New output directory required")
    out=out.absolute();require(out.parent.is_dir(),"Output parent must exist")
    validate_sources(repo,variant)
    m=regular(repo,ART_MANIFEST);expected=expected_inventory(m,variant);vendor=verify_tools(repo)
    materialize=runpy.run_path(str(repo/MATERIALIZER))["stage"]
    source=subprocess.check_output(["git","rev-parse","HEAD"],cwd=repo,text=True).strip()
    require(len(source)==40 and all(c in "0123456789abcdef" for c in source),"Invalid checkout source SHA")
    # Build into an isolated sibling; if anything differs, no output remains.
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        tmp=Path(tmp);root=tmp/"result";root.mkdir()
        materialize(repo,repo/ART_MANIFEST,root/"stage")
        test=root/"stage/test"
        for b in BUNDLES:
            dest=test/b["output"];meta=tmp/(b["output"]+".json")
            subprocess.run(command(repo,b,dest,meta),cwd=repo,check=True)
            check_metafile(meta.read_bytes(),b)
            require(sha(dest.read_bytes())==OUTPUT_SHA["stage/test/"+b["output"]],f"Bundle bytes changed: {b['output']}; review and repin explicitly")
        write_verified(test/"pixi.vendor.mjs",vendor,OUTPUT_SHA["stage/test/pixi.vendor.mjs"])
        write_verified(test/spec["htmlOutput"],regular(repo,spec["htmlSource"]),spec["outputs"]["stage/test/"+spec["htmlOutput"]])
        actual=inventory(root,variant);verify_inventory(actual,expected,variant)
        lines=manifest_bytes(actual);(root/"stage.sha256").write_bytes(lines)
        report={"scope":"canonical checkout-only native kitchen responsive density preview; not whole world",
                "source":source,"canonicalAssetCommit":ASSET_COMMIT,"sourceDensityReference":DENSITY_SOURCE,
                "resizeBaseSource":RESIZE_BASE_SOURCE,"resizeSourceBlobs":RESIZE_SOURCE_BLOBS,
                "bodyWidthBaseSource":BODY_WIDTH_BASE_SOURCE,"bodyWidthSourceBlob":BODY_WIDTH_SOURCE_BLOB,
                "variant":variant,"stableHtmlReference":STABLE_SOURCE if variant=="stable" else None,
                "comparisonScope":"23 exact density artifact subset paths plus independently recompiled body-width entry" if variant=="density" else "23 exact prior resized canonical stable artifact paths plus independently recompiled body-width entry",
                "referenceSubsetByteEqual":False,"modifiedReferencePath":"stage/test/pixi-native-entry-density.js",
                "referenceDensityArtifactForComparisonOnly":REFERENCE_ARTIFACT,
                "referenceDensityManifestForComparisonOnly":REFERENCE_MANIFEST,
                "canonicalArtManifest":ART_MANIFEST_SHA,"referenceArtifactForComparisonOnly":REFERENCE_ARTIFACT if variant=="density" else BODY_WIDTH_REFERENCE_ARTIFACT,
                "referenceManifestForComparisonOnly":REFERENCE_MANIFEST if variant=="density" else BODY_WIDTH_REFERENCE_MANIFEST,"manifest":sha(lines),
                "artifactInputs":False,"stagePaths":len(actual),"stageBytes":spec["bytes"],
                "expectedSubsetByteEqual":True,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False}
        (root/"provenance.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
        require(not out.exists() and not out.is_symlink(),"Output appeared during build")
        root.rename(out)
        print(json.dumps(report),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("output",type=Path);p.add_argument("--variant",choices=("density","stable"),default="density")
    a=p.parse_args();build(a.repo,a.output,a.variant)
