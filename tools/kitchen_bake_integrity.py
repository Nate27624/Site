"""Tie the lossless owner cache to the geometry and source used to bake it."""
import hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def sha(data):
    return hashlib.sha256(data).hexdigest()

def owner_source_digest():
    source=(ROOT/'src/rooms/kitchen/kitchen-art.js').read_text()
    extraction=(ROOT/'src/rooms/kitchen/kitchen-extraction.js').read_text()
    # Only authoring inputs for the owner raster. The renderer's downstream
    # color/extraction code may change without invalidating this geometry.
    geometry=source[source.index('const shapes=[];'):source.index('const rasterScale=')]
    match=source[source.index('function match('):source.index('// Local underpaint')]
    loop=extraction[extraction.index('for(const [index,{path:d,filter}] of shapes.entries())'):extraction.index('}finally{svg.remove()}')]
    svg=(ROOT/'assets/layered/portal-kitchen.svg').read_bytes()
    return sha((geometry+'\0'+match+'\0'+loop+'\0').encode()+svg+b'\0'+(ROOT/'src/engine/render/canvas-context.js').read_bytes()+b'\0'+(ROOT/'src/engine/render/adaptive-context.js').read_bytes()+b'\0'+(ROOT/'src/app/runtime-options.js').read_bytes())

def write_provenance(output):
    owner=output/'kitchen-rig-owner.png'
    data={'source_sha256':owner_source_digest(),'png_sha256':sha(owner.read_bytes()),
          'algorithm':'chromium-svg-path-owner-v1','width':900,'height':730}
    (output/'kitchen-rig-owner.provenance.json').write_text(json.dumps(data,indent=2)+'\n')

def verify_provenance(output):
    p=output/'kitchen-rig-owner.provenance.json'
    current=json.loads(p.read_text())
    if current['source_sha256']!=owner_source_digest() or current['png_sha256']!=sha((output/'kitchen-rig-owner.png').read_bytes()):
        raise ValueError('Stale kitchen owner cache; regenerate with python tools/bake_kitchen.py')

FULL_INPUTS=(
    'src/rooms/kitchen/kitchen-art.js',
    'src/rooms/kitchen/kitchen-extraction.js',
    'src/rooms/kitchen/kitchen-retirement.js',
    'src/engine/render/rail-material.js',
    'src/engine/render/canvas-context.js',
    'src/engine/render/adaptive-context.js',
    'src/app/runtime-options.js',
    'assets/layered/portal-kitchen.svg',
    'assets/layered/kitchen-empty.svg',
)
FULL_OUTPUTS=('kitchen-rig-atlas.png','kitchen-rig.json','kitchen-rig-owner.png')
def full_provenance(output):
    return {'algorithm':'chromium-native-rig-atlas-v1',
            'source':{name:sha((ROOT/name).read_bytes()) for name in FULL_INPUTS},
            'assets':{name:sha((output/name).read_bytes()) for name in FULL_OUTPUTS}}

def write_full_provenance(output):
    (output/'kitchen-rig-atlas.provenance.json').write_text(json.dumps(full_provenance(output),indent=2,sort_keys=True)+'\n')

def verify_full_provenance(output):
    atlas=output/'kitchen-rig-atlas.png'
    if not atlas.exists():return
    p=output/'kitchen-rig-atlas.provenance.json'
    expected=json.loads(p.read_text())
    if expected!=full_provenance(output):
        raise ValueError('Stale kitchen rig atlas; regenerate with python tools/bake_kitchen.py --full')
    allowlist=set(json.loads((ROOT/'tools/runtime-files.json').read_text()))
    if not all('assets/layered/'+name in allowlist for name in FULL_OUTPUTS):
        raise ValueError('Prepared kitchen rig must be allowlisted')

PRESENT_PACK='kitchen-present.pack'
PRESENT_META='kitchen-present.json'

def kitchen_present_parts(metadata):
    # Match the bistro's explicit retired legacy groups. right-ivy is
    # altered by the bistro after extraction, so its pixels must be encoded
    # from the actual later canvas rather than the original atlas tile.
    groups={'Kitchen','Balcony','Chef','Counter','Cooking'}
    excluded={'window','window-glass','awning-support','striped-awning','right-ivy'}
    return [p for p in metadata['parts'] if p['group'] not in groups and p['id'] not in excluded]

def presentation_sources(output):
    return {'atlas_sha256':sha((output/'kitchen-rig-atlas.png').read_bytes()),
            'metadata_sha256':sha((output/'kitchen-rig.json').read_bytes()),
            'bistro_sha256':sha(b'\0'.join((ROOT/name).read_bytes() for name in BISTRO_INPUTS[:-1]))}

def verify_presentation_pack(output):
    pack=output/PRESENT_PACK
    if not pack.exists():return
    data=pack.read_bytes();manifest=json.loads((output/PRESENT_META).read_text())
    if manifest.get('version')!=1 or manifest.get('source')!=presentation_sources(output) or manifest.get('pack_sha256')!=sha(data):
        raise ValueError('Stale kitchen image pack; regenerate with tools/bake_kitchen_presentation.py')
    metadata=json.loads((output/'kitchen-rig.json').read_text())
    expected=kitchen_present_parts(metadata);entries=manifest.get('entries',{})
    if set(entries)!=set(p['id'] for p in expected):raise ValueError('Wrong visible kitchen presentation membership')
    offset=0
    for p in expected:
        start,size,w,h=entries[p['id']]
        if start!=offset or size<8 or (w,h)!=(p['w'],p['h']) or data[start:start+8]!=b'\x89PNG\r\n\x1a\n':
            raise ValueError('Invalid kitchen presentation PNG tile '+p['id'])
        offset+=size
    if offset!=len(data):raise ValueError('Invalid kitchen presentation pack length')
    allowlist=set(json.loads((ROOT/'tools/runtime-files.json').read_text()))
    if not all('assets/layered/'+name in allowlist for name in (PRESENT_PACK,PRESENT_META)):
        raise ValueError('Kitchen presentation pack must be allowlisted')

BISTRO_INPUTS=('src/rooms/kitchen/kitchen-bistro.js','src/rooms/kitchen/bistro-art-data.js','src/rooms/kitchen/bistro-hearth-art.js','src/rooms/kitchen/bistro-masonry-art.js','src/rooms/kitchen/bistro-stools.js','src/rooms/kitchen/bistro-surfaces.js','src/rooms/kitchen/kitchen-art.js','src/rooms/kitchen/kitchen-retirement.js','src/engine/render/canvas-context.js','src/engine/render/adaptive-context.js','src/app/runtime-options.js','assets/layered/accent-atlas.webp')
def bistro_sources():
    return {name:sha((ROOT/name).read_bytes()) for name in BISTRO_INPUTS}

def verify_bistro_masonry(output):
    """The compact cache is generated from the original native canvas."""
    folder=output/'prepared-kitchen'
    meta=json.loads((folder/'masonry.json').read_text());data=(folder/'masonry.png').read_bytes()
    from math import isfinite
    import struct
    if (meta.get('version')!=1 or meta.get('source')!=bistro_sources() or meta.get('png_sha256')!=sha(data)
        or (meta.get('width'),meta.get('height'))!=(628,433) or data[:8]!=b'\x89PNG\r\n\x1a\n'
        or struct.unpack('>II',data[16:24])!=(628,433)):
        raise ValueError('Stale compact bistro masonry; regenerate with tools/bake_bistro_masonry.py')
    pin=meta.get('pin',{})
    if set(pin)!=set(('x','y','w','h')) or not all(isinstance(v,(int,float)) and isfinite(v) for v in pin.values()) or not (0<=pin['x']<=628 and 0<=pin['y']<=433 and pin['w']>0 and pin['h']>0):
        raise ValueError('Invalid compact masonry portal pin')
    allowlist=set(json.loads((ROOT/'tools/runtime-files.json').read_text()))
    if not all('assets/layered/prepared-kitchen/'+name in allowlist for name in ('masonry.json','masonry.png')):
        raise ValueError('Compact bistro masonry must be allowlisted')
