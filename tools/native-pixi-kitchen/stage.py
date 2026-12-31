"""Build only the isolated free-pointer engine-native kitchen diagnostic.
Preserve all immutable c75 stage bytes; no production runtime or deployment.
"""
import argparse,hashlib,json,shutil,subprocess,zipfile
from pathlib import Path,PurePosixPath
SHA=lambda b:hashlib.sha256(b).hexdigest()
ARCHIVE="7b0aa87147a9c9b0e091a80fbd7d3b1610c1cb7b0050e27f8262d7d218024034"
MANIFEST="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
BUNDLE="d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0"
VENDOR="d0bc562e9339a24c361f39f62728b9ee822d175d9f38bb299ec9b701ef6c05b5"
PREFIX="_stage/candidate/"
PARSER=argparse.ArgumentParser();PARSER.add_argument("archive",type=Path);PARSER.add_argument("out",type=Path);args=PARSER.parse_args()
root=args.out.resolve();assert not root.exists();root.mkdir()
assert SHA(args.archive.read_bytes())==ARCHIVE
with zipfile.ZipFile(args.archive) as z:
    raw=z.read(PREFIX+"stage.sha256")
    assert SHA(raw)==MANIFEST
    rows=[line.split(maxsplit=1) for line in raw.decode().splitlines()]
    assert len(rows)==85 and len({p for h,p in rows})==85
    original=dict((p,h) for h,p in rows)
    assert original["stage/test/world.js"]==BUNDLE
    for h,path in rows:
        p=PurePosixPath(path);assert path.startswith("stage/") and not p.is_absolute() and ".." not in p.parts
        data=z.read(PREFIX+path);assert SHA(data)==h,path
        dst=root.joinpath(*p.parts);dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(data)
    (root/"original.sha256").write_bytes(raw)
vendor=Path("tools/native-pixi-kitchen/node_modules/pixi.js/dist/pixi.min.mjs")
assert SHA(vendor.read_bytes())==VENDOR
test=root/"stage/test"
shutil.copyfile(vendor,test/"pixi.vendor.mjs")
shutil.copyfile("labs/world/pixi-native-shapes.html",test/"pixi-native.html")
subprocess.run(["node","tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild","labs/world/pixi-native-entry-shapes.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--external:./pixi.vendor.mjs","--outfile="+str(test/"pixi-native-entry-shapes.js")],check=True)
for path,h in original.items():assert SHA((root/path).read_bytes())==h,path
actual={p.relative_to(root).as_posix():SHA(p.read_bytes()) for p in (root/"stage").rglob("*") if p.is_file()}
added={"stage/test/pixi-native.html","stage/test/pixi-native-entry-shapes.js","stage/test/pixi.vendor.mjs"}
assert set(actual)==set(original)|added and len(actual)==88
manifest="".join(actual[p]+"  "+p+"\n" for p in sorted(actual,key=lambda p:PurePosixPath(p).parts)).encode()
(root/"stage.sha256").write_bytes(manifest)
provenance={"source":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"base":"c75cf3221d10c9365889d8c5d1638bd71c513ec4","baseManifest":MANIFEST,"archiveSHA256":ARCHIVE,"originalPathsVerified":85,"addedPaths":{p:actual[p] for p in sorted(added)},"manifest":SHA(manifest),"scope":"guided and free pointer within verified kitchen bounds; not full world; actual visual qualification pending","sourceStageOnly":True,"browserVisualQualified":False,"physicalPerformanceVerified":False,"releaseGatePass":False}
(root/"provenance.json").write_text(json.dumps(provenance,indent=2)+"\n",encoding="utf-8")
print(json.dumps(provenance),flush=True)
