"""Strict visual parity with a tiny, exact authored blossom-AA exception.

All scene pixels keep the existing five-level limit. Chrome's vector
ellipse coverage can differ by one or two pixels between otherwise equal
draw batching; permit only the current native petal geometry, not a broad
tree/pond mask or stale particle trails. Report raw peak and every exception.
"""
import math
from functools import reduce
from PIL import ImageChops

def tree_states_equal(a,b):
    if len(a)!=len(b):return False
    return all(p['visible']==q['visible'] and all(abs(p[k]-q[k])<1e-6 for k in ('x','y','angle','alpha'))for p,q in zip(a,b))

def parity(delta,viewport,tree_box,petals,*,max_outliers=4,peak_limit=12):
    peak=max(v for _,v in delta.getextrema())
    mx=reduce(ImageChops.lighter,delta.split());mask=mx.point(lambda v:255 if v>5 else 0)
    count=mask.histogram()[255];bbox=mask.getbbox()
    result={'peak':peak,'outliersOver5':count,'petalPixels':[],'accepted':not count}
    if not count or count>max_outliers or peak>peak_limit:return result
    w,h,dpr=viewport
    u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
    x,y,bw,bh=tree_box
    # Native painter maps the authored 260x241 plane to tree box, then
    # draws a 3x1.5 rotated ellipse. Only allow the ellipse silhouette
    # plus the extent of a physical AA sample (one physical pixel).
    margin=1.0/(u*dpr*min(bw/260,bh/241))
    l,t,r,b=bbox
    for py in range(t,b):
        for px in range(l,r):
            if mask.getpixel((px,py))==0:continue
            wx=672+((px+.5)/dpr-w/2)/u
            wy=378+((py+.5)/dpr-h/2)/u
            sx=(wx-x)*260/bw;sy=(wy-y)*241/bh
            if not 0<=sx<=260 or not 0<=sy<=241:return result
            matches=[]
            for i,p in enumerate(petals):
                if not p['visible'] or p['alpha']<=0:continue
                dx=sx-p['x'];dy=sy-p['y'];c=math.cos(p['angle']);s=math.sin(p['angle'])
                nx=dx*c+dy*s;ny=-dx*s+dy*c
                if math.hypot(nx/(3+margin),ny/(1.5+margin))<=1:matches.append(i)
            if not matches:return result
            result['petalPixels'].append({'x':px,'y':py,'delta':mx.getpixel((px,py)),'nativePetals':matches})
    result['accepted']=len(result['petalPixels'])==count
    return result
