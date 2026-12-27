"""Build isolated fragment-work experiments from an exact tracked revision.

This changes neither the production route nor the selected renderer.
Only mathematically transparent fragments or receiver-shadow geometry
outside the original shade footprint are proposed for exclusion.
"""
import argparse,io,json,subprocess,tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
p.add_argument('--commit',default='HEAD')
p.add_argument('--policy',choices=('discard','shadow','both'),required=True)
p.add_argument('--output',type=Path,required=True)
a=p.parse_args();root=a.root.resolve();output=a.output.resolve()
commit=subprocess.check_output(['git','rev-parse',a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix='realm-fragment-lab-',dir=root.parent) as temp:
    work=Path(temp)
    archive=subprocess.check_output(['git','archive',commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter='data')
    (work/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
    backend=work/'src/engine/render/scene-v2/gpu-backend.js'
    s=backend.read_text()
    def replace(old,new):
        global s
        if s.count(old)!=1:raise RuntimeError('Missing isolated fragment lab hook: '+old)
        s=s.replace(old,new)
    if a.policy in ('discard','both'):
        replace(' vec4 t=texture(uAtlas,clamp(vUv,vMin,vMax));',' vec4 t=texture(uAtlas,clamp(vUv,vMin,vMax));\n if(t.a==0.0)discard;')
    if a.policy in ('shadow','both'):
        replace('  for(const i of triangles){\n   const [a,b]=corners[i],u=l+a*(rr-l),v=t+b*(bottom-t);','''  // The reference shade is identically transparent at distance >= 1.
  const sl=shade?Math.max(l,sx-rx):l,st=shade?Math.max(t,sy-ry):t;
  const sr=shade?Math.min(rr,sx+rx):rr,sb=shade?Math.min(bottom,sy+ry):bottom;
  if(sr<=sl||sb<=st)return;
  for(const i of triangles){
   const [a,b]=corners[i],u=sl+a*(sr-sl),v=st+b*(sb-st);''')
    backend.write_text(s)
    subprocess.run(['python',str(work/'tools/build_site.py'),'--output',str(output)],cwd=work,check=True)
    print(json.dumps({'policy':a.policy,'sourceCommit':commit,'artifact':json.loads((output/'build-info.json').read_text()),'output':str(output)}))
