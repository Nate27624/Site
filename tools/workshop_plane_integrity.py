"""Reject stale offline plates before publishing a changed art revision."""
import hashlib,json
from PIL import Image

def verify_workshop_planes(root):
    manifest=json.loads((root/'assets/layered/workshop-static/provenance.json').read_text())
    assert manifest['bakeScale']==3
    for name,sha in manifest['sourceHashes'].items():
        assert hashlib.sha256((root/name).read_bytes()).hexdigest()==sha, f'Stale workshop plates: {name}'
    for plate in manifest['plates']:
        p=root/'assets'/plate['url']
        assert hashlib.sha256(p.read_bytes()).hexdigest()==plate['sha256']
        with Image.open(p) as im:
            assert im.size==tuple(n*manifest['bakeScale'] for n in plate['box'][2:]) and im.mode=='RGBA'
