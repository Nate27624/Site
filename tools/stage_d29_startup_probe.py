"""Stage the exact d29 normal hardware route first, then a loopback-only instrumented software-equivalent sibling. No product edits."""
from pathlib import Path
import sys,subprocess,hashlib,json,shutil
root=Path(sys.argv[1]).resolve();frozen=Path(sys.argv[2]).resolve();out=Path(sys.argv[3]).resolve()
D29="d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b";TREE="910086c6b46a0e1f7dde5d67c84f2a870909a356"
def run(*args,cwd=frozen):return subprocess.check_output(args,cwd=cwd,text=True).strip()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert run("git","rev-parse","HEAD")==D29 and run("git","rev-parse","HEAD^{tree}")==TREE
subprocess.run([sys.executable,str(frozen/"tools/stage_native_packed_sky_regression_normal.py"),str(frozen),str(out)],check=True)
subprocess.run([sys.executable,str(frozen/"tools/stage_native_packed_sky_regression_normal.py"),str(frozen),str(out),"--verify-only"],check=True)
normal=out/"stage/test/native-packed-sky-regression-normal-entry.js";assert sha(normal)=="0181b340bd42d716db6b6ff8728bfeec002ac5ebb285d5402f4a4038e856ffd2" and normal.stat().st_size==648977
assert sha(out/"stage.sha256")=="8b46f66a254acb33bf6ae6a2f7dcc3aa18b5721612c02ad1b65206dbecf7d2ba"
# Add a diagnostic-only witness after the exact normal bundle is sealed.
runtime=frozen/"labs/world/native-world-runtime.js";src=runtime.read_text()
needle="  submitted++;ui?.afterSubmit(frame,"
assert src.count(needle)==1,"Exact draw witness insertion drift"
runtime.write_text(src.replace(needle,"  globalThis.__MATCH.capture(frame,out.commands,view);\n"+needle))
entry="labs/world/native-packed-sky-startup-probe-entry.js"
shutil.copyfile(root/entry,frozen/entry)
esbuild=frozen/"node_modules/.bin/esbuild";assert run(str(esbuild),"--version")=="0.28.2"
dest=out/"stage/test/startup-probe.js";meta=out/"startup-meta.json"
run(str(esbuild),entry,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--define:__G6_BUILD_COMMIT__={json.dumps(D29)}",f"--define:__G6_BUILD_TREE__={json.dumps(TREE)}",f"--metafile={meta}",f"--outfile={dest}")
p=json.loads(meta.read_bytes())["inputs"];n=json.loads((out/"esbuild-meta.json").read_bytes())["inputs"]
assert set(p)-{entry}==set(n)-{"labs/world/native-packed-sky-regression-normal-entry.js"},"Software measurement graph drift"
html=(out/"stage/test/native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js","startup-probe.js")
(out/"stage/test/startup-probe.html").write_text(html)
# The baseline is already sealed. Add one candidate module and sibling diagnostic to the ephemeral checkout.
variant="labs/world/native-packed-sky-startup-parallel-probe-entry.js"
shutil.copyfile(root/"labs/world/native-asset-registry.js",frozen/"labs/world/native-asset-registry.js")
shutil.copyfile(root/variant,frozen/variant)
candidate=out/"stage/test/startup-parallel-probe.js";candidateMeta=out/"startup-parallel-meta.json"
candidateSha="c92f4a8cfa22666addac459aa8fc4922ed136ab8";candidateTree="1dbcf1fcd0dbd03132d424acdbcf232ed1f3613e"
run(str(esbuild),variant,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--define:__G6_BUILD_COMMIT__={json.dumps(candidateSha)}",f"--define:__G6_BUILD_TREE__={json.dumps(candidateTree)}",f"--metafile={candidateMeta}",f"--outfile={candidate}")
q=json.loads(candidateMeta.read_bytes())["inputs"];assert set(q)-{variant}==set(p)-{entry},"Parallel candidate dependency drift"
(out/"stage/test/startup-parallel-probe.html").write_text(html.replace("startup-probe.js","startup-parallel-probe.js"))
print(json.dumps({"candidate":candidateSha,"candidateTree":candidateTree,"candidateBundle":sha(candidate),"registrySHA":sha(frozen/"labs/world/native-asset-registry.js"),"graphInputs":len(q),"sameDependencyGraphExceptEntry":True,"boundedCompressedFetchOnly":True}))
print(json.dumps({"exactBuild":D29,"tree":TREE,"normalBundle":sha(normal),"normalBytes":normal.stat().st_size,"diagnosticBundle":sha(dest),"graphInputs":len(p),"identicalModuleDependencyGraphExceptEntry":True,"softwareCorrectnessOnly":True}))
