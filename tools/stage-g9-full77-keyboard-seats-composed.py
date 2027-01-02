"""Stage exact composed hardware-only package; derive independent loopback correctness lanes, never deploy."""
import pathlib,hashlib,json,zipfile,shutil,subprocess,sys
P=pathlib.Path
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior="27640ac3cdb54f716be814176faacb468944d128";priorTree="1980850a4d04fdab654d94080635dab3a8955728"
candidate="b93b6d9580d83251f8df9ef8b8ab01886a297eed";candidateTree="1677ed77169027b8b60355bc96862299ceaf2bb0"
z=P("normal.zip");assert sha(z)=="ddfc6e6bc27938d4775e5bbec616c16b071d8e64f6b68876832aeba7f417131f"
with zipfile.ZipFile(z) as f:
 paths=f.namelist();assert len(paths)==len(set(paths)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in paths)
 assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall("_normal")
src=P("_normal/stage");manifest=P("_normal/stage.sha256")
assert sha(manifest)=="5cf565da010f6b78520c28fb1bbeb58f1215c1487e5926c3b825eac8cfa08d33"
expected={l.split("  ",1)[1][6:]:l.split("  ",1)[0] for l in manifest.read_text().splitlines()}
assert len(expected)==130 and expected=={p.relative_to(src).as_posix():sha(p) for p in src.rglob("*") if p.is_file()}
def git(source,*args):return subprocess.check_output(["git","-C",str(source),*args],text=True).strip()
def seal(source,commit,tree):
 assert git(source,"rev-parse","HEAD")==commit and git(source,"rev-parse","HEAD^{tree}")==tree
def bundle(source,entry,out,commit,tree,meta=None):
 args=[str((source/"node_modules/.bin/esbuild").resolve()),entry,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--legal-comments=eof","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str(out.resolve())]
 if meta:args.append("--metafile="+str(meta.resolve()))
 subprocess.run(args,cwd=source,check=True)
a=P("candidate");b=P("prior");seal(a,candidate,candidateTree);seal(b,prior,priorTree)
assert git(a,"rev-parse","HEAD^")==prior
files=git(a,"diff","--name-only","HEAD^","HEAD").splitlines()
assert sorted(files)==sorted(["labs/world/native-media-keyboard-focus.js","labs/world/native-multi-region.js","labs/world/native-packed-sky-regression-normal-entry.js","labs/world/native-shared-player-room.js","labs/world/native-world-runtime.js"]),files
e=(a/"labs/world/native-packed-sky-regression-normal-entry.js").read_text()
for check in ("privateParallelTextureDecode:true","privatePackedBinaryTransport:true","privateGlass:true","privateKeyboardMediaFocus:true","privateKeyboardSeatFocus:true","assembly.fixture.slotKeys.length===77"):
 assert check in e,check
guard=e[e.index("function identity(){"):e.index("function terminal(e)")]
assert "failIfMajorPerformanceCaveat:true" in guard and "software or virtual renderer" in guard and "softwareCorrectness" not in guard
out=P("_candidate_normal");out.mkdir();normal=out/"stage";shutil.copytree(src,normal)
rel="test/native-packed-sky-regression-normal-entry.js";meta=out/"bundle-meta.json"
bundle(a,"labs/world/native-packed-sky-regression-normal-entry.js",normal/rel,candidate,candidateTree,meta)
graph=json.loads(meta.read_text())["inputs"];assert set(graph)<=set(git(a,"ls-tree","-r","--name-only","HEAD").splitlines())
new={p.relative_to(normal).as_posix():sha(p) for p in normal.rglob("*") if p.is_file()}
assert set(new)==set(expected) and {n for n,h in expected.items() if new[n]!=h}=={rel}
(out/"stage.sha256").write_text("".join(new[n]+"  stage/"+n+"\n" for n in sorted(new)))
prov={"sourceCommit":candidate,"sourceTree":candidateTree,"baseCommit":prior,"baseArtifact":18452972335,"stageManifestSHA256":sha(out/"stage.sha256"),"normalHardwareOnly":True,"physicalDeviceVerified":False,"files":len(new),"bytes":sum(p.stat().st_size for p in normal.rglob("*") if p.is_file()),"unchangedAssetFiles":129}
(out/"provenance.json").write_text(json.dumps(prov,indent=2));print("COMPOSED_NORMAL",json.dumps(prov),flush=True)
for arm,source,commit,tree,fromstage in (("prior",b,prior,priorTree,src),("patch",a,candidate,candidateTree,normal)):
 d=P("_ab")/arm;shutil.copytree(fromstage,d)
 subprocess.run([sys.executable,"harness/tools/stage-g9-full77-keyboard-seats-observer.py",str(source)],check=True)
 lab=source/"labs/world";entry="labs/world/.g8-enhanced67-warm-entry.js"
 bundle(source,entry,d/"test/g7-coalesce.js",commit,tree)
 html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js","g7-coalesce.js")
 (d/"test/g7-coalesce.html").write_text(html)
