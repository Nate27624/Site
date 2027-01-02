"""Test-only time attribution; call original GL/Canvas exactly once, no added waits/readbacks."""
import pathlib,re,json
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,'const __auditFrameStart=globalThis.__auditFrameBegin?.();'+old+'globalThis.__auditFrameEnd?.(__auditFrameStart);')
p.write_text(s)
e=P("labs/world/native-packed-sky-regression-normal-entry.js").read_text()
a=e.index("function identity(){");b=e.index("function terminal(e)",a)
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback correctness only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]

P("labs/world/.g7-audit-actual.js").write_text(e)
# Restrict instrumentation to GL existing error/state/upload/elapsed calls and Canvas readbacks.
pat=re.compile(r'\b([A-Za-z_$][A-Za-z0-9_$]*)\.(getError|getParameter|getQueryParameter|texImage2D|texSubImage2D|readPixels|getImageData)\(')
rows={}
for folder in ("labs/world","src/engine/render"):
 for p in P(folder).rglob("*.js"):
  if "art" in p.parts:continue
  s=p.read_text();ls=s.splitlines(keepends=True);n=[0]
  for i,l in enumerate(ls):
   # Only instrument actual receiver calls, not comments.
   if l.strip().startswith(("//","*")):continue
   def sub(m):
    obj,method=m.groups()
    if method!='getImageData' and obj!='gl':return m.group()
    ident=f"{p.as_posix()}:{i+1}:{method}";n[0]+=1
    return f'globalThis.__auditGL({json.dumps(ident)},{obj},{json.dumps(method)},'
   ls[i]=pat.sub(sub,l)
  if n[0]:p.write_text("".join(ls));rows[str(p)]=n[0]
assert sum(rows.values())>40
print("AUDIT_INSTRUMENTED",json.dumps(rows),flush=True)
