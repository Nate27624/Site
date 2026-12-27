"""Build isolated, instrumented texture-transfer experiments from a tracked revision.

No production source or profile is modified. All three lab variants use
the exact same artwork, scene composition, and diagnostics; only the
number/area of actual texture transfer commands differs.
"""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
p.add_argument('--commit',default='HEAD')
p.add_argument('--policy',choices=('multi','union','full'),required=True)
p.add_argument('--output',type=Path,required=True)
a=p.parse_args()
root=a.root.resolve();output=a.output.resolve()
commit=subprocess.check_output(['git','rev-parse',a.commit],cwd=root,text=True).strip()
if not (root/'node_modules').is_dir():raise RuntimeError('Install the project dependencies first')
with TemporaryDirectory(prefix='realm-upload-lab-',dir=root.parent) as temp:
    work=Path(temp)
    archive=subprocess.check_output(['git','archive',commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter='data')
    (work/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
    backend=work/'src/engine/render/scene-v2/gpu-backend.js'
    s=backend.read_text()
    def replace(old,new,count=1):
        global s
        if s.count(old)!=count:raise RuntimeError(f'Expected {count} upload-lab hooks: {old[:100]}')
        s=s.replace(old,new)
    # Count actual GL writes, including each region and any fallback.
    replace('partialUploads=0,partialSupported=null;','partialUploads=0,partialSupported=null,textureCommands=0,uploadSubmitMs=0;')
    replace('gl.texSubImage2D(','textureCommands++;gl.texSubImage2D(',3)
    replace('partialUploads,partialSupported,topUploads:', 'partialUploads,partialSupported,textureCommands,uploadSubmitMs,topUploads:')
    replace('const changedTextures=retained?registry.retained.takeTextures():registry.records;','const changedTextures=retained?registry.retained.takeTextures():registry.records,uploadStarted=performance.now();')
    replace('    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);','    uploadSubmitMs+=performance.now()-uploadStarted;\n    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);')
    if a.policy=='union':
        replace('const regions=Array.isArray(dirty[0])?dirty:[dirty];let ok=true,pixels=0;', '''const patches=Array.isArray(dirty[0])?dirty:[dirty];
    const regions=[patches.reduce((a,b)=>{const l=Math.min(a[0],b[0]),t=Math.min(a[1],b[1]);return [l,t,Math.max(a[0]+a[2],b[0]+b[2])-l,Math.max(a[1]+a[3],b[1]+b[3])-t];})];let ok=true,pixels=0;''')
    elif a.policy=='full':
        replace('if(sharpGpu&&dirty&&partialSupported!==false&&revisions.has','if(false&&sharpGpu&&dirty&&partialSupported!==false&&revisions.has')
    backend.write_text(s)
    subprocess.run(['python',str(work/'tools/build_site.py'),'--output',str(output)],cwd=work,check=True)
    print(json.dumps({'policy':a.policy,'sourceCommit':commit,'artifact':json.loads((output/'build-info.json').read_text()),'output':str(output)}))
