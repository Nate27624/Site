"""Run only on sealed stage 18455316770; regenerate source witness from decoded exact immutable alpha."""
import pathlib,hashlib,zipfile,shutil,json,subprocess,re,math,base64
from PIL import Image,ImageFilter
import numpy as np
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
z=P("normal.zip");assert sha(z.read_bytes())=="c2be79b7ffed2449615735484b54947355730499c25005f1b95bc3389d322474"
with zipfile.ZipFile(z) as f:f.extractall("_normal")
src=P("_normal/stage");assert sha(P("_normal/stage.sha256").read_bytes())=="038bae812afb3f68370698ac8693eaa489c6efb3a08f098fedb3fdb1d933ff53"
seal={r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}
assert seal=={"stage/"+x.relative_to(src).as_posix():sha(x.read_bytes()) for x in src.rglob("*") if x.is_file()}
provenance=json.loads(P("_normal/provenance.json").read_text());assert provenance["sourceCommit"]=="7906be3f5bf07f394fe7525b568d51b862a7c9a5"
source=P("product");commit="8998c4faebee294c9ad7ee3d779b902ce3afc69c";tree="e010a60443c405468bc681063274260f181780e2"
assert subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()==commit and subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()==tree
lab=source/"labs/world";module=(lab/"native-opaque-sky-coverage.js").read_text()
S=8;cols=258;rows=162
m=json.loads((src/"test/gear-variant/world.json").read_text());layer={x[0]:x[1:] for x in m['layers']}
paths={'base-0':'west-isle-variant/base-0.webp','base-consolidated-0':'sakura-variant/base-consolidated-0.webp','house-consolidated-1':'dial-variant/house-consolidated-1.webp','house-3':'projector-variant/house-3.webp','table-consolidated-2':'gear-variant/table-consolidated-2.webp',**{k:k+'.webp' for k in ['pond-0','pond-1','sofa-0','rails-0']}}
order=[x['plate'] for k in ['base','pond','house','sofa','table','rails'] for x in m['painterBands'][k] if 'plate' in x]
expected=[[k,*layer[k],seal["stage/test/"+paths[k]]] for k in order]
assert expected==json.loads(re.search(r'OPAQUE_SKY_PINS=F\((\[.*\])\.map\(F\)\)',module).group(1))
holes={'base-consolidated-0':[(811/1.5-28,76/1.5-53,716/1.5,427/1.5),(428,-2.3333333333333357,74,70),(1212.6666666666667,313.6666666666667,74,141.33333333333334)],'table-consolidated-2':[(1155.3333333333333,437,37.333333333333336,40),(1075.3333333333333,579,28.666666666666668,54.666666666666664)],'house-3':[(258/1.5-28+l/1.5,205/1.5-53+t/1.5,(r-l)/1.5,(b-t)/1.5) for l,t,r,b in [(377,277,409,308),(400,321,558,405)]]}
cover=np.zeros((rows*S,cols*S),bool)
for k in order:
 l,t,r,b=layer[k];im=Image.open(src/"test"/paths[k]).convert("RGBA").getchannel("A")
 alpha=np.asarray(im);a=np.zeros_like(alpha,dtype=bool)
 # independent direct 5x5 check; no PIL erosion implementation shared.
 core=np.ones((alpha.shape[0]-4,alpha.shape[1]-4),bool)
 for yy in range(5):
  for xx in range(5):core&=alpha[yy:yy+core.shape[0],xx:xx+core.shape[1]]==255
 a[2:-2,2:-2]=core
 full=np.zeros_like(cover);full[t:b,l:r]=a
 for x,y,w,h in holes.get(k,[]):
  xx=max(0,math.floor((x+28-3)*1.5)-1);yy=max(0,math.floor((y+53-3)*1.5)-1)
  X=min(cols*S,math.ceil((x+w+28+3)*1.5)+1);Y=min(rows*S,math.ceil((y+h+53+3)*1.5)+1);full[yy:Y,xx:X]=False
 cover|=full
bits=cover.reshape(rows,S,cols,S).all(axis=(1,3));raw=np.packbits(bits.reshape(-1),bitorder="little").tobytes()
assert bits.sum()==23983 and sha(raw)=="b74ad0815c97c939cfb39ed18cc6ce4f2b36cd1471641a3e74de8c3bae8cbba4"
assert raw==base64.b64decode(re.search(r'OPAQUE_SKY_MASK_B64="([^"]+)"',module).group(1))
print("INDEPENDENT_SOURCE_MASK",len(raw),sha(raw),bits.sum(),expected)
# Unit actual source and view generation pure logic, no product change.
test=lab/".opaque-test.mjs";test.write_text('''import assert from "node:assert/strict";
import {createOpaqueSkyWitness,OPAQUE_SKY_PINS} from "./native-opaque-sky-coverage.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
const pins=Object.fromEntries(OPAQUE_SKY_PINS.map(r=>[r[0],r[5]])),map={layers:OPAQUE_SKY_PINS.map(r=>r.slice(0,5)),painterBands:{base:OPAQUE_SKY_PINS.map(r=>({plate:r[0]}))}};
assert.throws(()=>createOpaqueSkyWitness({map,pins:{...pins,"base-0":"wrong"}}));
const owner=createOpaqueSkyWitness({map,pins}),commands=OPAQUE_SKY_PINS.map(([key,l,t,r,b])=>{const x=l/1.5-28,y=t/1.5-53,w=(r-l)/1.5,h=(b-t)/1.5;return {key,alpha:1,source:[0,0,r-l,b-t],quad:[x,y,x+w,y,x,y+h,x+w,y+h],parentLocal:null};});
owner.guard(commands);assert.throws(()=>owner.guard(commands.map((r,i)=>i? r:{...r,alpha:.99})));assert.throws(()=>owner.guard(commands.slice(1)));assert.throws(()=>owner.guard([{kind:"clip-push"},...commands,{kind:"clip-pop"}]));
for(const [w,h,dpr] of [[1536,791,2.5],[1280,800,1],[800,500,1],[390,844,3]]){const m=measurePrivateBootView({w,h,dpr}),ratio=Math.min(1.5/m.view.projection[0],1.5/m.view.projection[1]),p=owner.build(m.view,ratio>=2?"projected":"linear",m.key);assert.equal(p.saved,ratio>=2?0:p.saved);assert.equal(!!p.rects,ratio<2);if(w===1536){assert.equal(p.saved,544768);assert.equal(p.rects.length,20);} console.log("OPAQUE_PLAN",w,h,dpr,p.saved,p.rects?.length??0,p.reason);}
''');subprocess.run(["node",str(test.resolve())],check=True)
d=P("_test");shutil.copytree(src,d)
e=(lab/"native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
assert "failIfMajorPerformanceCaveat:true" in e[a:b]
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback software proof only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
def bundle(filename,content):
 (lab/".opaque-audit.js").write_text(content);out=d/"test"/filename
 subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/.opaque-audit.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--outfile="+str(out.resolve())],cwd=source,check=True)
 html=(lab/"native-packed-sky-regression-normal.html").read_text().replace("native-packed-sky-regression-normal-entry.js",filename)
 (d/"test"/filename.replace(".js",".html")).write_text(html)
bundle("opaque-normal.js",e)
q=lab/"native-world-runtime.js";s=q.read_text();needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");';assert s.count(needle)==1
s=s.replace(needle,needle+'''
 if(frame.revision===(matchMedia("(prefers-reduced-motion: reduce)").matches?1:30)&&!window.__binaryReceipt){
  const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),raw=new Uint8Array(canvas.width*canvas.height*4);g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,raw);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled real readback");
  const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
  window.__binaryReceipt={pending:true};window.__binaryStop=true;
  Promise.all([hash(raw),hash(new TextEncoder().encode(JSON.stringify(frame))),hash(new TextEncoder().encode(JSON.stringify(out.commands)))]).then(([pixel,frame,command])=>window.__binaryReceipt={pending:false,pixel,frame,command});
 }
''');q.write_text(s)
old=' entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,';assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;const fixedOptions={request:cb=>requestAnimationFrame(()=>{if(!window.__binaryStop){fixedTs+=50;cb(fixedTs);}}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs};
 entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
bundle("opaque-quality.js",e)
