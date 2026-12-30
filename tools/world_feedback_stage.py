"""Build a feedback candidate against the exact previously tested direct-world stage."""
import argparse,hashlib,json,shutil,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
from world_noon_stage import parse_manifest,manifest_bytes,verify_stage
ARCHIVE="8072d5fec4f932201669def570fe163559a3563a5a81ec6aedc86b145ee4f4fb"
MANIFEST="9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30"
BASE="d932c4cc642312e5a604c6e1f463d2f0aed35cab"
def sha(data):return hashlib.sha256(data).hexdigest()
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("archive",type=Path);p.add_argument("out",type=Path);a=p.parse_args()
    repo=Path.cwd()
    assert sha(a.archive.read_bytes())==ARCHIVE
    baseline=a.out/"baseline"
    candidate=a.out/"candidate"
    assert not a.out.exists()
    with zipfile.ZipFile(a.archive) as z:
        prov=json.loads(z.read("provenance.json"));assert prov["candidateSource"]==BASE
        m=z.read("candidate/stage.sha256");assert sha(m)==MANIFEST
        rows=parse_manifest(m);assert len(rows)==81
        files=[n for n in z.namelist() if n.startswith("candidate/stage/") and not n.endswith("/")]
        assert len(files)==81 and set(files)=={"candidate/"+n for n in rows}
        for path,h in rows.items():
            b=z.read("candidate/"+path);assert sha(b)==h,path
            p=baseline/Path(path);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
        (baseline/"stage.sha256").write_bytes(m)
    verify_stage(baseline,MANIFEST)
    shutil.copytree(baseline,candidate)
    shutil.copyfile("labs/world/index.html",candidate/"stage/test/index.html")
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"labs/world/world.js","--bundle","--format=esm","--outfile="+str((candidate/"stage/test/world.js").resolve())],check=True)
    subprocess.run([sys.executable,"tools/world_profile_stamp.py",str(candidate/"stage")],check=True)
    (candidate/"stage.sha256").write_bytes(manifest_bytes(candidate))
    new=verify_stage(candidate)
    assert set(new)==set(rows)
    changed={n for n in rows if rows[n]!=new[n]}
    assert changed=={"stage/test/index.html","stage/test/world.js"},changed
    out={"baseline":BASE,"baselineManifest":MANIFEST,"candidate":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"candidateManifest":sha((candidate/"stage.sha256").read_bytes()),"changed":sorted(changed),"physicalDeviceVerified":False}
    (a.out/"provenance.json").write_text(json.dumps(out,indent=2)+"\n");print(out)
if __name__=="__main__":main()
