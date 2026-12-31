"""Build isolated native kitchen live-density candidate from exact lifecycle stage."""
import argparse,hashlib,json,subprocess,zipfile
from pathlib import Path,PurePosixPath
SHA=lambda b:hashlib.sha256(b).hexdigest()
def main():
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("output",type=Path);a=p.parse_args()
    assert SHA(a.archive.read_bytes())=="2e586871290316d28aafc9fdddcc374395b9c8fe92b5174d20ac38f02063c1cc"
    root=a.output.resolve();assert not root.exists();root.mkdir()
    with zipfile.ZipFile(a.archive) as z:
        m,p,o=(z.read(n) for n in ("stage.sha256","prior.sha256","original.sha256"))
        assert SHA(m)=="fa3ca1508ae37292034201c49fdc0ff82b404569c223e2b20b14e61ba3b3a4f9"
        assert SHA(p)=="3360e3afcb72d8d681eb577db8eb725246d4dcec0fd95e110415604c99431044"
        assert SHA(o)=="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
        parse=lambda b:{p:h for h,p in (l.split(maxsplit=1) for l in b.decode().splitlines())}
        prior,matched,original=map(parse,(m,p,o))
        assert len(prior)==93 and len(matched)==91 and len(original)==85
        assert all(prior[p]==h for p,h in matched.items()) and all(matched[p]==h for p,h in original.items())
        assert json.loads(z.read("provenance.json"))["source"]=="0d70ae4a56d453c01a3b306797af4865821ddba8"
        for path,h in prior.items():
            q=PurePosixPath(path);assert path.startswith("stage/") and not q.is_absolute() and ".." not in q.parts
            data=z.read(path);assert SHA(data)==h
            dst=root.joinpath(*q.parts);dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(data)
        (root/"prior.sha256").write_bytes(m);(root/"original.sha256").write_bytes(o)
    test=root/"stage/test";entry=test/"pixi-native-entry-density.js";raw=test/"raw-native-kitchen-preview-backend.mjs"
    base=["node","tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild"]
    flags=["--bundle","--format=esm","--platform=browser","--target=es2022","--minify"]
    subprocess.run(base+["labs/world/pixi-native-entry-density.js"]+flags+["--external:./pixi.vendor.mjs","--external:./raw-native-kitchen-backend.mjs","--external:./raw-native-kitchen-preview-backend.mjs","--outfile="+str(entry)],check=True)
    subprocess.run(base+["labs/world/raw-native-kitchen-preview-backend.js"]+flags+["--outfile="+str(raw)],check=True)
    (test/"pixi-native-density.html").write_bytes(Path("labs/world/pixi-native-density.html").read_bytes())
    actual={f.relative_to(root).as_posix():SHA(f.read_bytes()) for f in (root/"stage").rglob("*") if f.is_file()}
    added={"stage/test/pixi-native-entry-density.js","stage/test/raw-native-kitchen-preview-backend.mjs","stage/test/pixi-native-density.html"}
    assert set(actual)==set(prior)|added and len(actual)==96
    assert all(actual[path]==h for path,h in prior.items())
    lines="".join(actual[p]+"  "+p+"\n" for p in sorted(actual,key=lambda p:PurePosixPath(p).parts)).encode();(root/"stage.sha256").write_bytes(lines)
    report={"scope":"native kitchen lifecycle plus responsive bounded live density preview, not full world","source":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"priorSource":"0d70ae4a56d453c01a3b306797af4865821ddba8","priorManifest":SHA(m),"manifest":SHA(lines),"preservedPaths":93,"addedPaths":{p:actual[p] for p in sorted(added)},"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False}
    (root/"provenance.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report),flush=True)
if __name__=="__main__":main()
