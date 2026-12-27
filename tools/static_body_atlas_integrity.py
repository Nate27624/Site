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
