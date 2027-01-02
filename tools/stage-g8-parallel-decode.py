"""Exact normal package, new compressed transport only, separate loopback actual browser witness."""
import pathlib,hashlib,zipfile,shutil,json,zlib,subprocess
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
f=P("normal.zip");assert sha(f.read_bytes())=="7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b"
with zipfile.ZipFile(f) as z:z.extractall("_normal")
source=P("product");assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()=="448e341b624381680ef2800ae090a2d57b1b96b8"
assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()=="d9c15ce7478b0f6673b58177936ddb63ae335011"
base=P("_normal/stage");assert sha(P("_normal/stage.sha256").read_bytes())=="adc8d7eec552a271b006292e8ea9a6cf31d32e611ec4aa4cfbef99912fad3198"
assert {r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}=={"stage/"+x.relative_to(base).as_posix():sha(x.read_bytes()) for x in base.rglob("*") if x.is_file()}
raw=P("_ab/serial");packed=P("_ab/parallel");shutil.copytree(base,raw);shutil.copytree(base,packed)
lab=source/"labs/world";r=lab/"native-asset-registry.js";reg=r.read_text();needle='   if(privateParallelTextureDecode){\n    const requests=';assert reg.count(needle)==1;r.write_text(reg.replace(needle,'   if(privateParallelTextureDecode){\n    globalThis.__parallelDecodeObserverStart?.();\n    const requests='));e=(lab/"native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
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
 subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/.binary-audit.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps("448e341b624381680ef2800ae090a2d57b1b96b8"),"--define:__G6_BUILD_TREE__="+json.dumps("d9c15ce7478b0f6673b58177936ddb63ae335011"),"--outfile="+str(out.resolve())],cwd=source,check=True)
 shutil.copyfile(out,packed/"test"/filename)
 html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js",filename)
 for d in (raw,packed):(d/"test"/filename.replace(".js",".html")).write_text(html)
bundle("decode-normal.js",e)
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
bundle("decode-quality.js",e)

