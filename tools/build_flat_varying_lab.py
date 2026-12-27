"""Isolated retained shader trial: do not interpolate constant instance data.

All changed values are identical at every vertex of the same instance.
Only UV, local position and parent-local position remain interpolated.
No animation, pixel resolution, texture, geometry or painter order changes.
"""
import argparse,io,json,subprocess,tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
p.add_argument('--commit',default='HEAD')
p.add_argument('--output',type=Path,required=True)
a=p.parse_args()
root=a.root.resolve()
commit=subprocess.check_output(['git','rev-parse',a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix='realm-flat-varying-lab-',dir=root.parent) as temp:
    work=Path(temp)
    archive=subprocess.check_output(['git','archive',commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter='data')
    (work/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
    backend=work/'src/engine/render/scene-v2/gpu-backend.js'
    source=backend.read_text()
    constants={'vMin':'vec2','vMax':'vec2','vAlpha':'float','vGrade':'float','vRamp':'vec2',
               'vShadow':'vec4','vShadowAlpha':'float','vParentClip':'float'}
    for name,kind in constants.items():
        for qualifier in ('in','out'):
            original=f'{qualifier} {kind} {name};'
            if source.count(original)!=1:raise RuntimeError('Missing exact shader interface: '+original)
            source=source.replace(original,'flat '+original)
    backend.write_text(source)
    output=a.output.resolve()
    subprocess.run(['python',str(work/'tools/build_site.py'),'--output',str(output)],cwd=work,check=True)
    print(json.dumps({'sourceCommit':commit,'flatVaryings':list(constants),'artifact':json.loads((output/'build-info.json').read_text())}))
