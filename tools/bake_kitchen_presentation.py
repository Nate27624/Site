"""Pack exact, already prepared kitchen PNGs for cheap post-ready display."""
import json,argparse
from io import BytesIO
from pathlib import Path
from PIL import Image
from kitchen_bake_integrity import ROOT,PRESENT_META,PRESENT_PACK,kitchen_present_parts,presentation_sources,sha

def bake(output):
    metadata=json.loads((output/'kitchen-rig.json').read_text())
    atlas=Image.open(output/'kitchen-rig-atlas.png')
    if atlas.mode!='RGBA' or atlas.info:raise ValueError('Expected native RGBA atlas')
    entries={};packed=bytearray()
    for p in kitchen_present_parts(metadata):
        x,y,w,h=metadata['tiles'][p['id']]
        tile=atlas.crop((x,y,x+w,y+h));buffer=BytesIO()
        tile.save(buffer,format='PNG',optimize=True,compress_level=9)
        encoded=buffer.getvalue()
        if Image.open(BytesIO(encoded)).tobytes()!=tile.tobytes():raise ValueError('Art changed: '+p['id'])
        entries[p['id']]=[len(packed),len(encoded),w,h];packed.extend(encoded)
    (output/PRESENT_PACK).write_bytes(packed)
    manifest={'version':1,'source':presentation_sources(output),'pack_sha256':sha(packed),'entries':entries}
    (output/PRESENT_META).write_text(json.dumps(manifest,indent=2)+'\n')
    print(f'Packed {len(entries)} exact kitchen display PNGs in {len(packed)} bytes.')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,default=ROOT/'assets/layered')
    bake(p.parse_args().output)
