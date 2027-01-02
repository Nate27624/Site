"""Exact same G9 selected source assets; compare serial vs default 3-way decode."""
import pathlib,hashlib,zipfile,shutil,json,subprocess
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
z=P("normal.zip");assert sha(z.read_bytes())=="7d242fab2a5a3d47c24ed55fad0f2f09cbe6f8383df1edb24cedf48e6806bf99"
with zipfile.ZipFile(z) as f:
 paths=f.namelist();assert len(paths)==len(set(paths)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in paths)
 assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall("_normal")
src=P("_normal/stage");assert sha(P("_normal/stage.sha256").read_bytes())=="580d9b8d9b407e303bcf6cd0a665b0d83cd4dc980cd8b79c9732eb327637e97f"
assert {r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}=={"stage/"+x.relative_to(src).as_posix():sha(x.read_bytes()) for x in src.rglob("*") if x.is_file()}
for arm,commit,tree in (("serial","9ae2b17bd72836667eaaa46df336bc378e1ebcc7","32e664da16cfb66e696e1eb12b7d9462c14424c1"),("parallel","7906be3f5bf07f394fe7525b568d51b862a7c9a5","f4028b878d53c599bdfb0d4b95688f9b26604ef8")):
 source=P(arm);assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()==commit and subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()==tree
 d=P("_ab")/arm;shutil.copytree(src,d)
 lab=source/"labs/world"
 original=(lab/"native-packed-sky-regression-normal-entry.js").read_text()
 for check in ("privateParallelTextureDecode:false","return parallelVisibleInventory({signal,gate})","privatePackedBinaryTransport:true","privateGlass:true","privateKeyboardSeatFocus:true"):
  assert check in original,check
 assert original.count("return parallelVisibleInventory({signal,gate})")==1 and "const canonical=JSON.parse(new TextDecoder().decode(await verified" not in original
 if arm=="parallel":
  normal=P("_composed/stage");shutil.copytree(src,normal);meta=P("_composed/bundle-meta.json")
  guard=original[original.index("function identity(){"):original.index("function terminal(e)")];assert "failIfMajorPerformanceCaveat:true" in guard and "software or virtual renderer" in guard and "softwareCorrectness" not in guard
  rel="test/native-packed-sky-regression-normal-entry.js"
  subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/native-packed-sky-regression-normal-entry.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--legal-comments=eof","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str((normal/rel).resolve()),"--metafile="+str(meta.resolve())],cwd=source,check=True)
  expected={x.relative_to(src).as_posix():sha(x.read_bytes()) for x in src.rglob("*") if x.is_file()};new={x.relative_to(normal).as_posix():sha(x.read_bytes()) for x in normal.rglob("*") if x.is_file()}
  assert len(new)==130 and set(new)==set(expected) and {n for n in new if new[n]!=expected[n]}=={rel}
  P("_composed/stage.sha256").write_text("".join(new[n]+"  stage/"+n+"\n" for n in sorted(new)))
  prov={"sourceCommit":commit,"sourceTree":tree,"baseCommit":"9ae2b17bd72836667eaaa46df336bc378e1ebcc7","baseArtifact":18455191128,"stageManifestSHA256":sha(P("_composed/stage.sha256").read_bytes()),"normalHardwareOnly":True,"physicalDeviceVerified":False,"files":len(new),"unchangedAssetFiles":129}
  P("_composed/provenance.json").write_text(json.dumps(prov,indent=2));print("INVENTORY_COMPOSED_NORMAL",json.dumps(prov),flush=True)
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
  (lab/".binary-audit.js").write_text(content);out=d/"test"/filename
  subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/.binary-audit.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str(out.resolve())],cwd=source,check=True)
  
  html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js",filename)
  (d/"test"/filename.replace(".js",".html")).write_text(html)
 q=lab/"native-world-runtime.js";s=q.read_text();needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");';assert s.count(needle)==1
 s=s.replace(needle,needle+'''
  window.__KBD_FRAME={player:frame.rooms["player-room"]?.state,glass:frame.rooms["garden-glass"]?.state,gear:frame.rooms["lab-gear"]?.state,glassCommands:out.commands.filter(c=>c.kind==="native-original-greenhouse-glass").length};
 ''');q.write_text(s)
 bundle("decode-normal.js",e)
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
 
 