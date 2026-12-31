    import math,zipfile
    from PIL import ImageChops,ImageDraw
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    assert artifact(root)["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
    assert SHA(FROZEN_ARTIFACT.read_bytes())=="7b0aa87147a9c9b0e091a80fbd7d3b1610c1cb7b0050e27f8262d7d218024034"
    with zipfile.ZipFile(FROZEN_ARTIFACT) as z:
        pv=json.loads(z.read("_stage/provenance.json"))
        assert pv["source"]=="c75cf3221d10c9365889d8c5d1638bd71c513ec4"
        manifest=z.read("_stage/candidate/stage.sha256")
        assert SHA(manifest)=="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
        hashes=dict((n,h)for h,n in (line.split(maxsplit=1)for line in manifest.decode().splitlines()))
        assert len(hashes)==85
        for n,h in hashes.items():assert SHA(z.read("_stage/candidate/"+n))==h,n
        old=json.loads(z.read("_stage/candidate/stage/test/world.json"))
        assert SHA(z.read("_stage/candidate/stage/test/world.json"))=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
        frozen=z.read("_stage/candidate/stage/test/table-consolidated-2.webp")
        assert SHA(frozen)=="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"
    assert p.evaluate("()=>{const b=document.querySelector('#layered-stage').getBoundingClientRect();return [b.x,b.y,b.width,b.height]}")==[28,53,1344,756]
    # c75 already moves rocket/dog. Only the exact static table membership, excluding c75's already removed dog actor,
    # is relevant. Never include dog/thruster or change their art. Require current rows to match frozen membership.
    merged={"table-"+str(i) for i in range(6)}
    assert list(next(g for g in old["staticMerge"]["groups"] if g["name"]=="table-consolidated-2")["sources"])==["table-"+str(i) for i in range(6)]
    current=[q for q in data["captureMembers"] if q["capture"] in merged and q["id"]!="layered-lab-puppy"]
    targetRows=[q for q in old["captureMembers"] if q["capture"] in merged and q["id"]!="layered-lab-puppy"]
    assert current==targetRows,(current,targetRows)
    rack=next(q for q in targetRows if q["id"]=="layered-server-rack")
    assert rack=={"id":"layered-server-rack","z":930,"order":146,"originalBand":"table","capture":"table-3"}
    native=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=s.children[146],base=document.querySelector('#offline-workshop-static-base'),r=s.getBoundingClientRect(),b=c.getBoundingClientRect(),cs=getComputedStyle(c);
      if(c.id!=='layered-server-rack'||c.tagName!=='CANVAS'||c.hidden||cs.visibility!=='visible'||cs.zIndex!=='930'||!base||base.hidden)throw Error('Wrong rack ownership');
      return {box:[b.x-r.x,b.y-r.y,b.width,b.height],canvas:[c.width,c.height],opacity:cs.opacity,transform:cs.transform,baseOrder:[...s.children].indexOf(base),baseZ:getComputedStyle(base).zIndex};
    }""")
    proof={"pass":False,"native":native,"source":pv["source"],"manifest":SHA(manifest),"members":targetRows,"frozenAssetSHA":SHA(frozen)}
    def save():(out/"capture-proof.json").write_text(json.dumps(proof,indent=2)+"\n")
    save()
    assert max(abs(a-b) for a,b in zip(native["box"],[715,541,98,126]))<=1/64 and native["canvas"]==[98,126] and native["baseOrder"]==143 and native["baseZ"]=="910",native
    assert native["opacity"]=="1" and native["transform"] in ("none","matrix(1, 0, 0, 1, 0, 0)"),native
    def shot(orders):
        if not orders:return Image.new("RGBA",(2100,1293))
        selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
        css="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}"
        style=p.add_style_tag(content=css)
        try:
            p.wait_for_timeout(120)
            im=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
            assert im.size==(2100,1293);return im
        finally:style.evaluate("e=>e.remove()")
    def peak(a,b):return max(v for _,v in ImageChops.difference(a,b).getextrema())
    try:
        # Support is defined by source rectangle, original 1x raster, and source-to-screenshot bilinear pad.
        # Inner native support is padded 2 source pixels. Project to screen, then pad one screenshot pixel.
        windows=[];guards=[]
        for i in range(12):
            x=67+(i%3)*5 if i%2 else 110+(i%3)*6
            y=(99 if i%2 else 70)+(i//2)*13-(x-(64 if i%2 else 106))*.36
            l=math.floor((x-3.2-19)*98/124-2);t=math.floor((y-3.2-29)*126/168-2)
            r=math.ceil((x+3.2-19)*98/124+2);b=math.ceil((y+3.2-29)*126/168+2)
            nx,ny,nw,nh=native["box"]
            q=(math.floor((28+nx+l*nw/98)*1.5)-1,math.floor((53+ny+t*nh/126)*1.5)-1,math.ceil((28+nx+r*nw/98)*1.5)+1,math.ceil((53+ny+b*nh/126)*1.5)+1)
            windows.append(q);guards.append((q[0]-3,q[1]-3,q[2]+3,q[3]+3))
        # Use one native screenshot with original DOM ordering, no PIL layer composition
        # approximation in the actual replacement pixels. Verify target-only in independent shot.
        pre=shot([q["order"] for q in targetRows if (q["z"],q["order"])<(930,146)])
        post=shot([q["order"] for q in targetRows if (q["z"],q["order"])>(930,146)])
        on=shot([q["order"] for q in targetRows]);off=shot([q["order"] for q in targetRows if q["order"]!=146])
        actor=shot([146]);body=shot([143])
        baked=Image.open(io.BytesIO(frozen)).convert("RGBA");ox,oy,ex,ey=(159,219,1952,1176)
        assert tuple(next(q[1:] for q in old["layers"] if q[0]=="table-consolidated-2"))==(ox,oy,ex,ey)
        def roi(q):return (q[0]-ox,q[1]-oy,q[2]-ox,q[3]-oy)
        # A union mask prevents false perimeter failures where nearby guards overlap another LED window.
        mask=Image.new("L",(2100,1293));draw=ImageDraw.Draw(mask)
        for q in windows:draw.rectangle((q[0],q[1],q[2]-1,q[3]-1),fill=255)
        unionGuard=Image.new("L",mask.size);d=ImageDraw.Draw(unionGuard)
        for q in guards:d.rectangle((q[0],q[1],q[2]-1,q[3]-1),fill=255)
        ring=ImageChops.subtract(unionGuard,mask)
        historic=Image.new("RGBA",mask.size);historic.paste(baked,(ox,oy))
        def masked_peak(a,b,m):
            d=ImageChops.difference(a,b);return max(v for band in d.split() for v in ImageChops.multiply(band,m).getextrema())
        recreated=off.copy();recreated.alpha_composite(actor)
        proof.update({"support":windows,"guards":guards,
          "browserSourceOverPeak":masked_peak(on,recreated,mask),
          "postAlphaMax":max(ImageChops.multiply(post.getchannel("A"),mask).getextrema()),
          "baseOpaque":all(body.crop(q).getchannel("A").getextrema()==(255,255) for q in windows),
          "preOpaque":all(pre.crop(q).getchannel("A").getextrema()==(255,255) for q in windows),
          "offVsPreSupportPeak":masked_peak(off,pre,mask),
          "frozenPerimeterPeak":masked_peak(on,historic,ring),
          "nativePerimeterTargetRemovalPeak":masked_peak(on,off,ring),
          "targetEffectVisible":masked_peak(on,off,mask)>0})
        # Raw witnesses retained even on failure. Capture entire cluster bbox to preserve exact coordinates.
        q=(min(v[0] for v in guards),min(v[1] for v in guards),max(v[2] for v in guards),max(v[3] for v in guards))
        for name,img in [("frozen",historic),("on",on),("off",off),("pre",pre),("post",post),("actor",actor),("body",body),("support",mask),("perimeter",ring)]:img.crop(q).save(out/(name+".png"))
        proof["cluster"]=q;proof["witnessSha"]={f.name:SHA(f.read_bytes()) for f in out.glob("*.png")};save()
        # No later transparency ambiguity, no neighbor phase changes, no historic phase matching needed inside
        # fully opaque rack pixels. Target native actual effect must be visible. Guard zero is strict.
        assert proof["postAlphaMax"]==0 and proof["baseOpaque"] and proof["preOpaque"],proof
        assert proof["offVsPreSupportPeak"]==0 and proof["frozenPerimeterPeak"]==0 and proof["nativePerimeterTargetRemovalPeak"]==0 and proof["targetEffectVisible"] and proof["browserSourceOverPeak"]<=1,proof
        modified=baked.copy()
        for q in windows:modified.paste(off.crop(q),roi(q)[:2])
        delta=ImageChops.difference(modified,baked);outside=ImageChops.invert(mask.crop((ox,oy,ex,ey)))
        assert max(v for band in delta.split() for v in ImageChops.multiply(band,outside).getextrema())==0
        # No release-ready implication, only immutable backing proof.
        file=out/"table-consolidated-2.webp";modified.save(file,format="WEBP",lossless=True,exact=True,method=2)
        assert peak(Image.open(file).convert("RGBA"),modified)==0
        proof.update({"outsidePeakRGBA":0,"newPlateSha256":SHA(file.read_bytes()),"pass":True});save()
    except Exception as e:
        proof["error"]=str(e);save();raise
    b.close()
server.shutdown()
