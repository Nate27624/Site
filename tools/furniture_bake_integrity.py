"""Provenance for optional offline generated furniture PNGs.

Only the authored generation code, shape dimensions, and source artwork are
inputs. The runtime loading strategy is not an art dependency.
"""
import hashlib,json,re,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
FOLDER='assets/layered/prepared-furniture'
SOURCES=('assets/layered/realm-concept.webp','assets/layered/accent-atlas.webp',
         'assets/layered/stair-rail-left.webp','assets/layered/coffee-table.webp')
def sha(data):return hashlib.sha256(data).hexdigest()
def furniture_catalog(root=ROOT):
    # Import the same pure module used by the browser instead of scraping
    # a statement in the mutable scene controller.
    url=(Path(root)/'src/engine/scene/furniture-catalog.js').resolve().as_uri()
    result=subprocess.run(['node','--input-type=module','-e',
        'const {FURNITURE_SPECS}=await import(process.argv[1]);console.log(JSON.stringify(FURNITURE_SPECS))',
        url],capture_output=True,text=True,check=True)
    rows=json.loads(result.stdout)
    ids=set()
    for f in rows:
        if (not isinstance(f.get('id'),str) or not re.fullmatch('[a-z0-9-]+',f['id'])
                or f['id'] in ids
                or not all(type(f.get(k)) is int and f[k]>0 for k in ('width','height'))
                or type(f.get('prepared')) is not bool
                or f.get('source') not in {'direct','concept','accent','joined-stair','clean-table'}):
            raise ValueError('Invalid furniture source specification')
        ids.add(f['id'])
    if not rows:raise ValueError('Empty furniture source catalog')
    return rows

def prepared_ids(root=ROOT):
    return tuple(f['id'] for f in furniture_catalog(root) if f['prepared'])

def source_fingerprint(root=ROOT,catalog=None):
    dimensions=json.dumps(furniture_catalog(root) if catalog is None else catalog,sort_keys=True,separators=(',',':'))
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
    catalog=furniture_catalog(root)
    return {'source':source_fingerprint(root,catalog),'assets':{f['id']:sha((folder/(f['id']+'.png')).read_bytes()) for f in catalog if f['prepared']}}
def verify_furniture_bake(root=ROOT):
    folder=root/FOLDER
    if not folder.exists():return
    path=folder/'provenance.json'
    expected=json.loads(path.read_text())
    actual=make_provenance(root)
    if expected!=actual:raise ValueError('Prepared furniture cache is stale; regenerate with tools/bake_furniture.py')
    paths=set(json.loads((root/'tools/runtime-files.json').read_text()))
    if not all(f'{FOLDER}/{id}.png' in paths for id in actual['assets']):raise ValueError('Prepared furniture must be allowlisted')
