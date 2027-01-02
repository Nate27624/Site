"""Exact normal package, new compressed transport only, separate loopback actual browser witness."""
import pathlib,hashlib,zipfile,shutil,json,zlib,subprocess
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
f=P("normal.zip");assert sha(f.read_bytes())=="7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b"
with zipfile.ZipFile(f) as z:z.extractall("_normal")
source=P("product");assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()=="fbb80eceb930b46c7198abc8b2b2ebb56c17b8a1"
assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()=="402e0fb09d3ab281879aee62932812d280ffe467"
base=P("_normal/stage");assert sha(P("_normal/stage.sha256").read_bytes())=="adc8d7eec552a271b006292e8ea9a6cf31d32e611ec4aa4cfbef99912fad3198"
assert {r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}=={"stage/"+x.relative_to(base).as_posix():sha(x.read_bytes()) for x in base.rglob("*") if x.is_file()}
raw=P("_ab/raw");packed=P("_ab/packed");shutil.copytree(base,raw);shutil.copytree(base,packed)
pins=json.loads('''{"test/gear-variant/gear-hit.bin":{"destination":"test/packed-binary/gear-hit.bin.zlib","rawBytes":106352,"rawSha256":"4330962bfbb3155f897d4bdaff8563c4cf7d6172f18f69aeddb787ff2a81e6cf","bytes":9058,"sha256":"889c630838bcc532bc5c810b4ef58c88f8eb1b43798db39cc9ca43fb0fe7efc3"},"test/orrery-hit.bin":{"destination":"test/packed-binary/orrery-hit.bin.zlib","rawBytes":116616,"rawSha256":"893cdadf9266e2d0bdeabd4721a6a68be7d518e95a84dc27bb090110dbabd436","bytes":1491,"sha256":"97e2880c338848636dd9752f5cd75747a4c0281cd383b465f4ca986b79295a1c"},"test/sofa-hit.bin":{"destination":"test/packed-binary/sofa-hit.bin.zlib","rawBytes":303788,"rawSha256":"93c499acb6d0c12f164201b7e84310b4c7a0ebb623726ce834c0fe77ac7a14c8","bytes":1485,"sha256":"f9dd4477c7871b368ba43d349637610f898d4717e5c1f43b9654e325a8b09036"},"test/world-depth-alpha.bin":{"destination":"test/packed-binary/world-depth-alpha.bin.zlib","rawBytes":480360,"rawSha256":"86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25","bytes":46809,"sha256":"4b83bcc5858cecd92df61236aef2ccd3a4e345d9c0bbacd8308e922dc38b3f0e"}}''')
for path,pin in pins.items():
 src=packed/path;b=src.read_bytes();assert len(b)==pin["rawBytes"] and sha(b)==pin["rawSha256"]
 c=zlib.compress(b,9);assert len(c)==pin["bytes"] and sha(c)==pin["sha256"] and zlib.decompress(c)==b
 out=packed/pin["destination"];out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(c);src.unlink()
lab=source/"labs/world";e=(lab/"native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
assert "failIfMajorPerformanceCaveat:true" in e[a:b]
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback binary transport proof only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
def bundle(filename,content):
 (lab/".binary-audit.js").write_text(content);out=raw/"test"/filename
 subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/.binary-audit.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps("fbb80eceb930b46c7198abc8b2b2ebb56c17b8a1"),"--define:__G6_BUILD_TREE__="+json.dumps("402e0fb09d3ab281879aee62932812d280ffe467"),"--outfile="+str(out.resolve())],cwd=source,check=True)
 shutil.copyfile(out,packed/"test"/filename)
 html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js",filename)
 for d in (raw,packed):(d/"test"/filename.replace(".js",".html")).write_text(html)
bundle("binary-normal.js",e)
q=lab/"native-world-runtime.js";s=q.read_text();needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");';assert s.count(needle)==1
s=s.replace(needle,needle+'''
 if(frame.revision===30&&!window.__binaryReceipt){
  const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),raw=new Uint8Array(canvas.width*canvas.height*4);g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,raw);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled real readback");
  const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
  window.__binaryReceipt={pending:true};window.__binaryStop=true;
  Promise.all([hash(raw),hash(new TextEncoder().encode(JSON.stringify(frame))),hash(new TextEncoder().encode(JSON.stringify(out.commands)))]).then(([pixel,frame,command])=>window.__binaryReceipt={pending:false,pixel,frame,command});
 }
''');q.write_text(s)
old=' entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,';assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;const fixedOptions={request:cb=>requestAnimationFrame(()=>{if(!window.__binaryStop){fixedTs+=50;cb(fixedTs);}}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs};
 entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
bundle("binary-quality.js",e)
(P("_ab/pins.json")).write_text(json.dumps(pins,indent=2))
