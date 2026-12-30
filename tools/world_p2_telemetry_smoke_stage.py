"""Verify and serve exact 2c7 stage under the nested p2 test route. No publish."""
import argparse,hashlib,json,zipfile
from pathlib import Path,PurePosixPath

ARTIFACT=18271350512
ARCHIVE="a1d45fc936101eedb89c3f943d4113d78258ba1709225427015a81c88d9160bc"
SOURCE="2c7b8e6306ad364c2206ffff76cc267fbf556d5c"
MANIFEST="804cb092e77df3d81f8793e07295ec2bcd3b69e3a6ece838f579e541510d1a0d"
BUILD="d22356d1b86f52bd2f3759344f691c5da7f9b4b9d7571796fcacfddd2873ca4d"
ASSETS="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
SHA=lambda x:hashlib.sha256(x).hexdigest()
def require(condition,message):
    if not condition:raise ValueError(message)
def stage(archive,serve,evidence):
    require(not serve.exists(),"Serve directory already exists")
    require(SHA(archive.read_bytes())==ARCHIVE,"Incorrect exact archive")
    with zipfile.ZipFile(archive) as z:
        names=z.namelist()
        require(len(names)==len(set(names)),"Duplicate archive paths")
        p=json.loads(z.read("provenance.json"))
        require(p["candidateSource"]==SOURCE and p["candidateStageSha"]==MANIFEST and p["candidateBuild"]==BUILD and p["assetFingerprint"]==ASSETS,"Wrong exact stage provenance")
        require(p["physicalDeviceVerified"] is False and p["releaseGatePass"] is False,"Stage must not claim physical or release qualification")
        raw=z.read("stage.sha256")
        require(SHA(raw)==MANIFEST,"Wrong stage manifest")
        entries={}
        for line in raw.decode().splitlines():
            h,name=line.split("  ",1)
            rel=PurePosixPath(name)
            require(name==rel.as_posix() and rel.parts[0]=="stage" and len(rel.parts)>1 and all(q not in (".","..","") for q in rel.parts) and not any(q in name for q in ("\\",":")),"Invalid stage path")
            require(name not in entries,"Duplicate manifest name")
            entries[name]=h
        require(len(entries)==82 and len(entries)==len({n.casefold() for n in entries}) and set(entries)=={n for n in names if n.startswith("stage/") and not n.endswith("/")},"Wrong exact inventory")
        require(entries["stage/test/world.js"]==BUILD,"Wrong runtime hash")
        require("stage/test/index.html" in entries,"Missing exact route")
        route=serve/"Site"/"p2"
        for name,h in entries.items():
            body=z.read(name)
            require(SHA(body)==h,"Stage file mismatch: "+name)
            dst=route.joinpath(*PurePosixPath(name).parts[1:])
            dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(body)
        require(b"function tick(ms)" in (route/"test/world.js").read_bytes(),"Expected exact named native RAF tick unavailable")
        require(("realm-build\" content=\""+BUILD).encode() in (route/"test/index.html").read_bytes(),"Missing exact build stamp")
        require(("realm-asset-set\" content=\""+ASSETS).encode() in (route/"test/index.html").read_bytes(),"Missing exact asset stamp")
    actual={f.relative_to(route).as_posix():SHA(f.read_bytes()) for f in route.rglob("*") if f.is_file()}
    require(actual=={n.removeprefix("stage/"):h for n,h in entries.items()},"Nested p2 served inventory differs from exact stage")
    evidence.parent.mkdir(parents=True,exist_ok=True)
    report={"source":SOURCE,"artifact":ARTIFACT,"archiveSha":ARCHIVE,"stageSha":MANIFEST,"build":BUILD,"assets":ASSETS,
        "allStageFilesVerified":82,"route":"/Site/p2/test/?measure=1","testOnly":True,"physicalDeviceVerified":False,"releaseGatePass":False}
    evidence.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("archive",type=Path);p.add_argument("serve",type=Path);p.add_argument("evidence",type=Path)
    a=p.parse_args();stage(a.archive,a.serve,a.evidence)
