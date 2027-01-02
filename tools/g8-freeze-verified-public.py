"""Reconstruct exact publicly verified G8 snapshot and compare every byte to deployed Pages artifact."""
import hashlib,json,pathlib,zipfile,tarfile,io,shutil
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest();digest=lambda p:sha(p.read_bytes())
freeze=P("freeze");root=freeze/"public";manifest=freeze/"PUBLIC.sha256"
assert digest(manifest)=="356b4b5e4011a28e3dc7e9bda7945956b357b11d28d30f9bdc1667e2ccc55855"
old={r[73:]:r[:64] for r in manifest.read_text().splitlines() if r[64:73]=="  public/"}
assert len(old)==2344 and old=={p.relative_to(root).as_posix():digest(p) for p in root.rglob("*") if p.is_file()}
assert not (root/"g8").exists()
z=P("candidate.zip");assert digest(z)=="7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b"
with zipfile.ZipFile(z) as f:
 names=f.namelist();assert len(names)==len(set(names)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in names)
 assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall("_candidate")
src=P("_candidate/stage");assert digest(P("_candidate/stage.sha256"))=="adc8d7eec552a271b006292e8ea9a6cf31d32e611ec4aa4cfbef99912fad3198"
assert {r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_candidate/stage.sha256").read_text().splitlines()}=={"stage/"+x.relative_to(src).as_posix():digest(x) for x in src.rglob("*") if x.is_file()}
shutil.copytree(src,root/"g8");shutil.copyfile(root/"g7/index.html",root/"g8/index.html")
updated={p.relative_to(root).as_posix():digest(p) for p in root.rglob("*") if p.is_file()};assert len(updated)==2472 and all(updated.get(n)==h for n,h in old.items()) and all(n.startswith("g8/") for n in set(updated)-set(old))
z=P("deployed.zip");assert digest(z)=="a0de8444ccc1a7d8bd0c8062146b8fb0c4ce7bb9b290151d4c7d5b8f69f257f3"
with zipfile.ZipFile(z) as f:
 names=f.namelist();tarname=[n for n in names if n.endswith(".tar")];assert len(tarname)==1,names
 raw=f.read(tarname[0])
 with tarfile.open(fileobj=io.BytesIO(raw),mode="r:*") as t:
  seen={}
  for m in t:
   n=m.name.removeprefix("./")
   if m.isdir():continue
   assert m.isfile() and n and not P(n).is_absolute() and ".." not in P(n).parts and n not in seen,(m.name,m.type)
   seen[n]=sha(t.extractfile(m).read())
assert seen==updated,(len(seen),len(updated),list(set(seen)^set(updated))[:10])
manifest.write_text("".join(updated[n]+"  public/"+n+"\n" for n in sorted(updated)))
(freeze/"SNAPSHOT.md").write_text("# Frozen verified public Pages tree\n\nExact 2472 public paths deployed in run 53263511633 from main 5b3bd51ef8ae88cb632df96e4a6c2668dcb70959. Source cb32a668030b67c8d506b1e27d89f0acac59473d, separate G8 test preview only. Original 2344 public paths preserved. Verified every deployed artifact file SHA against this tree.\n")
print("FROZEN_TREE",json.dumps({"paths":len(updated),"oldPreserved":len(old),"new":len(updated)-len(old),"manifestSHA256":digest(manifest),"deployedArtifactExact":True}))
