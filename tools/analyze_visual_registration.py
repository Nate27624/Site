"""Diagnose edge-localized differences in matched native/retained screenshots.

Do not treat blurred comparisons as a release gate. Always report original
pixels first; the softened rows help distinguish tiny sampling shifts from
broader changes to artwork, opacity, or composition.
"""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--native',type=Path,required=True)
p.add_argument('--candidate',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
p.add_argument('--heatmap',type=Path)
a=p.parse_args()
native=Image.open(a.native).convert('RGB')
candidate=Image.open(a.candidate).convert('RGB')
assert native.size==candidate.size
result={'size':native.size,'diagnosticOnly':True,'scaleSpace':[]}
def stats(ref,other):
    delta=np.abs(np.asarray(ref,dtype=np.int16)-np.asarray(other,dtype=np.int16))
    return delta,{'mean':float(delta.mean()),'fractionOver10':float(np.mean(delta.max(axis=-1)>10))}
for radius in (0,.8,1.5,3,5):
    ref=native.filter(ImageFilter.GaussianBlur(radius)) if radius else native
    other=candidate.filter(ImageFilter.GaussianBlur(radius)) if radius else candidate
    delta,summary=stats(ref,other)
    result['scaleSpace'].append({'physicalRadius':radius,**summary})
    if not radius:
        d=delta.max(axis=-1)
        h,w=d.shape
        result['hotTiles']=sorted(
            ({'x':x,'y':y,'over10Pixels':int(np.sum(d[y:y+128,x:x+128]>10)),
              'maxChannelMean':float(d[y:y+128,x:x+128].mean())}
             for y in range(0,h,128) for x in range(0,w,128)),
            key=lambda t:t['over10Pixels'],reverse=True)[:25]
        if a.heatmap:
            dim=np.asarray(native,dtype=np.float32)*.38
            dim[:,:,0]=np.minimum(255,dim[:,:,0]+np.clip(d.astype(float)*4,0,255))
            im=Image.fromarray(dim.astype(np.uint8))
            im.thumbnail((1440,900))
            a.heatmap.parent.mkdir(parents=True,exist_ok=True)
            im.save(a.heatmap)
a.out.parent.mkdir(parents=True,exist_ok=True)
a.out.write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result['scaleSpace']))
