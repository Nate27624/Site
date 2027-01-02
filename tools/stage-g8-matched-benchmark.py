"""Prepare sealed A/B stages from exact GitHub artifacts without deployment."""
import pathlib,shutil,hashlib,zipfile,subprocess,json
P=pathlib.Path;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def unpack(file,root,digest):
 assert sha(P(file))==digest
 with zipfile.ZipFile(file) as z:
  names=z.namelist();assert len(names)==len(set(names)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in names)
  assert all((f.external_attr>>16)&0o170000!=0o120000 for f in z.infolist())
  z.extractall(root)
unpack("g7.zip","_g7","8072f3c49065c1eab3f5d4808436de6c772288dc0ec345a310040b6e8b7adcdb")
unpack("g8.zip","_g8","23000533358c8f76558f576b76605410041ef5557900b8cfbe1ad0a1f556ad3f")
old=P("_g7");assert sha(old/"stage.sha256")=="3d7a6012e15ee121dcc7b004bb7d44e72325258285cf7f1c3e265f276ea60fa6"
assert {r.split("  ",1)[1]:r.split("  ",1)[0] for r in (old/"stage.sha256").read_text().splitlines()}=={p.relative_to(old).as_posix():sha(p) for p in (old/"stage").rglob("*") if p.is_file()}
arms=P("_ab");arms.mkdir();shutil.copytree(old/"stage",arms/"g7");shutil.copytree(P("_g8/patch"),arms/"g8")
ids={"g7":("9ce96dcdcde5836d88d95d021e5dc19822e32a3a","9c0a26e5519e74f06f6eae9714b92220907e218e"),"g8":("4a367796e1068f6583742a725f5238a834fa59d4","02210628c12e9d179901b4cc37931862569bf672")}
for arm,(commit,tree) in ids.items():
 src=P(arm);assert subprocess.check_output(["git","-C",arm,"rev-parse","HEAD"],text=True).strip()==commit
 assert subprocess.check_output(["git","-C",arm,"rev-parse","HEAD^{tree}"],text=True).strip()==tree
 d=arms/arm;assert sha(d/"frozen-art-manifest.json")=="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
 if arm=="g8":
  assert sha(d/"test/gear-variant/world.json")=="3ef88259cdd55f641e26a4552e2da99da017f1236301aa6125273835feac2183"
  assert sha(d/"test/projector-variant/house-3.webp")=="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873"
  assert sha(d/"test/gear-variant/table-consolidated-2.webp")=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
  assert (d/"test/gear-variant/gear-cels.webp").exists() and (d/"test/threshold-cels/threshold-pulse-0.webp").exists()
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
 q=src/"labs/world/.g8-matched-benchmark.js";q.write_text(s)
 html=(src/"labs/world/native-packed-sky-regression-normal.html").read_text()
 (d/"test/g8-benchmark.html").write_text(html.replace("native-packed-sky-regression-normal-entry.js","g8-benchmark.js"))
 subprocess.run([str((src/"node_modules/.bin/esbuild").resolve()),"labs/world/.g8-matched-benchmark.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str((d/"test/g8-benchmark.js").resolve())],cwd=src,check=True)
