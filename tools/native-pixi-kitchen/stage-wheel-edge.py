"""Build the optional native wheel-edge correctness arm. No public route changes."""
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
    test=root/"stage/test"
    entry=test/"pixi-native-entry-matched.js";raw=test/"raw-native-kitchen-backend.mjs"
    old=b"project:hr});u=raw.draw";new=b'project:hr,wheelEdgeAA:H&&ne.get("wheelAA")==="1"});u=raw.draw'
    assert SHA(entry.read_bytes())=="44c4ce76225e7f7b9a2fd430bb6dcdd983e61165f6b0812f3a5fc1c9d4d79804"
    b=entry.read_bytes();assert b.count(old)==1;entry.write_bytes(b.replace(old,new));assert SHA(entry.read_bytes())=="56939070973cbe1e91de5a7d0d899dc3cec05fc21372b72c23dd180c6784f959"
    subprocess.run(["node","tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild","labs/world/raw-native-kitchen-backend.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--outfile="+str(raw)],check=True)
    assert SHA(raw.read_bytes())=="12a5ff36ee93e272ffa763678803f7011a10a3b57fd631fb8eb23b6ed2246e70"
    actual={f.relative_to(root).as_posix():SHA(f.read_bytes()) for f in (root/"stage").rglob("*") if f.is_file()}
    assert set(actual)==set(prior)
    changed={path for path in prior if prior[path]!=actual[path]}
    assert changed=={"stage/test/pixi-native-entry-matched.js","stage/test/raw-native-kitchen-backend.mjs"}
    lines="".join(actual[p]+"  "+p+"\n" for p in sorted(actual,key=lambda p:PurePosixPath(p).parts)).encode();(root/"stage.sha256").write_bytes(lines)
    report={"scope":"wheel edge coverage correctness only; default off","source":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"priorSource":"78044fdb78fd7c31cfc732e3292e629230dfd996","priorManifest":SHA(m),"manifest":SHA(lines),"preservedPaths":89,"changed":{p:actual[p] for p in sorted(changed)},"performanceMeasured":False,"releaseGatePass":False}
    (root/"provenance.json").write_text(json.dumps(report,indent=2)+"\n")
if __name__=="__main__":main()
