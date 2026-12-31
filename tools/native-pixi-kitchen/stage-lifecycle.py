"""Build isolated lifecycle-aware native kitchen route from exact frozen test art.
All previous matched-stage paths are preserved. Not a publication.
"""
import argparse,hashlib,json,subprocess,zipfile
from pathlib import Path,PurePosixPath
SHA=lambda b:hashlib.sha256(b).hexdigest()
def main():
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("output",type=Path);a=p.parse_args()
    assert SHA(a.archive.read_bytes())=="8744b805cb70830b0d7587a754f586257dc600d3498e01162aba70e44cfb7016"
    root=a.output.resolve();assert not root.exists();root.mkdir()
    with zipfile.ZipFile(a.archive) as z:
        m,p,o=(z.read(n) for n in ("stage.sha256","pixi.sha256","original.sha256"))
        assert SHA(m)=="3360e3afcb72d8d681eb577db8eb725246d4dcec0fd95e110415604c99431044"
        assert SHA(p)=="ed46c267c5999d88da898212e3b738f757fea8561d6fec0bde5524837d6b2fd2"
        assert SHA(o)=="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
        parse=lambda b:{p:h for h,p in (l.split(maxsplit=1) for l in b.decode().splitlines())}
        prior,pixi,original=map(parse,(m,p,o))
        assert len(prior)==91 and len(pixi)==88 and len(original)==85
        assert all(prior[p]==h for p,h in pixi.items()) and all(pixi[p]==h for p,h in original.items())
        assert json.loads(z.read("provenance.json"))["source"]=="78044fdb78fd7c31cfc732e3292e629230dfd996"
        for path,h in prior.items():
            q=PurePosixPath(path);assert path.startswith("stage/") and not q.is_absolute() and ".." not in q.parts
            data=z.read(path);assert SHA(data)==h
            dst=root.joinpath(*q.parts);dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(data)
        (root/"prior.sha256").write_bytes(m);(root/"original.sha256").write_bytes(o)
    test=root/"stage/test";entry=test/"pixi-native-entry-lifecycle.js"
    subprocess.run(["node","tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild","labs/world/pixi-native-entry-lifecycle-free.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--external:./pixi.vendor.mjs","--external:./raw-native-kitchen-backend.mjs","--outfile="+str(entry)],check=True)
    html=(test/"pixi-native-matched.html").read_bytes()
    assert html.count(b"pixi-native-entry-matched.js")==1
    (test/"pixi-native-lifecycle.html").write_bytes(html.replace(b"pixi-native-entry-matched.js",b"pixi-native-entry-lifecycle.js"))
    actual={f.relative_to(root).as_posix():SHA(f.read_bytes()) for f in (root/"stage").rglob("*") if f.is_file()}
    added={"stage/test/pixi-native-entry-lifecycle.js","stage/test/pixi-native-lifecycle.html"}
    assert set(actual)==set(prior)|added and len(actual)==93
    assert all(actual[path]==h for path,h in prior.items())
    lines="".join(actual[p]+"  "+p+"\n" for p in sorted(actual,key=lambda p:PurePosixPath(p).parts)).encode();(root/"stage.sha256").write_bytes(lines)
    report={"scope":"native lifecycle kitchen preview experiment, not full world","source":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"priorSource":"78044fdb78fd7c31cfc732e3292e629230dfd996","priorManifest":SHA(m),"manifest":SHA(lines),"preservedPaths":91,"addedPaths":{p:actual[p] for p in sorted(added)},"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False}
    (root/"provenance.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report),flush=True)
if __name__=="__main__":main()
