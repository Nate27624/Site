"""Stage exact composed hardware-only package; derive independent loopback correctness lanes, never deploy."""
import pathlib,hashlib,json,zipfile,shutil,subprocess,sys
P=pathlib.Path
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior="7906be3f5bf07f394fe7525b568d51b862a7c9a5";priorTree="f4028b878d53c599bdfb0d4b95688f9b26604ef8"
candidate="376200f9e3d7632ed45df8e2efce58de8cea87c5";candidateTree="ad8605e87939fb3d8d216d8a1c9aaa54f369e792"
z=P("normal.zip");assert sha(z)=="c2be79b7ffed2449615735484b54947355730499c25005f1b95bc3389d322474"
with zipfile.ZipFile(z) as f:
 paths=f.namelist();assert len(paths)==len(set(paths)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in paths)
 assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall("_normal")
src=P("_normal/stage");manifest=P("_normal/stage.sha256")
assert sha(manifest)=="038bae812afb3f68370698ac8693eaa489c6efb3a08f098fedb3fdb1d933ff53"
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
assert sorted(files)==["labs/world/native-media-keyboard-focus.js","labs/world/native-multi-region.js","labs/world/native-packed-sky-regression-normal-entry.js","labs/world/native-persistent-tv-room.js","labs/world/native-shared-player-room.js","labs/world/native-world-runtime.js"],files
assert git(a,"rev-parse","HEAD:labs/world/native-entry-profile.js")=="7bcb55b51fad35c5fb1a467a67f3c76c25bfaaf8"
assert git(a,"rev-parse","HEAD:labs/world/native-visible-inventory.js")=="6cd923f1fce17b19d4158a90bf87fbc10b8f52d4"
assert git(a,"rev-parse","HEAD:labs/world/gpu-packed-backend.js")=="d5d8eb8d1463c14f9961ffa00174811c51323d85"
e=(a/"labs/world/native-packed-sky-regression-normal-entry.js").read_text()
for check in ("privateParallelTextureDecode:false","return parallelVisibleInventory({signal,gate})","privatePackedBinaryTransport:true","privateGlass:true","privateKeyboardMediaFocus:true","privateKeyboardSeatFocus:true","privateKeyboardLoungeFocus:true","privatePackedInventory:true"):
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
prov={"sourceCommit":candidate,"sourceTree":candidateTree,"baseCommit":prior,"baseArtifact":18455316770,"stageManifestSHA256":sha(out/"stage.sha256"),"normalHardwareOnly":True,"physicalDeviceVerified":False,"files":len(new),"bytes":sum(p.stat().st_size for p in normal.rglob("*") if p.is_file()),"unchangedAssetFiles":129}
(out/"provenance.json").write_text(json.dumps(prov,indent=2));print("COMPOSED_NORMAL",json.dumps(prov),flush=True)
for arm,source,commit,tree,fromstage in (("prior",b,prior,priorTree,src),("patch",a,candidate,candidateTree,normal)):
 d=P("_ab")/arm;shutil.copytree(fromstage,d)
 subprocess.run([sys.executable,"harness/tools/stage-g9-lounge-keyboard-observer.py",str(source)],check=True)
 lab=source/"labs/world";entry="labs/world/.g8-enhanced67-warm-entry.js"
 bundle(source,entry,d/"test/g7-coalesce.js",commit,tree)
 html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js","g7-coalesce.js")
 (d/"test/g7-coalesce.html").write_text(html)
