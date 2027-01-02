"""Stage exact composed hardware-only package; derive independent loopback correctness lanes, never deploy."""
import pathlib,hashlib,json,zipfile,shutil,subprocess,sys
P=pathlib.Path
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior="956f64a593b1077ba7449f505e822646fce84e16";priorTree="1f5a69abcf184f1246a1c4399e6daede96e26d84"
candidate="9ae2b17bd72836667eaaa46df336bc378e1ebcc7";candidateTree="32e664da16cfb66e696e1eb12b7d9462c14424c1"
z=P("normal.zip");assert sha(z)=="43e3cffcb495b32d734e9f5c1e8bd0ff11fdadc69d3976d4cf3fecc2fa0240b2"
with zipfile.ZipFile(z) as f:
 paths=f.namelist();assert len(paths)==len(set(paths)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in paths)
 assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall("_normal")
src=P("_normal/stage");manifest=P("_normal/stage.sha256")
assert sha(manifest)=="fef3969c90c69a76b5c90bb8307a30831d51df0158d6e8825914bc9c5fa66b45"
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
assert sorted(files)==["labs/world/native-entry-profile.js","labs/world/native-packed-sky-regression-normal-entry.js","labs/world/native-visible-inventory.js"],files
assert git(a,"rev-parse","HEAD:labs/world/native-entry-profile.js")=="7bcb55b51fad35c5fb1a467a67f3c76c25bfaaf8"
assert git(a,"rev-parse","HEAD:labs/world/native-visible-inventory.js")=="6cd923f1fce17b19d4158a90bf87fbc10b8f52d4"
assert git(a,"rev-parse","HEAD:labs/world/gpu-packed-backend.js")=="d5d8eb8d1463c14f9961ffa00174811c51323d85"
e=(a/"labs/world/native-packed-sky-regression-normal-entry.js").read_text()
for check in ("privateParallelTextureDecode:false","return parallelVisibleInventory({signal,gate})","privatePackedBinaryTransport:true","privateGlass:true","privateKeyboardMediaFocus:true","privateKeyboardSeatFocus:true","assembly.fixture.slotKeys.length===77"):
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
prov={"sourceCommit":candidate,"sourceTree":candidateTree,"baseCommit":prior,"baseArtifact":18454931044,"stageManifestSHA256":sha(out/"stage.sha256"),"normalHardwareOnly":True,"physicalDeviceVerified":False,"files":len(new),"bytes":sum(p.stat().st_size for p in normal.rglob("*") if p.is_file()),"unchangedAssetFiles":129}
(out/"provenance.json").write_text(json.dumps(prov,indent=2));print("COMPOSED_NORMAL",json.dumps(prov),flush=True)
for arm,source,commit,tree,fromstage in (("prior",b,prior,priorTree,src),("patch",a,candidate,candidateTree,normal)):
 d=P("_ab")/arm;shutil.copytree(fromstage,d)
 subprocess.run([sys.executable,"harness/tools/stage-g9-final-unified-observer.py",str(source)],check=True)
 lab=source/"labs/world";entry="labs/world/.g8-enhanced67-warm-entry.js"
 bundle(source,entry,d/"test/g7-coalesce.js",commit,tree)
 html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js","g7-coalesce.js")
 (d/"test/g7-coalesce.html").write_text(html)
 if arm=="prior":
  # Matched test-only baseline: exact 956f observer minus registry concurrency only, sequential visible preflight unchanged.
  srcEntry=source/entry;serialEntry=srcEntry.with_name(".serial-cold-entry.js");oldEntry=srcEntry.read_text();assert oldEntry.count("privateParallelTextureDecode:true")==1
  serialEntry.write_text(oldEntry.replace("privateParallelTextureDecode:true","privateParallelTextureDecode:false"))
  bundle(source,"labs/world/.serial-cold-entry.js",d/"test/serial-cold.js",commit,tree)
  (d/"test/serial-cold.html").write_text(html.replace("g7-coalesce.js","serial-cold.js"))

 # Separate identity-only hidden retry observer with real allocation tracking.
 shutil.copyfile(P("harness/tools/g8-memory-ledger.js"),d/"test/g8-memory-ledger.js")
 (d/"test/memory.html").write_text(html.replace('<script type="module"',"<script src='g8-memory-ledger.js'></script>"+'<script type="module"',1))

 if arm!="patch":continue
 # Independent pre/post proof has its own test hooks and separate entry; product and normal observer bundles have already been emitted.
 subprocess.run([sys.executable,str(P("harness/tools/stage-g9-final-unified-construction.py").resolve())],cwd=source,check=True)
 bundle(source,"labs/world/.g8-memory-actual.js",d/"test/construction.js",commit,tree)
 (d/"test/construction.html").write_text(html.replace("g7-coalesce.js","construction.js").replace('<script type="module"',"<script src='g8-memory-ledger.js'></script>"+'<script type="module"',1))
