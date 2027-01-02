"""Exact sealed full70 selected art, test-only local software admission."""
import pathlib,shutil,hashlib,zipfile,subprocess,json
P=pathlib.Path;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
zip=P("selected.zip");assert sha(zip)=="23000533358c8f76558f576b76605410041ef5557900b8cfbe1ad0a1f556ad3f"
with zipfile.ZipFile(zip) as z:
 names=z.namelist();assert len(names)==len(set(names)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in names)
 z.extractall("_selected")
src=P("product");d=P("_stage");shutil.copytree(P("_selected/patch"),d)
commit="b84f26721b0b6edb4df3a7a2941dc0e08776dcd4";tree="ce38a887e5f1123a06b61f566929dbb8b0f12241"
assert subprocess.check_output(["git","-C",str(src),"rev-parse","HEAD"],text=True).strip()==commit
assert subprocess.check_output(["git","-C",str(src),"rev-parse","HEAD^{tree}"],text=True).strip()==tree
assert sha(d/"test/gear-variant/world.json")=="3ef88259cdd55f641e26a4552e2da99da017f1236301aa6125273835feac2183"
assert sha(d/"test/projector-variant/house-3.webp")=="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873"
s=(src/"labs/world/native-packed-sky-regression-normal-entry.js").read_text()
a=s.index("function identity(){");b=s.index("function terminal(e)",a)
assert "failIfMajorPerformanceCaveat:true" in s[a:b]
# Only hardware-admission bypass for local SwiftShader; no clock, profile, runtime, or input instrumentation modifications.
s=s[:a]+'''function identity(){
if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback benchmark only");
const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+s[b:]
q=src/"labs/world/.g8-profile-actual.js";q.write_text(s)
html=(src/"labs/world/native-packed-sky-regression-normal.html").read_text()
(d/"test/g8-profile.html").write_text(html.replace("native-packed-sky-regression-normal-entry.js","g8-profile.js"))
subprocess.run([str((src/"node_modules/.bin/esbuild").resolve()),"labs/world/.g8-profile-actual.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str((d/"test/g8-profile.js").resolve())],cwd=src,check=True)
