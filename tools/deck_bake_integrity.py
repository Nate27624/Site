"""Validate exact source-provenanced lower-deck stone texture."""
import hashlib,json
from pathlib import Path
from PIL import Image
def verify_deck_extension(root:Path)->dict:
    folder=root/'assets/layered/prepared-deck'
    manifest=json.loads((folder/'provenance.json').read_text())
    expected={'src/rooms/architecture/deck-extension-art.js','src/rooms/architecture/deck-stone-texture.js','assets/layered/raw.webp'}
    assert set(manifest['sources'])==expected,'Invalid deck provenance sources'
    for name,digest in manifest['sources'].items():
        assert hashlib.sha256((root/name).read_bytes()).hexdigest()==digest,f'Stale deck source: {name}'
    asset=manifest['asset'];assert asset['name']=='deck-extension.png' and asset['differentChannels']==0 and asset['maxDelta']==0
    file=folder/asset['name'];data=file.read_bytes()
    assert hashlib.sha256(data).hexdigest()==asset['sha256'] and len(data)==asset['encodedBytes'],'Stale prepared deck texture'
    with Image.open(file) as img:assert img.size==(377,46) and img.mode=='RGBA'
    return manifest
