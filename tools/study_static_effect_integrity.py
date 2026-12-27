"""Guard the coherent study band against stale authored static pixels."""
import hashlib,json
from PIL import Image

def verify_study_static_effects(root):
    m=json.loads((root/'assets/layered/study-static-effects/provenance.json').read_text())
    assert m['staticCount']==6 and m['dynamicCount']==8
    for name,sha in m['sourceHashes'].items():
        assert hashlib.sha256((root/name).read_bytes()).hexdigest()==sha, f'Stale static study art: {name}'
    for asset in [m['base']]+m['fronts']+m['bodies']:
        p=root/'assets'/asset['url']
        assert hashlib.sha256(p.read_bytes()).hexdigest()==asset['sha256'] and p.stat().st_size==asset['bytes']
        with Image.open(p) as im:
            assert list(im.size)==asset['size'] and im.mode=='RGBA'
