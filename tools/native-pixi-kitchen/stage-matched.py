"""Reproduce the matched raw WebGL2 kitchen arm without changing the Pixi arm.
Experimental correctness stage, not production or a performance qualification.
"""
import argparse, hashlib, json, subprocess, zipfile
from pathlib import Path,PurePosixPath
SHA=lambda b:hashlib.sha256(b).hexdigest()
BASE_ARCHIVE="aafeb8f45dd83e2f2dd8c3e9c5e3640dc197c203335629a45fb7401bdfd61001"
BASE_MANIFEST="ed46c267c5999d88da898212e3b738f757fea8561d6fec0bde5524837d6b2fd2"
ORIGINAL_MANIFEST="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
ENTRY="44c4ce76225e7f7b9a2fd430bb6dcdd983e61165f6b0812f3a5fc1c9d4d79804"
RAW="341afdd2ae0c3b1b147044f37d9258a5cb17087378edf8355734415d9aac4507"
PINS={"src/engine/render/scene-v2/atlas-pack.js":"b648685016c6dd7a30d813622b157d21b0589a16","src/engine/render/scene-v2/gpu-backend.js":"3a0494c41de41973265ce2d26226dddf6de9ba1a","src/engine/render/scene-v2/direct-composite.js":"cb82983e361c38ac018920a19775b8f907508593","src/rooms/exterior/windmill-motion.js":"8380a245208e4a894f6f1730811088ad2cee813d","labs/world/player-atlas.js":"392a311d66b33399f0b8e9ae18e06c517c2181f5","src/engine/render/scene-v2/gpu-world-live-cache.js":"fc08432d923541b2d3a1157595818b3db55c32d9","src/engine/render/canvas-context.js":"e561997e5334791cd8d6c8662a587fbf40cb79b4","src/engine/render/scene-v2/retained-scene.js":"ca3bb797095d781789daf4e23ba8ea9f1db25c95","src/player/motion/facing.js":"2898161a5bcdee6ca1e97b769da2182ae7ada3da","src/engine/render/scene-v2/gpu-world-retention.js":"069d740fa7d50a23eee4797fc9c5ac8e2b6c3a67","src/engine/render/scene-v2/gpu-world-cache-layout.js":"ab628ad13b71971ef90a2f3e1bc7b0708166d3c9","src/engine/render/scene-v2/gpu-static-runs.js":"47e6e0179bffeaa91b8206879591ce997dfe9f22","src/engine/render/scene-v2/gpu-world-cache-shader.js":"41b7170261c3a356071d970816eb78c6a974a42c","src/app/runtime-options.js":"f858daffc806133ab4e991cbffadfc877db718ad","src/engine/render/adaptive-context.js":"5a370eb8525e6c737e1d24bb9f7e1aff28ce8711","labs/world/gpu-packed-backend.js":"7b8022c074869cd477e245fbb9e10f1133af0426","labs/world/gpu-native-shapes.js":"a71c473b4ecc2a88bf7621c5dd260dbe1df0a638","labs/world/native-gpu-slice.js":"62e160880998028899b283a8f84a0a4f1ef64a93","labs/world/raw-native-kitchen-backend.js":"b5a5b98227267fc707ab386fb32b3ae39eb6c07b","labs/world/pixi-native-entry-matched.js":"a797b99d40efa4f871c06ca35494188554cfaa49","tools/native-pixi-kitchen/patch-entry.cjs":"e256d12395e125e1be756c21138a3202cb6ec98a"}
def git(*args):return subprocess.check_output(["git",*args],text=True).strip()
def main():
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("out",type=Path);a=p.parse_args()
    for path,sha in PINS.items():assert git("rev-parse","HEAD:"+path)==sha,path
    assert SHA(a.archive.read_bytes())==BASE_ARCHIVE
    root=a.out.resolve();assert not root.exists();root.mkdir()
    with zipfile.ZipFile(a.archive) as z:
        manifest=z.read("stage.sha256");original=z.read("original.sha256")
        assert SHA(manifest)==BASE_MANIFEST and SHA(original)==ORIGINAL_MANIFEST
        parse=lambda b:{p:h for h,p in (l.split(maxsplit=1) for l in b.decode().splitlines())}
        old,prior=parse(original),parse(manifest)
        assert len(old)==85 and len(prior)==88 and all(prior[p]==h for p,h in old.items())
        assert json.loads(z.read("provenance.json"))["source"]=="90c11b63a702d68caa3bfa2d7b0e90675fd2ce9c"
        for path,h in prior.items():
            q=PurePosixPath(path);assert path.startswith("stage/") and not q.is_absolute() and ".." not in q.parts
            data=z.read(path);assert SHA(data)==h
            dst=root.joinpath(*q.parts);dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(data)
        (root/"original.sha256").write_bytes(original)
        (root/"pixi.sha256").write_bytes(manifest)
    test=root/"stage/test"
    target=test/"pixi-native-entry-matched.js"
    with target.open("wb") as f:subprocess.run(["node","tools/native-pixi-kitchen/patch-entry.cjs",str(test/"pixi-native-entry-shapes.js")],stdout=f,check=True)
    assert SHA(target.read_bytes())==ENTRY
    raw=test/"raw-native-kitchen-backend.mjs"
    subprocess.run(["node","tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild","labs/world/raw-native-kitchen-backend.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--outfile="+str(raw)],check=True)
    assert SHA(raw.read_bytes())==RAW
    html=(test/"pixi-native.html").read_bytes()
    assert html.count(b"pixi-native-entry-shapes.js")==1
    (test/"pixi-native-matched.html").write_bytes(html.replace(b"pixi-native-entry-shapes.js",b"pixi-native-entry-matched.js"))
    for path,h in prior.items():assert SHA((root/path).read_bytes())==h,path
    actual={p.relative_to(root).as_posix():SHA(p.read_bytes()) for p in (root/"stage").rglob("*") if p.is_file()}
    added={"stage/test/pixi-native-entry-matched.js","stage/test/raw-native-kitchen-backend.mjs","stage/test/pixi-native-matched.html"}
    assert set(actual)==set(prior)|added and len(actual)==91
    lines="".join(actual[p]+"  "+p+"\n" for p in sorted(actual,key=lambda p:PurePosixPath(p).parts)).encode()
    (root/"stage.sha256").write_bytes(lines)
    provenance={"source":git("rev-parse","HEAD"),"pixiSource":"90c11b63a702d68caa3bfa2d7b0e90675fd2ce9c","pixiManifest":BASE_MANIFEST,"originalManifest":ORIGINAL_MANIFEST,"manifest":SHA(lines),"preservedPaths":88,"addedPaths":{p:actual[p] for p in sorted(added)},"scope":"matched full crop native kitchen diagnostic only","physicalPerformanceVerified":False,"releaseGatePass":False}
    (root/"provenance.json").write_text(json.dumps(provenance,indent=2)+"\n")
    print(json.dumps(provenance),flush=True)
if __name__=="__main__":main()
