"""Offline native static plate atlas. Exact frozen c75 art only; no runtime raster.
Outputs a lossless WebP (or optional PNG) atlas, immutable Float32 x/y/UV triangle VBO, and hashed manifest.
Use --analyze-only for independent in-memory source proof, no file writes.
"""
import argparse,hashlib,io,json,math,struct
from pathlib import Path
from PIL import Image,ImageChops,ImageFilter

MAP_SHA="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
SOURCE="c75cf3221d10c9365889d8c5d1638bd71c513ec4"
ART={
 "base-0":(1990,276,"175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1"),
 "pond-0":(647,366,"a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364"),
 "pond-1":(255,391,"de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d"),
 "house-3":(956,650,"86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"),
 "sofa-0":(534,200,"b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a"),
 "rails-0":(423,360,"b62d619fc3b5e0912131728b8fe89404e926d4fb8becb3ce6ed7f4e4b79bf061"),
 "base-consolidated-0":(1997,1240,"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"),
 "house-consolidated-1":(1156,817,"1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1"),
 "table-consolidated-2":(1793,957,"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425")}
GUTTER=2
def sha(b):return hashlib.sha256(b).hexdigest()
def need(cond,msg):
    if not cond:raise ValueError(msg)
def intersect(a,b):return a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
def core_tiles(im,cell):
    """Integer nonoverlap draw cores. Bilinear support can enter a cell
    from alpha in adjacent one-texel ring; include that ring before bbox."""
    alpha=im.getchannel("A");W,H=im.size;out=[]
    for y in range(0,H,cell):
        for x in range(0,W,cell):
            X,Y=min(x+cell,W),min(y+cell,H)
            l,t=max(0,x-1),max(0,y-1);r,b=min(W,X+1),min(H,Y+1)
            q=alpha.crop((l,t,r,b)).getbbox()
            if q is None:continue
            L,T,R,B=max(x,l+q[0]-1),max(y,t+q[1]-1),min(X,l+q[2]+1),min(Y,t+q[3]+1)
            if L<R and T<B:out.append((L,T,R,B))
    return out
def tile_metrics(ts):
    return {"tiles":len(ts),"sourcePixels":sum((r-l+2*GUTTER)*(b-t+2*GUTTER) for l,t,r,b in ts),"corePixels":sum((r-l)*(b-t) for l,t,r,b in ts)}
def choose(choices,strategy):
    out={}
    for k,v in choices.items():
        if strategy!="adaptive":out[k]=int(strategy.removeprefix("fixed"));continue
        a={c:tile_metrics(ts)["sourcePixels"] for c,ts in v.items()}
        # Prefer 128 only for material source area reduction; prefer 512
        # only when fewer tiles without >5% increase. Deterministic offline.
        out[k]=128 if a[128]<=.85*a[256] and len(v[128])-len(v[256])<=80 else 512 if a[512]<=1.05*a[256] and len(v[512])<=.75*len(v[256]) else 256
    return out
def maxrect(items,W,H):
    """No rotation: original positive texture/world axes preserved."""
    free=[(0,0,W,H)];slots={}
    for id,w,h in sorted(items,key=lambda z:(-max(z[1],z[2]),-z[1]*z[2],z[0])):
        fits=[(min(F[2]-w,F[3]-h),max(F[2]-w,F[3]-h),F[1],F[0],i) for i,F in enumerate(free) if w<=F[2] and h<=F[3]]
        if not fits:return None
        _,_,Y,X,_=min(fits);slots[id]=(X,Y,w,h);new=[]
        for x,y,BW,BH in free:
            if X>=x+BW or X+w<=x or Y>=y+BH or Y+h<=y:new.append((x,y,BW,BH));continue
            if X>x:new.append((x,y,X-x,BH))
            if X+w<x+BW:new.append((X+w,y,x+BW-X-w,BH))
            if Y>y:new.append((x,y,BW,Y-y))
            if Y+h<y+BH:new.append((x,Y+h,BW,y+BH-Y-h))
        new=list(dict.fromkeys(new))
        free=[a for i,a in enumerate(new) if not any(i!=j and a[0]>=b[0] and a[1]>=b[1] and a[0]+a[2]<=b[0]+b[2] and a[1]+a[3]<=b[1]+b[3] for j,b in enumerate(new))]
    aw=max(x+w for x,y,w,h in slots.values());ah=max(y+h for x,y,w,h in slots.values())
    return aw,ah,aw*ah,slots
def pack(items,max_dim,max_pixels):
    total=sum(w*h for _,w,h in items)
    if not items or total>max_dim*max_dim or total>max_pixels:return None
    wmin=max(max(w for _,w,h in items),math.ceil(total/max_dim))
    best=None
    for W in sorted(set(range(max(max_dim//2,wmin),max_dim+1,16))|{max_dim}):
        for H in sorted({max_dim,min(max_dim,math.ceil(total/W*1.02)),min(max_dim,math.ceil(total/W*1.08))}):
            z=maxrect(items,W,H)
            if z and z[2]<=max_pixels and (best is None or (z[2],max(z[:2]),z[0],z[1])<(best[2],max(best[:2]),best[0],best[1])):best=z
    return best
def clamped_tile(im,core):
    """Exact original RGBA, true two-pixel neighboring gutter. At only
    original image outer edges duplicate the closest source texel."""
    l,t,r,b=core;L,T,R,B=l-GUTTER,t-GUTTER,r+GUTTER,b+GUTTER;W,H=im.size
    x0,y0,x1,y1=max(0,L),max(0,T),min(W,R),min(H,B)
    rows=Image.new("RGBA",(R-L,y1-y0));part=im.crop((x0,y0,x1,y1));rows.paste(part,(x0-L,0))
    if L<0:rows.paste(im.crop((0,y0,1,y1)).resize((-L,y1-y0),Image.Resampling.NEAREST),(0,0))
    if R>W:rows.paste(im.crop((W-1,y0,W,y1)).resize((R-W,y1-y0),Image.Resampling.NEAREST),(W-L,0))
    result=Image.new("RGBA",(R-L,B-T));result.paste(rows,(0,y0-T))
    if T<0:result.paste(rows.crop((0,0,R-L,1)).resize((R-L,-T),Image.Resampling.NEAREST),(0,0))
    if B>H:result.paste(rows.crop((0,y1-y0-1,R-L,y1-y0)).resize((R-L,B-H),Image.Resampling.NEAREST),(0,H-T))
    return result
def sample_proof(im,page,core,slot):
    """Exact four bilinear contributing texels including zero-alpha and
    global edge clamp. Rational sample points include every tile edge,
    interior and near-edge positions, not just texel-center samples."""
    l,t,r,b=core;x,y,w,h=slot;W,H=im.size
    def positions(a,z):
        return sorted({a,a+min(.0625,(z-a)/2),a+min(.5,(z-a)/2),(a+z)/2,z-min(.5,(z-a)/2),z-min(.0625,(z-a)/2),z})
    count=0;source=im.load();atlas=page.load()
    for u in positions(l,r):
        for v in positions(t,b):
            i=math.floor(u-.5);j=math.floor(v-.5)
            for yy in (j,j+1):
                for xx in (i,i+1):
                    a=source[max(0,min(W-1,xx)),max(0,min(H-1,yy))]
                    X,Y=x+GUTTER+xx-l,y+GUTTER+yy-t
                    need(x<=X<x+w and y<=Y<y+h,"Filter texel escaped true gutter")
                    need(a==atlas[X,Y],"Source/atlas sample RGBA differs")
                    count+=1
    return count
def build(source_dir,strategy="adaptive",max_dim=2048,max_pixels=4_200_000,encoding="webp"):
    source_dir=Path(source_dir);raw=(source_dir/"world.json").read_bytes();need(sha(raw)==MAP_SHA,"Unpinned c75 map")
    m=json.loads(raw);order=[s["plate"] for band in ("base","pond","house","sofa","table","rails") for s in m["painterBands"][band] if "plate" in s]
    need(len(order)==len(set(order))==9 and set(order)==set(ART),"Static painter manifest changed")
    rects={n:[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5] for n,l,t,r,b in m["layers"] if n in ART}
    ims={};choices={};stats={};pins={}
    for k in order:
        W,H,expected=ART[k];source=(source_dir/(k+".webp")).read_bytes();need(sha(source)==expected,"Unpinned plate "+k)
        a=Image.open(io.BytesIO(source));need(a.size==(W,H) and not a.info.get("icc_profile") and getattr(a,"n_frames",1)==1,"Changed source dimensions/colorspace "+k)
        im=a.convert("RGBA");ims[k]=im;alpha=im.getchannel("A");nonzero=W*H-alpha.histogram()[0]
        need(nonzero>0,"Unexpected empty source plate")
        choices[k]={c:core_tiles(im,c) for c in (128,256,512)}
        pins[k]={"file":k+".webp","sourceSHA256":expected,"decodedRGBA256":sha(im.tobytes()),"size":[W,H],"nonzeroAlphaPixels":nonzero}
        stats[k]={str(c):tile_metrics(ts) for c,ts in choices[k].items()}
    selection=choose(choices,strategy);items=[];records=[]
    for k in order:
        for i,core in enumerate(choices[k][selection[k]]):
            l,t,r,b=core;id=k+"/"+str(i).zfill(4);w,h=r-l+2*GUTTER,b-t+2*GUTTER
            items.append((id,w,h));records.append((k,id,core))
    packed=pack(items,max_dim,max_pixels)
    need(packed is not None,"Static atlas budget/limits; retain original renderer")
    aw,ah,area,slots=packed;page=Image.new("RGBA",(aw,ah))
    boxes=[]
    for k,id,core in records:
        x,y,w,h=slots[id];box=(x,y,x+w,y+h);need(not any(intersect(box,b) for b in boxes),"Atlas overlap");boxes.append(box)
        tile=clamped_tile(ims[k],core);need(tile.size==(w,h),"Gutter dimensions");page.paste(tile,(x,y))
    sourceSamples=0;manifestPlates={};vertices=bytearray();tiles=[];vertexCount=0
    for k in order:
        im=ims[k];W,H=im.size;coverage=Image.new("L",im.size,0);first=vertexCount;rx,ry,rw,rh=rects[k]
        for key,id,core in records:
            if key!=k:continue
            l,t,r,b=core;need(coverage.crop(core).getbbox() is None,"Non-overlap core invariant")
            coverage.paste(255,core);x,y,w,h=slots[id];need(page.crop((x,y,x+w,y+h)).tobytes()==clamped_tile(im,core).tobytes(),"Lossless atlas crop mismatch")
            sourceSamples+=sample_proof(im,page,core,slots[id])
            # Pixel-edge UV mapping; adjacent tiles use exactly identical
            # world coordinate formula and Float32 rounding at shared edge.
            # Original source draw maps texel pixels linearly to world rect.
            for u,v in ((l,t),(r,t),(l,b),(l,b),(r,t),(r,b)):
                wx=rx+u*rw/W;wy=ry+v*rh/H;au=(x+GUTTER+u-l)/aw;av=(y+GUTTER+v-t)/ah
                vertices+=struct.pack("<4f",wx,wy,au,av);vertexCount+=1
            tiles.append({"id":id,"plate":k,"core":list(core),"page":0,"atlas":[x,y,w,h],"gutter":GUTTER})
        expanded=im.getchannel("A").point(lambda a:255 if a else 0).filter(ImageFilter.MaxFilter(3))
        need(ImageChops.subtract(expanded,coverage).getbbox() is None,"Lost nonzero bilinear support "+k)
        need(vertexCount>first and (vertexCount-first)%6==0,"Missing plate mesh")
        manifestPlates[k]={**pins[k],"worldRect":rects[k],"cell":selection[k],"spans":[{"page":0,"first":first,"count":vertexCount-first}]}
    encoded=io.BytesIO()
    if encoding=="webp":page.save(encoded,format="WEBP",lossless=True,exact=True,method=6)
    elif encoding=="png":page.save(encoded,format="PNG",compress_level=6,optimize=False)
    else:raise ValueError("Unsupported lossless atlas encoding")
    atlasFile="static-plates-0."+encoding
    atlasBytes=encoded.getvalue();need(Image.open(io.BytesIO(atlasBytes)).convert("RGBA").tobytes()==page.tobytes(),"Lossless atlas roundtrip (including hidden RGB)")
    vb=bytes(vertices);need(len(vb)==vertexCount*16,"Immutable VBO byte count")
    sourcePixels=sum(W*H for W,H,_ in ART.values());corePixels=sum((r-l)*(b-t) for _,__,(l,t,r,b) in records);tilePixels=sum(w*h for _,w,h in items)
    manifest={"version":1,"source":SOURCE,"mapSHA256":MAP_SHA,"strategy":strategy,"gutter":GUTTER,"sourceColorspace":"decoded RGBA, no ICC, upload premultiplied","plateOrder":order,"plates":manifestPlates,
      "pages":[{"file":atlasFile,"encoding":"webp-lossless-exact" if encoding=="webp" else "png-lossless","size":[aw,ah],"sha256":sha(atlasBytes),"decodedRGBA256":sha(page.tobytes())}],
      "vertices":{"file":"static-plates-vbo.bin","sha256":sha(vb),"count":vertexCount,"strideFloats":4,"bytes":len(vb)},"tiles":tiles,
      "metrics":{"originalPixels":sourcePixels,"nonzeroAlphaPixels":sum(v["nonzeroAlphaPixels"] for v in pins.values()),"tilePixels":tilePixels,"allocatedAtlasPixels":area,"drawCorePixels":corePixels,"tileCount":len(tiles),"vertexBytes":len(vb)},
      "proof":{"nonOverlapCore":True,"nonzeroBilinearSupport":True,"losslessAtlasRGBA":True,"sampledFilterTexels":sourceSamples,"browserPixelVerified":False,"performanceMeasured":False},
      "cellComparisons":stats}
    manifestBytes=(json.dumps(manifest,sort_keys=True,separators=(",",":"))+"\n").encode("utf8")
    return manifest,{atlasFile:atlasBytes,"static-plates-vbo.bin":vb,"static-plates.json":manifestBytes}
def main():
    p=argparse.ArgumentParser();p.add_argument("source_dir",type=Path);p.add_argument("--out",type=Path);p.add_argument("--strategy",choices=("adaptive","fixed128","fixed256","fixed512"),default="adaptive");p.add_argument("--max-dim",type=int,default=2048);p.add_argument("--max-pixels",type=int,default=4_200_000);p.add_argument("--encoding",choices=("webp","png"),default="webp");p.add_argument("--analyze-only",action="store_true");a=p.parse_args()
    need(a.max_dim in (2048,4096) and 0<a.max_pixels<=16_777_216,"Explicit bounded atlas limits required")
    m,files=build(a.source_dir,a.strategy,a.max_dim,a.max_pixels,a.encoding)
    if not a.analyze_only:
        need(a.out is not None and not a.out.exists(),"Use a new output directory");a.out.mkdir(parents=True)
        for n,b in files.items():(a.out/n).write_bytes(b)
    print(json.dumps({"strategy":a.strategy,"metrics":m["metrics"],"page":m["pages"][0]["size"],"cells":{k:p["cell"] for k,p in m["plates"].items()},"proof":m["proof"],"files":{n:{"bytes":len(b),"sha256":sha(b)} for n,b in files.items()}},indent=2))
if __name__=="__main__":main()
