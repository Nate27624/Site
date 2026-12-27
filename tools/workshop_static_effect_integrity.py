"""Reject stale static room assets before staging the release."""
import hashlib,json
from PIL import Image

def verify_workshop_static_effects(root):
    m=json.loads((root/'assets/layered/workshop-static-effects/provenance.json').read_text())
    assert m['staticCount']==15 and m['dynamicCount']==10
    for name,sha in m['sourceHashes'].items():
        assert hashlib.sha256((root/name).read_bytes()).hexdigest()==sha, f'Stale static workshop art: {name}'
    for asset in [m['base']]+m['fronts']+m['bodies']:
        p=root/'assets'/asset['url']
        assert hashlib.sha256(p.read_bytes()).hexdigest()==asset['sha256'] and p.stat().st_size==asset['bytes']
        with Image.open(p) as im:
            assert list(im.size)==asset['size'] and im.mode=='RGBA'
