"""Materialize only a checksum-pinned normal hardware-only candidate; no publish."""
import hashlib,json,pathlib,shutil,subprocess,sys,zipfile
P=pathlib.Path
oldzip,proofzip,source,sel,frozen,out=map(P,sys.argv[1:])
stage=out/"stage";out.mkdir();sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def extract(p,dest,expected):
 assert sha(p)==expected
 with zipfile.ZipFile(p) as z:
  names=z.namelist();assert len(names)==len(set(names)) and all(not P(name).is_absolute() and ".." not in P(name).parts and "\\" not in name for name in names)
  assert all(not ((f.external_attr>>16)&0o170000)==0o120000 for f in z.infolist())
  z.extractall(dest)
extract(oldzip,P("_original_g7"),"8072f3c49065c1eab3f5d4808436de6c772288dc0ec345a310040b6e8b7adcdb")
extract(proofzip,P("_candidate_ab"),"87a3f17d04d4c3c1ccc1fa26f00cca8e44a356b1359bae3ed54ff336da3a6abf")
old=P("_original_g7");oldstage=old/"stage";proof=P("_candidate_ab/patch")
assert proof.is_dir()
manifest=old/"stage.sha256";assert sha(manifest)=="3d7a6012e15ee121dcc7b004bb7d44e72325258285cf7f1c3e265f276ea60fa6"
expected={r.split("  ",1)[1]:r.split("  ",1)[0] for r in manifest.read_text().splitlines()}
assert len(expected)==100 and expected=={p.relative_to(old).as_posix():sha(p) for p in oldstage.rglob("*") if p.is_file()}
assert sum(p.stat().st_size for p in oldstage.rglob("*") if p.is_file())==11872567
selected=json.loads(sel.read_text());rows=selected["rows"];added=[]
shutil.copytree(oldstage,stage)
for row in rows:
 path=row["destination"];src=proof/path;dst=stage/path
 assert src.is_file() and sha(src)==row["sha256"],path
 if "bytes" in row:assert src.stat().st_size==row["bytes"],path
 if dst.exists():assert sha(dst)==row["sha256"],path
 else:dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);added.append(path)
for path in selected["remove"]:
 assert (stage/path).is_file() and not (proof/path).exists(),path
 (stage/path).unlink()
assert sha(oldstage/"test/base-consolidated-0.webp")==selected["canonicalVaultSha256"]
assert not (stage/"test/base-consolidated-0.webp").exists() and sha(stage/"test/sakura-variant/base-consolidated-0.webp")=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"
assert not (stage/"test/base-0.webp").exists() and sha(stage/"test/west-isle-variant/base-0.webp")=="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129"
assert sha(stage/"test/roof-variant/dome-rail-endpoints.webp")=="5c6b26cb08ceb2d69184d1fcb28e117d352eb8907d74ec30d93692d0426a8537"
assert not (stage/selected["unusedVaultWhole"]).exists()
assert not (stage/"test/beam-variant/house-3.webp").exists() and (stage/"test/projector-variant/house-3.webp").is_file()
assert not (stage/"test/study-workshop-variant/table-consolidated-2.webp").exists() and (stage/"test/gear-variant/table-consolidated-2.webp").is_file()
assert sha(stage/"frozen-art-manifest.json")=="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
# The only HTML and JavaScript changes originate from exact normal source.
html=stage/"test/native-packed-sky-regression-normal.html";shutil.copyfile(source/"labs/world/native-packed-sky-regression-normal.html",html)
bundle=stage/"test/native-packed-sky-regression-normal-entry.js";meta=out/"bundle-meta.json"
commit=subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip();tree=subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()
assert commit=="cb32a668030b67c8d506b1e27d89f0acac59473d" and tree=="c9bae76c4427ff45a4cc9dad65eaf794335890d1"
subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/native-packed-sky-regression-normal-entry.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--legal-comments=eof","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--metafile="+str(meta.resolve()),"--outfile="+str(bundle.resolve())],cwd=source,check=True)
graph=json.loads(meta.read_text())["inputs"]
tracked=set(subprocess.check_output(["git","-C",str(source),"ls-tree","-r","--name-only","HEAD"],text=True).splitlines())
assert set(graph)<=tracked and all(not any(p.startswith(".") for p in P(name).parts) for name in graph)
s=bundle.read_text();normalSource=(source/"labs/world/native-packed-sky-regression-normal-entry.js").read_text()
identity=normalSource[normalSource.index("function identity(){"):normalSource.index("function terminal(e)")]
assert "failIfMajorPerformanceCaveat:true" in identity and "software or virtual renderer" in identity and "softwareCorrectness" not in identity and "Loopback correctness only" not in identity
checks={"commit":commit in s,"tree":tree in s,"hardwareGuard":("failIfMajorPerformanceCaveat:!0" in s or "failIfMajorPerformanceCaveat:true" in s),"softwareRefusal":"software or virtual renderer" in s,"noLoopbackOverride":"Loopback correctness only" not in s}
assert all(checks.values()),checks
assert not any(x in s for x in ["__coalesceProofMode","__pixelBudgetMeasure","__portalTestWall","__studyProofMode","__ownerRuntimeSnapshot","__audioWitness"])
after={p.relative_to(stage).as_posix():sha(p) for p in stage.rglob("*") if p.is_file()}
oldfiles={p.relative_to(oldstage).as_posix():sha(p) for p in oldstage.rglob("*") if p.is_file()}
allow={"test/native-packed-sky-regression-normal.html","test/native-packed-sky-regression-normal-entry.js"}
assert all(after.get(n)==h for n,h in oldfiles.items() if n not in allow and n not in selected["remove"])
assert set(after)-set(oldfiles)==set(added) and set(oldfiles)-set(after)==set(selected["remove"])
assert not any(n.endswith((".py",".jsonl",".log")) or "proof" in n.lower() or "g7-coalesce" in n for n in added)
(out/"stage.sha256").write_text("".join(after[n]+"  stage/"+n+"\n" for n in sorted(after)))
prov={"sourceCommit":commit,"sourceTree":tree,"normalHardwareOnly":True,"physicalDeviceVerified":False,"optInDiagnosticFlags":["profile=1","profile=1&gpuPasses=1"],"graphInputs":sorted(graph),"baseArtifact":18437160132,"selectedAssetArtifact":18450467355,"addedPaths":sorted(added),"unusedPredecessorRemovals":selected["remove"],"files":len(after),"bytes":sum(p.stat().st_size for p in stage.rglob("*") if p.is_file()),"stageManifestSHA256":sha(out/"stage.sha256")}
(out/"provenance.json").write_text(json.dumps(prov,indent=2))
# Dry-run additive namespace only, frozen 2344 existing bytes remain identical.
assert subprocess.check_output(["git","-C",str(frozen),"rev-parse","HEAD"],text=True).strip()=="2a6b2e0164b7a64fc4537d3c0b0ad4814ffc6d67"
assert sha(frozen/"PUBLIC.sha256")=="356b4b5e4011a28e3dc7e9bda7945956b357b11d28d30f9bdc1667e2ccc55855"
preserved={r[73:]:r[:64] for r in (frozen/"PUBLIC.sha256").read_text().splitlines() if r[64:73]=="  public/"}
assert len(preserved)==2344 and not any(x.startswith("g8/") for x in preserved)
assert preserved=={p.relative_to(frozen/"public").as_posix():sha(p) for p in (frozen/"public").rglob("*") if p.is_file()}
merged=P("_dryrun_public");shutil.copytree(frozen/"public",merged);shutil.copytree(stage,merged/"g8")
shutil.copyfile(merged/"g7/index.html",merged/"g8/index.html");assert sha(merged/"g8/index.html")=="b7398b5a4628855a8a49132690010339962b6ebcbb1766aa91644391461eed2d"
current={p.relative_to(merged).as_posix():sha(p) for p in merged.rglob("*") if p.is_file()}
assert all(current.get(n)==h for n,h in preserved.items()) and len(current)==len(preserved)+len(after)+1 and all(n.startswith("g8/") for n in set(current)-set(preserved))
(out/"preservation.json").write_text(json.dumps({"allExistingBytesPreserved":True,"oldPaths":len(preserved),"newPaths":len(after)+1,"dryRunOnly":True},indent=2))
print("NORMAL_STAGE",json.dumps({k:v for k,v in prov.items() if k!="graphInputs"}))
