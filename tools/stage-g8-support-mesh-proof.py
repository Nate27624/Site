"""Exact selected full73 and opt-in support mesh. Only hardware witness and fixed-clock proof are test modifications."""
import pathlib,hashlib,zipfile,shutil,subprocess,json
P=pathlib.Path;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
z=P("selected.zip");assert sha(z)=="87a3f17d04d4c3c1ccc1fa26f00cca8e44a356b1359bae3ed54ff336da3a6abf"
with zipfile.ZipFile(z) as f:
 names=f.namelist();assert len(names)==len(set(names)) and all(not P(n).is_absolute() and ".." not in P(n).parts for n in names)
 f.extractall("_selected")
src=P("product");out=P("_stage");shutil.copytree(P("_selected/patch"),out)
commit="e83a61634adeb4ede47cfd32ed144e2ea3667193";tree="2f168f2f65fc3a58e1135d3aa7e3f34c3027be99"
assert subprocess.check_output(["git","-C",str(src),"rev-parse","HEAD"],text=True).strip()==commit
assert subprocess.check_output(["git","-C",str(src),"rev-parse","HEAD^{tree}"],text=True).strip()==tree
assert sha(out/"test/gear-variant/table-consolidated-2.webp")=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
assert sha(out/"test/sakura-variant/base-consolidated-0.webp")=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"
q=src/"labs/world/native-world-runtime.js";s=q.read_text()
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
 if(globalThis.__supportProof&&frame.revision===30&&!window.__supportProofReceipt){
  const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),raw=new Uint8Array(canvas.width*canvas.height*4);g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,raw);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Actual controlled GPU readback");
  const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
  const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
  const f=new TextEncoder().encode(JSON.stringify(frame)),c=new TextEncoder().encode(JSON.stringify(out.commands));
  window.__supportProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection,raw:encode(raw),support:backend.snapshot().staticScissorSupport??null,mode:backend.snapshot().privateResponsiveAtlas?.activeMode??null};
  window.__pixelStop=true;
  Promise.all([sha(raw),sha(f),sha(c)]).then(([pixelSHA,frameSHA,commandSHA])=>{window.__supportProofReceipt={...window.__supportProofReceipt,pending:false,pixelSHA,frameSHA,commandSHA};});
 }
 window.__measureFrames=(window.__measureFrames??0)+1;
''');q.write_text(s)
e=(src/"labs/world/native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback support proof only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
old=' entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,';assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;const controlled=globalThis.__supportProof===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{if(!window.__pixelStop){fixedTs+=50;cb(fixedTs);}}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
(src/"labs/world/.g8-support-actual.js").write_text(e)
html=(src/"labs/world/native-packed-sky-regression-normal.html").read_text()
(out/"test/g8-support.html").write_text(html.replace("native-packed-sky-regression-normal-entry.js","g8-support.js"))
subprocess.run([str((src/"node_modules/.bin/esbuild").resolve()),"labs/world/.g8-support-actual.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str((out/"test/g8-support.js").resolve())],cwd=src,check=True)
