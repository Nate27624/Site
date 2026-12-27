"""Fail closed if the offline body atlas or its original room authoring changes."""
import json, hashlib
from PIL import Image
from pathlib import Path

def verify_static_body_atlases(root):
    for room in ('library','greenhouse','study','workshop','terrace'):
        folder=root/'assets/layered/static-body-atlas'
        spec=json.loads((folder/(room+'.json')).read_text())
        media=folder/(room+'.webp')
        assert hashlib.sha256(media.read_bytes()).hexdigest()==spec['sha256'],room
        assert hashlib.sha256((root/'src/rooms'/('architecture' if room=='terrace' else room)/(room+'.js')).read_bytes()).hexdigest()==spec['sourceSHA'],room
        descriptor=(root/'src/rooms'/('architecture' if room=='terrace' else room)/(room+('-static-effect-presentation.js' if room in ('library','greenhouse') else '-viewport-atlas.js'))).read_text()
        assert json.loads(descriptor.split('const atlas=',1)[1].split(';\n',1)[0])==spec,room
        rows={x['id']:x for x in spec['sourceGeometry']}
        assert len(rows)==len(spec['sourceGeometry'])
        with Image.open(media) as im:
            assert list(im.size)==spec['size']
            for entry in spec['bodies']:
                x,y,w,h=entry['rect']
                assert x>=0 and y>=0 and x+w<=im.width and y+h<=im.height
                row=rows[entry['id']]
                assert [w,h]==[row['width'],row['height']]
        assert set(spec['hashes'])=={x['id'] for x in spec['bodies']}
        assert set(spec['fixedIds'])<=set(spec['hashes'])

    # One packed world bitmap must preserve every decoded original atlas
    # byte-for-byte, not merely approximate the source artwork.
    world=folder/'world.webp'
    if world.exists():
        manifest=json.loads((folder/'world.json').read_text())
        assert hashlib.sha256(world.read_bytes()).hexdigest()==manifest['sha256']
        descriptor=(root/'src/engine/render/shared-world-body-pack.js').read_text()
        assert json.loads(descriptor.split('const pack=',1)[1].split(';\n',1)[0])==manifest
        with Image.open(world) as pack:
            pack=pack.convert('RGBA');assert list(pack.size)==manifest['size']
            for room,row in manifest['rooms'].items():
                source=folder/(room+'.webp')
                assert hashlib.sha256(source.read_bytes()).hexdigest()==row['sourceSHA256']
                with Image.open(source) as original:
                    original=original.convert('RGBA');x,y=row['offset'];w,h=row['size']
                    assert list(original.size)==row['size']
                    assert pack.crop((x,y,x+w,y+h)).tobytes()==original.tobytes()
