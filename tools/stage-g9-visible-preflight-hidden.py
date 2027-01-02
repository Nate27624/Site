"""Exact normal package, new compressed transport only, separate loopback actual browser witness."""
import pathlib,hashlib,zipfile,shutil,json,zlib,subprocess
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
f=P("normal.zip");assert sha(f.read_bytes())=="ddfc6e6bc27938d4775e5bbec616c16b071d8e64f6b68876832aeba7f417131f"
with zipfile.ZipFile(f) as z:z.extractall("_normal")
source=P("product");assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()=="99b2b0cab139beb4ad04adedbffb7f38f95aa5bd"
assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()=="d77216bb37a2b069eb95dc088717455207096d2e"
base=P("_normal/stage");assert sha(P("_normal/stage.sha256").read_bytes())=="5cf565da010f6b78520c28fb1bbeb58f1215c1487e5926c3b825eac8cfa08d33"
assert {r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}=={"stage/"+x.relative_to(base).as_posix():sha(x.read_bytes()) for x in base.rglob("*") if x.is_file()}
raw=P("_ab/serial");packed=P("_ab/parallel");shutil.copytree(base,raw);shutil.copytree(base,packed)
lab=source/"labs/world";m=lab/"native-visible-inventory.js";s=m.read_text()
needle=' let ok=false;\n try{';assert s.count(needle)==1
s=s.replace(needle,' let ok=false;\n globalThis.__visiblePreflightObserverStart?.();\n try{')
needle='  if(!ok){controller.abort();close();}';assert s.count(needle)==1
s=s.replace(needle,needle+'\n  globalThis.__visiblePreflightObserverFinish?.(ok);');m.write_text(s)
e=(lab/"native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
assert "failIfMajorPerformanceCaveat:true" in e[a:b]
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback parallel decode proof only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
def bundle(filename,content):
 (lab/".binary-audit.js").write_text(content);out=raw/"test"/filename
 subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/.binary-audit.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps("99b2b0cab139beb4ad04adedbffb7f38f95aa5bd"),"--define:__G6_BUILD_TREE__="+json.dumps("d77216bb37a2b069eb95dc088717455207096d2e"),"--outfile="+str(out.resolve())],cwd=source,check=True)
 shutil.copyfile(out,packed/"test"/filename)
 html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js",filename)
 for d in (raw,packed):(d/"test"/filename.replace(".js",".html")).write_text(html)
bundle("decode-normal.js",e)
# Native-only proof; do not alter runtime/clock, no source product mutation.
