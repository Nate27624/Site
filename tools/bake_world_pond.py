"""Lossless source crop export; no runtime canvas prep or pixel readback."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
from PIL import Image

parser=ArgumentParser()
parser.add_argument('output',type=Path)
args=parser.parse_args()
out=args.output
out.mkdir(parents=True,exist_ok=False)
source=Path('assets/layered/pond-startup-v1.webp')
im=Image.open(source).convert('RGBA')
assert im.size==(560,448)
crops={'orange':(362,340,444,387),'blue':(362,387,450,434),'lilies':(0,340,360,448)}
manifest={'sourceSHA256':sha256(source.read_bytes()).hexdigest(),'images':{}}
for name,box in crops.items():
    crop=im.crop(box);path=out/(name+'.png')
    crop.save(path,optimize=True)
    assert Image.open(path).convert('RGBA').tobytes()==crop.tobytes()
    manifest['images'][name]={'sourceRect':box,'size':crop.size,'sha256':sha256(path.read_bytes()).hexdigest()}
# Exact bank pixel mask used by createWaterHitMask: source-space bank coords.
# Omit the 320x560 remainder unavailable to interaction. Same inclusive range
# as native waterMaskBox, with no runtime pixels read from a canvas.
x,y,w,h=76-15,670-605,516-76+1,781-670+1
bank=im.crop((x,y,x+w,y+h))
raw=bank.tobytes()
bits=bytes(int(a>190 and b>r+15 and g>r+7) for r,g,b,a in zip(raw[0::4],raw[1::4],raw[2::4],raw[3::4]))
path=out/'water-hit.bin';path.write_bytes(bits)
manifest['mask']={'bankBox':[x,y,w,h],'size':len(bits),'sha256':sha256(bits).hexdigest()}
(out/'pond.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps(manifest,indent=2))
