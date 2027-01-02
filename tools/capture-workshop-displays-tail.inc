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
        x,y,w,h=s["box"];sx,sy,sw,sh=s["source"];l,t,r,b=s["support"]
        # Padded complete source support, including bilinear and subpixel borders.
        q=(math.floor((28+x+(l-sx)*w/sw-2)*1.5)-1,math.floor((53+y+(t-sy)*h/sh-2)*1.5)-1,math.ceil((28+x+(r-sx)*w/sw+2)*1.5)+1,math.ceil((53+y+(b-sy)*h/sh+2)*1.5)+1)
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
