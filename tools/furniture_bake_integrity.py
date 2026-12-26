"""Provenance for optional offline generated furniture PNGs.

Only the authored generation code, shape dimensions, and source artwork are
inputs. The runtime loading strategy is not an art dependency.
"""
import hashlib,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
IDS=('sofa','workstation','desk-chair','stair-rail-left','coffee-table')
FOLDER='assets/layered/prepared-furniture'
SOURCES=('assets/layered/realm-concept.webp','assets/layered/accent-atlas.webp',
         'assets/layered/stair-rail-left.webp','assets/layered/coffee-table.webp')
def sha(data):return hashlib.sha256(data).hexdigest()
def source_fingerprint(root=ROOT):
    house=(root/'src/engine/scene/house.js').read_text()
    dimensions=house.split('const furniture=',1)[1].split(';',1)[0]
    generation=(root/'src/rooms/architecture/furniture-art.js').read_text()
    values={'dimensions':sha(dimensions.encode()),'generation':sha(generation.encode()),
            'context_policy':sha((root/'src/engine/render/canvas-context.js').read_bytes()),
            'adaptive_context':sha((root/'src/engine/render/adaptive-context.js').read_bytes()),
            'runtime_options':sha((root/'src/app/runtime-options.js').read_bytes())}
    html=(root/'index.html').read_text()
    for id in ('stair-rail-left','coffee-table'):
        tag=re.search(r'<img[^>]+id="layered-'+id+r'"[^>]*>',html).group()
        values[id+'-data-source']=re.search(r'data-src="([^"]+)"',tag).group(1)
    values.update({name:sha((root/name).read_bytes()) for name in SOURCES})
    return values
def make_provenance(root=ROOT):
    folder=root/FOLDER
    return {'source':source_fingerprint(root),'assets':{id:sha((folder/(id+'.png')).read_bytes()) for id in IDS}}
def verify_furniture_bake(root=ROOT):
    folder=root/FOLDER
    if not folder.exists():return
    path=folder/'provenance.json'
    expected=json.loads(path.read_text())
    actual=make_provenance(root)
    if expected!=actual:raise ValueError('Prepared furniture cache is stale; regenerate with tools/bake_furniture.py')
    paths=set(json.loads((root/'tools/runtime-files.json').read_text()))
    if not all(f'{FOLDER}/{id}.png' in paths for id in IDS):raise ValueError('Prepared furniture must be allowlisted')
