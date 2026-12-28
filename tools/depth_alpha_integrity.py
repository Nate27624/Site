"""Immutable source alpha indexes for the original visible depth artwork.
No resampling or image edits; RGBA alpha is encoded as simple byte runs."""
import base64,json,hashlib
from itertools import groupby
from pathlib import Path
from PIL import Image
ASSETS={'workstation':'layered/prepared-furniture/workstation.png','desk-monitors':'layered/desk-monitors.webp','desk-chair':'layered/prepared-furniture/desk-chair.png','potted-plant':'layered/potted-plant.png'}
DEST='assets/layered/prepared-depth-alpha.json'
def sha(data):return hashlib.sha256(data).hexdigest()
def generate(root):
    specs={}
    for id,asset in ASSETS.items():
        p=root/'assets'/asset
        with Image.open(p) as im:
            w,h=im.size;alpha=im.convert('RGBA').getchannel('A').tobytes()
        runs=bytearray()
        for value,group in groupby(alpha):
            n=sum(1 for _ in group)
            for _ in range(n//255):runs.extend((255,value))
            if n%255:runs.extend((n%255,value))
        specs[id]={'asset':asset,'assetSha256':sha(p.read_bytes()),'width':w,'height':h,'alphaSha256':sha(alpha),'rle':base64.b64encode(runs).decode()}
    return json.dumps(specs,separators=(',',':'))+'\n'
def verify_depth_alpha(root):
    if (root/DEST).read_text()!=generate(root):raise ValueError('Prepared static depth alpha is stale; regenerate with tools/depth_alpha_integrity.py')
if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]
    (root/DEST).write_text(generate(root))
