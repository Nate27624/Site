"""TEST ONLY: same exact product and asset bytes, original dynamic screen Canvas2D backend context hint experiment. No product source modification."""
import pathlib,hashlib,zipfile,shutil,json,subprocess
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
z=P("normal.zip");assert sha(z.read_bytes())=="c2be79b7ffed2449615735484b54947355730499c25005f1b95bc3389d322474"
with zipfile.ZipFile(z) as f:f.extractall("_normal")
src=P("_normal/stage");assert sha(P("_normal/stage.sha256").read_bytes())=="038bae812afb3f68370698ac8693eaa489c6efb3a08f098fedb3fdb1d933ff53"
assert {r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}=={"stage/"+x.relative_to(src).as_posix():sha(x.read_bytes()) for x in src.rglob("*") if x.is_file()}
for arm,commit,tree in (("serial","7906be3f5bf07f394fe7525b568d51b862a7c9a5","f4028b878d53c599bdfb0d4b95688f9b26604ef8"),("parallel","7906be3f5bf07f394fe7525b568d51b862a7c9a5","f4028b878d53c599bdfb0d4b95688f9b26604ef8")):
 source=P(arm);assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()==commit and subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()==tree
 d=P("_ab")/arm;shutil.copytree(src,d)
 lab=source/"labs/world"
 e=(lab/"native-packed-sky-regression-normal-entry.js").read_text()
 if arm=="parallel":
  path=lab/"native-persistent-screen-batch.js";s=path.read_text();old="makeCanvas=(w,h)=>new OffscreenCanvas(w,h)"
  assert s.count(old)==1
  new="""makeCanvas=(w,h)=>{const c=new OffscreenCanvas(w,h),ctx=c.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});if(!ctx||ctx.getContextAttributes?.()?.willReadFrequently!==true)throw Error("CPU screen context hint unaccepted");const rows=globalThis.__screenCpuProof??=[];if(rows.length<16)rows.push({w,h,attributes:ctx.getContextAttributes()});return c;}"""
  path.write_text(s.replace(old,new))
  assert e.count('hidden-retry-2027-01-02"')==1
  e=e.replace('hidden-retry-2027-01-02"','hidden-retry-2027-01-02-test-only-cpu-screen-context"')
  print("EXACT_TEST_ONLY_SOURCE",sha(path.read_bytes()),flush=True)
 a=e.index("function identity(){");b=e.index("function terminal(e)",a)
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
  (lab/".binary-audit.js").write_text(content);out=d/"test"/filename
  subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/.binary-audit.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str(out.resolve())],cwd=source,check=True)
  
  html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js",filename)
  (d/"test"/filename.replace(".js",".html")).write_text(html)
 bundle("decode-normal.js",e)
 q=lab/"native-world-runtime.js";s=q.read_text();needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");';assert s.count(needle)==1
 s=s.replace(needle,needle+'''
  if(frame.revision===Number(new URLSearchParams(location.search).get('qualityRevision')||30)&&!window.__binaryReceipt){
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
 
 
