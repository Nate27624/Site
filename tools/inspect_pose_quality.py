"""Complement exact physical pixel comparisons with display-scale art diagnostics.

Not a replacement for the strict raw-pixel gate or human visual review.
The metrics report local contrast/structure at the intended CSS viewport
and highlight where downsampling, registration or missing art changed it.
"""
import argparse
import json
from pathlib import Path
from statistics import median
from PIL import Image,ImageChops,ImageFilter,ImageStat

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--pairs",nargs="+",type=Path,required=True)
p.add_argument("--viewport",nargs=2,type=int,default=[1536,791])
p.add_argument("--out",type=Path,required=True)
a=p.parse_args()

def mean_abs(x,y):
    return sum(ImageStat.Stat(ImageChops.difference(x,y)).mean)/len(x.getbands())

def ssim(x,y):
    # Nonoverlapping local luminance windows, population variances.
    # This deliberately reports a reproducible structural diagnostic,
    # not a library implementation of multi-scale SSIM or a pass threshold.
    x=x.get_flattened_data();y=y.get_flattened_data();n=len(x)
    mx=sum(x)/n;my=sum(y)/n
    vx=sum(v*v for v in x)/n-mx*mx;vy=sum(v*v for v in y)/n-my*my
    cov=sum(a*b for a,b in zip(x,y))/n-mx*my
    c1=(.01*255)**2;c2=(.03*255)**2
    return ((2*mx*my+c1)*(2*cov+c2))/((mx*mx+my*my+c1)*(vx+vy+c2))

def percentile(xs,p):
    z=sorted(xs);return z[max(0,min(len(z)-1,int(p*(len(z)-1))))]

rows=[]
for pair in a.pairs:
    native=Image.open(pair/"native.png").convert("RGB");gpu=Image.open(pair/"gpu.png").convert("RGB")
    assert native.size==gpu.size
    # Physical screenshots contain the actual different raster budgets.
    # Display-scale reduction makes the original CSS layout comparable.
    x=native.resize(tuple(a.viewport),Image.Resampling.BOX);y=gpu.resize(tuple(a.viewport),Image.Resampling.BOX)
    l=x.convert("L");r=y.convert("L");le=l.filter(ImageFilter.FIND_EDGES);re=r.filter(ImageFilter.FIND_EDGES)
    windows=[]
    for top in range(16,l.height-32,32):
        for left in range(16,l.width-32,32):
            box=(left,top,left+32,top+32)
            edge=ImageStat.Stat(le.crop(box)).mean[0];edge2=ImageStat.Stat(re.crop(box)).mean[0]
            windows.append({"box":box,"ssim":ssim(l.crop(box),r.crop(box)),"meanRgb":mean_abs(x.crop(box),y.crop(box)),"nativeEdge":edge,"gpuEdge":edge2})
    detailed=[z for z in windows if z["nativeEdge"]>=6]
    ratios=[z["gpuEdge"]/z["nativeEdge"] for z in detailed]
    scores=[z["ssim"] for z in windows]
    data={"pair":pair.name,"artifact":json.loads((pair/"results.json").read_text())["artifact"],
          "physicalMean":mean_abs(native,gpu),"cssMean":mean_abs(x,y),
          "cssBlur1Mean":mean_abs(x.filter(ImageFilter.GaussianBlur(1)),y.filter(ImageFilter.GaussianBlur(1))),
          "localLumaStructureMedian":median(scores),"localLumaStructureP05":percentile(scores,.05),
          "localWindowsBelow95":sum(v<.95 for v in scores)/len(scores),
          "detailEdgeRatioMedian":median(ratios),"detailEdgeRatioP05":percentile(ratios,.05),
          "detailWindows":len(detailed),"worstMeanWindows":sorted(windows,key=lambda z:-z["meanRgb"])[:10]}
    rows.append(data);print({k:v for k,v in data.items() if k not in ("artifact","worstMeanWindows")},flush=True)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps({"viewport":a.viewport,"note":"Diagnostic only; actual strict image gate and human visual review remain independent.","samples":rows},indent=2)+"\n")
