"""Isolate first-presentation atlas order and count repeated initial uploads."""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--commit",default="HEAD")
p.add_argument("--policy",choices=("original","static-first","dynamic-first","input-aware-batch"),required=True)
p.add_argument("--output",type=Path,required=True)
a=p.parse_args()
root=Path(__file__).resolve().parents[1]
commit=subprocess.check_output(["git","rev-parse",a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix="realm-prime-order-lab-",dir=root.parent) as temp:
    work=Path(temp)
    archive=subprocess.check_output(["git","archive",commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter="data")
    (work/"node_modules").symlink_to(root/"node_modules",target_is_directory=True)
    backend=work/"src/engine/render/scene-v2/gpu-backend.js"
    s=backend.read_text()
    def replace(old,new):
        global s
        if s.count(old)!=1:raise RuntimeError("Missing exact lab hook: "+old)
        s=s.replace(old,new,1)
    replace("  const kindOf=r=>r.sourceKind??r.element.tagName;", """  const kindOf=r=>r.sourceKind??r.element.tagName;
  // Order affects initialization only, never packing, painter order, clocks,
  // source colors or steady publication. Explicit lab classifier.
  const staticPrime=r=>kindOf(r)==='IMG'||!!r.part&&!r.part.update||
   r.root&&!r.registered||r.element.dataset?.kitchenPart==='gateway-stonework';
  const primePolicy=POLICY;
  const primeOrder=primePolicy==='original'||primePolicy==='input-aware-batch'?initialRecords:
   initialRecords.slice().sort((a,b)=>(Number(staticPrime(b))-Number(staticPrime(a)))*(primePolicy==='static-first'?1:-1));
  const primedKeys=new Map(),primeDiagnostic={policy:primePolicy,primeCount:0,primePixels:0,firstCount:0,firstPixels:0,duplicateCount:0,duplicatePixels:0,
   duplicateSources:[],unprimedSources:[],staticFirstUploads:0,firstSubmitMs:null};
""".replace("POLICY",json.dumps(a.policy)))
    replace("setupPhases:()=>({...setupPhases}),","setupPhases:()=>({...setupPhases,primeDiagnostic:{...primeDiagnostic}}),")
    replace("""    while(primed<initialRecords.length&&count<6){
     if(upload(initialRecords[primed++]))count++;""",
"""    while(primed<primeOrder.length&&count<(primePolicy==='input-aware-batch'?12:6)){
     const r=primeOrder[primed++],pixels=upload(r);
     if(pixels){count++;primeDiagnostic.primeCount++;primeDiagnostic.primePixels+=pixels;
      if(staticPrime(r))primeDiagnostic.staticFirstUploads++;
      primedKeys.set(r.textureId??r.id,r.revision);
     }""")
    replace("   return primed===initialRecords.length;","   return primed===primeOrder.length;")
    if a.policy=="input-aware-batch":
        replace("     if(count&&performance.now()-start>=2)break;",
                "     if(count&&(performance.now()-start>=4||navigator.scheduling?.isInputPending?.({includeContinuous:true})))break;")

    replace("    if(gl.isContextLost())throw Error('GL context lost');",
"""    if(gl.isContextLost())throw Error('GL context lost');
    const firstStarted=frames===0?performance.now():null;""")
    replace("const pixels=upload(r,retained?item.rect:null);if(pixels){uploads++;","""const pixels=upload(r,retained?item.rect:null);if(pixels){
     if(frames===0){const key=r.textureId??r.id,label=r.definition?.id??r.element.dataset?.kitchenPart??r.element.dataset?.motion??r.id;
      primeDiagnostic.firstCount++;primeDiagnostic.firstPixels+=pixels;
      if(primedKeys.has(key)){primeDiagnostic.duplicateCount++;primeDiagnostic.duplicatePixels+=pixels;primeDiagnostic.duplicateSources.push({label,pixels,prior:primedKeys.get(key),revision:r.revision});}
      else primeDiagnostic.unprimedSources.push({label,pixels});
     }
     uploads++;""")
    replace("    if((frames++%120===0)&&gl.getError()!==gl.NO_ERROR)","    if(firstStarted!==null)primeDiagnostic.firstSubmitMs=performance.now()-firstStarted;\n    if((frames++%120===0)&&gl.getError()!==gl.NO_ERROR)")
    backend.write_text(s)
    out=a.output.resolve()
    subprocess.run(["python",str(work/"tools/build_site.py"),"--output",str(out)],cwd=work,check=True)
    print(json.dumps({"sourceCommit":commit,"policy":a.policy,"artifact":json.loads((out/"build-info.json").read_text())}))
