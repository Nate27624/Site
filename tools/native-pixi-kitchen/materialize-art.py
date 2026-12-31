"""Copy exact, content-addressed kitchen art from the canonical checkout.
No network, generated-art regeneration, archive download, or Git writes.
"""
import argparse,hashlib,json,stat
from pathlib import Path,PurePosixPath
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def path_parts(n):
    p=PurePosixPath(n)
    if p.is_absolute() or p.as_posix()!=n or not p.parts or any(x in ("",".","..") for x in n.split("/")) or any(x in n for x in ("\\",":","\n","\r","\x00")):raise ValueError(f"Unsafe art path {n!r}")
    return p.parts
def read_regular(repo,n):
    p=repo
    for part in path_parts(n):
        p=p/part
        if p.is_symlink():raise ValueError(f"Linked art path {p}")
    if not stat.S_ISREG(p.lstat().st_mode):raise ValueError(f"Nonregular art path {p}")
    return p.read_bytes()
def read_assets(repo,manifest):
    rows=json.loads(manifest.read_text())["files"]
    if len(rows)!=19:raise ValueError("Unexpected kitchen art inventory")
    source_cache={};dest={};case={}
    for r in rows:
        n=r["destination"];path_parts(n)
        if not (n=="assets/layered/sky.webp" or n.startswith("test/")) or n.casefold() in case:raise ValueError(f"Unexpected destination {n}")
        case[n.casefold()]=n
        source=r["source"]
        if not (source=="assets/layered/sky.webp" or source.startswith("labs/world/art/frozen-c75/")):raise ValueError(f"Unexpected source {source}")
        if source not in source_cache:source_cache[source]=read_regular(repo,source)
        b=source_cache[source]
        if len(b)!=r["bytes"] or sha(b)!=r["sha256"] or blob(b)!=r["gitBlob"]:raise ValueError(f"Frozen art drift: {source}")
        dest[n]=b
    if len(source_cache)!=17:raise ValueError("Unexpected unique art sources")
    # Do not alter map serialization. All 3 stool paths have one stored source.
    m=json.loads(dest["test/world.json"])
    if m["depthOcclusion"]["sha256"]!=sha(dest["test/world-depth-alpha.bin"]) or m["playerCompact"]["sha256"]!=sha(dest["test/player-compact.webp"]):raise ValueError("Frozen map/art mismatch")
    if not (dest["test/stool-0-hit.bin"]==dest["test/stool-1-hit.bin"]==dest["test/stool-2-hit.bin"]):raise ValueError("Frozen stool alias mismatch")
    return dest
def stage(repo,manifest,out):
    b=read_assets(repo,manifest)
    if out.exists() or out.is_symlink():raise ValueError("New empty stage path required")
    out.mkdir(parents=True)
    for n,data in b.items():
        p=out.joinpath(*path_parts(n));p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    actual={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in out.rglob("*") if p.is_file()}
    expected={n:sha(data) for n,data in b.items()}
    if actual!=expected:raise ValueError("Staged art inventory mismatch")
    print("Verified frozen kitchen art",len(b),"paths, bytes",sum(map(len,b.values())))
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("manifest",type=Path);p.add_argument("out",type=Path,nargs="?");a=p.parse_args()
    if a.out:stage(a.repo.resolve(),a.manifest,a.out)
    else:print("Verified",len(read_assets(a.repo.resolve(),a.manifest)),"required art paths")
