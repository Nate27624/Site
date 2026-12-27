"""The prepared floor is actual original canvas pixels, not a replacement drawing."""
import hashlib,json
from PIL import Image
def verify_kitchen_foundation(root):
    folder=root/'assets/layered/prepared-kitchen';meta=json.loads((folder/'foundation.provenance.json').read_text())
    media=folder/'foundation.webp';sha=lambda data:hashlib.sha256(data).hexdigest()
    assert sha(media.read_bytes())==meta['mediaSHA']
    assert sha((root/'assets/layered/raw.webp').read_bytes())==meta['rawHouseSHA']
    s=(root/'src/rooms/kitchen/kitchen-foundation.js').read_text()
    start=s.index(' // Carry a single');stop=s.index('baySource=house.src;',start)
    assert sha(s[start:stop].encode())==meta['authorSHA'],'Kitchen floor authored art changed'
    with Image.open(media) as im:
        assert list(im.size)==meta['size'] and sha(im.convert('RGBA').tobytes())==meta['pixelSHA']
