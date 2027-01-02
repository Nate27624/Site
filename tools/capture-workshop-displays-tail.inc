    import math
    from PIL import ImageChops,ImageDraw
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    assert artifact(root)["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
    assert p.evaluate("()=>{const b=document.querySelector('#layered-stage').getBoundingClientRect();return [b.x,b.y,b.width,b.height]}")==[28,53,1344,756]
    canonical=G8_ART/"frozen-c75"
    rack=G8_ART/"optional-server-rack"
    old=json.loads((canonical/"world.json").read_text());assert SHA((canonical/"world.json").read_bytes())=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
    raw=(rack/"table-consolidated-2.webp").read_bytes();assert SHA(raw)=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
    current=[q for q in data["captureMembers"] if q["capture"] in {"table-"+str(i) for i in range(6)} and q["id"]!="layered-lab-puppy"]
    targetRows=[q for q in old["captureMembers"] if q["capture"] in {"table-"+str(i) for i in range(6)} and q["id"]!="layered-lab-puppy"]
    assert current==targetRows
    spec=[{"id":"lab-displays","z":960,"order":149,"box":[863,543,93,86],"source":[203,22,115,111],"support":[213,30,307,120],"duration":1.35},{"id":"lab-scope","z":970,"order":150,"box":[949,576,31,46],"source":[308,69,40,58],"support":[314,82,340,114],"duration":1.25}]
    def shot(orders):
        if not orders:return Image.new("RGBA",(2100,1293))
        selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
        style=p.add_style_tag(content="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
        try:
            p.wait_for_timeout(120)
            im=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
            assert im.size==(2100,1293);return im
        finally:style.evaluate("e=>e.remove()")
    def peak(a,b):return max(v for _,v in ImageChops.difference(a,b).getextrema())
    def masked_peak(a,b,m):
        return max(v for band in ImageChops.difference(a,b).split() for v in ImageChops.multiply(band,m).getextrema())
    def emit(name,im):
        dest=out/(name+".png");im.save(dest);raw=dest.read_bytes()
        print("ASSET",name+".png",SHA(raw),base64.b64encode(raw).decode(),flush=True)
    proof={"pass":False,"scope":"exact native original registered effect, static support and source assets","rows":[]}
    def save():(out/"capture-proof.json").write_text(json.dumps(proof,indent=2)+"\n")
    save()
    ox,oy,ex,ey=159,219,1952,1176
    assert tuple(next(q[1:] for q in old["layers"] if q[0]=="table-consolidated-2"))==(ox,oy,ex,ey)
    baked=Image.open(io.BytesIO(raw)).convert("RGBA");assert baked.size==(1793,957)
    modified=baked.copy()
    historic=Image.new("RGBA",(2100,1293));historic.paste(baked,(ox,oy))
    allOrders=[q["order"] for q in targetRows]
    allMask=Image.new("L",historic.size);ad=ImageDraw.Draw(allMask)
    for s in spec:
        native=p.evaluate("""id=>{const stage=document.querySelector('#layered-stage'),c=document.getElementById('layered-'+id),r=stage.getBoundingClientRect(),b=c.getBoundingClientRect(),cs=getComputedStyle(c);return {tag:c.tagName,order:[...stage.children].indexOf(c),z:+cs.zIndex,box:[b.x-r.x,b.y-r.y,b.width,b.height],canvas:[c.width,c.height],opacity:cs.opacity,transform:cs.transform,raw:c.toDataURL().split(',')[1],split:c.workshopEffectController?.isActive()===true}}""",s["id"])
        src=Image.open(io.BytesIO(base64.b64decode(native.pop("raw")))).convert("RGBA")
        assert native["tag"]=="CANVAS" and native["order"]==s["order"] and native["z"]==s["z"] and native["split"],native
        assert max(abs(a-b) for a,b in zip(native["box"],s["box"]))<=1/64 and native["canvas"]==s["box"][2:],native
        assert native["opacity"]=="1" and native["transform"] in ("none","matrix(1, 0, 0, 1, 0, 0)")
        x,y,w,h=s["box"];sx,sy,sw,sh=s["source"];l,t,r,bb=s["support"]
        # Padded complete source support, including bilinear and subpixel borders.
        q=(math.floor((28+x+(l-sx)*w/sw-2)*1.5)-1,math.floor((53+y+(t-sy)*h/sh-2)*1.5)-1,math.ceil((28+x+(r-sx)*w/sw+2)*1.5)+1,math.ceil((53+y+(bb-sy)*h/sh+2)*1.5)+1)
        guard=(q[0]-3,q[1]-3,q[2]+3,q[3]+3);roi=tuple(v-(ox if i%2==0 else oy) for i,v in enumerate(q))
        mask=Image.new("L",historic.size);ImageDraw.Draw(mask).rectangle((q[0],q[1],q[2]-1,q[3]-1),fill=255);ad.rectangle((q[0],q[1],q[2]-1,q[3]-1),fill=255)
        ring=Image.new("L",historic.size);ImageDraw.Draw(ring).rectangle((guard[0],guard[1],guard[2]-1,guard[3]-1),fill=255);ring=ImageChops.subtract(ring,mask)
        pre=shot([r["order"] for r in targetRows if (r["z"],r["order"])<(s["z"],s["order"])])
        post=shot([r["order"] for r in targetRows if (r["z"],r["order"])>(s["z"],s["order"])])
        on=shot(allOrders);off=shot([i for i in allOrders if i!=s["order"]]);actor=shot([s["order"]]);body=shot([143]);recreated=pre.copy();recreated.alpha_composite(actor);recreated.alpha_composite(post)
        row={**s,"native":native,"deviceSupport":q,"plateROI":roi,"guard":guard,"bodyAlpha":body.crop(q).getchannel("A").getextrema(),"preAlpha":pre.crop(q).getchannel("A").getextrema(),"postAlpha":post.crop(q).getchannel("A").getextrema(),"onVsRecreatedPeak":masked_peak(on,recreated,mask),"onOffSupportPeak":masked_peak(on,off,mask),"offPreSupportPeak":masked_peak(off,pre,mask),"outsideTargetRemovalPeak":masked_peak(on,off,ImageChops.invert(mask)),"perimeterFrozenPeak":masked_peak(on,historic,ring)}
        print("ROW",json.dumps(row),flush=True);proof["rows"].append(row);save()
        for name,img in [("on",on),("off",off),("pre",pre),("post",post),("actor",actor),("body",body),("frozen",historic)]:
            img.crop(guard).save(out/(s["id"]+"-"+name+".png"))
        emit(s["id"]+"-clean",off.crop(q));emit(s["id"]+"-source",src);emit(s["id"]+"-post",post.crop(q));emit(s["id"]+"-actor",actor.crop(q));emit(s["id"]+"-on",on.crop(q))
        # Algebraic source-over correction: output premul rgb = post.rgb*effect.a + effect.rgb*(1-post.a), alpha = effect.a.
        # This is the dynamic layer above the already composed clean table (pre+post); it preserves static foreground.
        E,P,O,N=map(lambda im:im.crop(q),(actor,post,off,on));err=[];overlay=[]
        for e,pix,o,n in zip(E.getdata(),P.getdata(),O.getdata(),N.getdata()):
            ea=e[3]/255;pa=pix[3]/255;oa=o[3]/255;na=n[3]/255
            premul=[pix[k]/255*pa*ea+e[k]/255*ea*(1-pa) for k in range(3)]
            candidate=[premul[k]+o[k]/255*oa*(1-ea) for k in range(3)]+[ea+oa*(1-ea)]
            expected=[n[k]/255*na for k in range(3)]+[na]
            err.extend(abs(a-b)*255 for a,b in zip(candidate,expected));overlay.append(tuple(round(v/ea*255) if ea else 0 for v in premul)+(e[3],))
        postRaw=bytes(v for px in P.getdata() for v in tuple(round(px[k]*px[3]/255) for k in range(3))+(px[3],))
        (out/(s["id"]+"-post.rgba")).write_bytes(postRaw)
        row["postRGBA"]={"sha256":SHA(postRaw),"bytes":len(postRaw),"size":P.size,"worldBox":[q[0]/1.5-28,q[1]/1.5-53,(q[2]-q[0])/1.5,(q[3]-q[1])/1.5]}
        row["postCorrectedPremulMean"]=sum(err)/len(err);row["postCorrectedPremulPeak"]=max(err);row["postCorrectedPremulP95"]=sorted(err)[int(.95*(len(err)-1))]
        print("POST-CORRECTED",json.dumps(row),flush=True)
        im=Image.new("RGBA",E.size);im.putdata(overlay);emit(s["id"]+"-corrected",im)
        # If post overlays occur, report them and HOLD direct overlay; do not erase unrelated art.
        assert row["onOffSupportPeak"]>0 and row["outsideTargetRemovalPeak"]==0,row
        # Frozen perimeter is preserved pixel-for-pixel by replacement only inside q; the actual source diagnostic
        # has a one-count browser compositor rounding difference. The new post-corrected approach must match
        # original full compositing in premultiplied values, not the rejected naive direct overlay.
        assert row["perimeterFrozenPeak"]<=1 and row["onVsRecreatedPeak"]<=1 and row["postCorrectedPremulPeak"]<=2.5 and row["postCorrectedPremulP95"]<=1.5,row
        modified.paste(off.crop(q),roi[:2])
    # Source-defined hit support (native hit radius 3, alpha >20). Target effect
    # lies inside its own immutable body hit support, and later static tools/bench
    # must remain frontmost. Live puppy/printer are independently routed earlier.
    depthRaw=(canonical/"world-depth-alpha.bin").read_bytes()
    assert SHA(depthRaw)=="86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25"
    planes={r["id"]:r for g in old["depthOcclusion"]["groups"] for r in g["planes"]}
    def depth(id):
        r=planes[id];w,h=r["size"];alpha=depthRaw[r["offset"]:r["offset"]+w*h];assert SHA(alpha)==r["alphaSha256"];return (r["box"],w,h,alpha)
    own={}
    for s in spec:
        native=next(r["native"] for r in proof["rows"] if r["id"]==s["id"])
        file=NATIVE_SOURCE/"assets/layered/workshop-static-effects"/("body-"+s["id"]+".webp")
        raw=file.read_bytes();im=Image.open(io.BytesIO(raw)).convert("RGBA");w,h=im.size;assert [w,h]==native["canvas"]
        own[s["id"]]=(native["box"],w,h,im.getchannel("A").tobytes())
        # Prove every potentially animated source pixel's hit falls within
        # the body hit window, even when anti-alias coverage changes.
        src=s["source"];support=s["support"];upper=bytearray(own[s["id"]][3])
        for yy in range(h):
            for xx in range(w):
                sx0=src[0]+xx*src[2]/w;sy0=src[1]+yy*src[3]/h
                if s["id"]=="lab-displays":
                    # Conservative author glass quadrilateral, incl one texel edge pad.
                    xl,xr=sx0-src[2]/w,sx0+2*src[2]/w
                    yt,yb=sy0-src[3]/h,sy0+2*src[3]/h
                    valid=xr>=216 and xl<=304 and yb>=33+(xl-216)*18/88 and yt<=98+(xr-216)*19/88
                else:
                    valid=support[0]<=sx0<=support[2] and support[1]<=sy0<=support[3]
                if valid:upper[yy*w+xx]=255
        def ownHit(x,y,alpha):
            return any(alpha[yy*w+xx]>20 for yy in range(max(0,y-3),min(h,y+4)) for xx in range(max(0,x-3),min(w,x+4)))
        extra=sum(ownHit(x,y,upper)!=ownHit(x,y,own[s["id"]][3]) for x in range(-1,w+1) for y in range(-1,h+1))
        # Restrict to provably stable body hits; no false positive can be added
        # by an arbitrary phase, and current actual trusted center validates.
        row=next(r for r in proof["rows"] if r["id"]==s["id"]);row["bodyAlphaSHA256"]=SHA(raw);row["unstableUpperHitCells"]=extra
    def hit(row,x,y):
        (l,t,w,h),cw,ch,A=row
        if not l<=x<=l+w or not t<=y<=t+h:return False
        ix=math.floor((x-l)*cw/w);iy=math.floor((y-t)*ch/h)
        return any(A[yy*cw+xx]>20 for yy in range(max(0,iy-3),min(ch,iy+4)) for xx in range(max(0,ix-3),min(cw,ix+4)))
    blockers={"lab-tools":depth("lab-tools"),"lab-bench":depth("lab-bench"),"lab-core":depth("lab-core")}
    for s in spec:
        box,w,h,A=own[s["id"]];x0,y0=math.floor(box[0]),math.floor(box[1]);width=math.ceil(box[0]+box[2])-x0+1;height=math.ceil(box[1]+box[3])-y0+1
        other={**blockers}
        if s["id"]=="lab-displays":other["lab-scope"]=own["lab-scope"]
        rows=[]
        # Native hit radius 3, supplied integer world-cell representative;
        # preserve later source precedence. Native input runtime first routes moving puppy/printer.
        for yy in range(height):
            for xx in range(width):
                x,y=x0+xx,y0+yy
                # Require all interior positions of each quantized cell to own the target.
                pts=[(x+dx,y+dy) for dx in (.02,.5,.98) for dy in (.02,.5,.98)]
                rows.append(int(all(hit(own[s["id"]],px,py) and not any(hit(r,px,py) for r in other.values()) for px,py in pts)))
        raw=bytes(rows);assert len(raw)==width*height and sum(raw)>0
        dest=out/(s["id"]+"-hit.bin");dest.write_bytes(raw);print("ASSET",dest.name,SHA(raw),base64.b64encode(raw).decode(),flush=True)
        row=next(r for r in proof["rows"] if r["id"]==s["id"]);row["hit"]={"origin":[x0,y0],"size":[width,height],"allowed":sum(raw),"sha256":SHA(raw),"bytes":len(raw)}
    outside=ImageChops.invert(allMask.crop((ox,oy,ex,ey)));assert masked_peak(baked,modified,outside)==0
    # Native source trusted-click receipt at both authored centers, no artificial click event.
    p.evaluate("window.stopFrames=false")
    p.reload(wait_until="domcontentloaded");p.wait_for_function(READY,timeout=120000)
    p.wait_for_timeout(1000)
    clicks=[]
    for s in spec:
        px,py=28+s["box"][0]+s["box"][2]*.45,53+s["box"][1]+s["box"][3]*.46
        p.mouse.click(px,py)
        p.wait_for_function("id=>document.querySelector('#layered-stage').staticAtlasLastInteraction?.id===id",arg=s["id"],timeout=12000)
        clicks.append({"id":s["id"],"point":[px-28,py-53],"receipt":p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction")})
    proof["trustedClicks"]=clicks
    f=out/"table-consolidated-2.webp";modified.save(f,format="WEBP",lossless=True,exact=True,method=2);assert peak(Image.open(f).convert("RGBA"),modified)==0
    proof.update({"candidateSHA256":SHA(f.read_bytes()),"candidateBytes":f.stat().st_size,"outsidePeak":0,"pass":True});save();print("PROOF",json.dumps(proof),flush=True)
    b.close()
server.shutdown()
