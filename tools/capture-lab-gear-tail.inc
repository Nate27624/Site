    import math,zlib
    from PIL import ImageChops,ImageDraw,ImageFilter
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    assert artifact(root)["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
    assert p.evaluate("()=>{const b=document.querySelector('#layered-stage').getBoundingClientRect();return [b.x,b.y,b.width,b.height]}")==[28,53,1344,756]
    old=json.loads((G8_ART/"frozen-c75/world.json").read_text())
    assert SHA((G8_ART/"frozen-c75/world.json").read_bytes())=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
    rackRaw=(G8_ART/"optional-server-rack/table-consolidated-2.webp").read_bytes();assert SHA(rackRaw)=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
    selectedRaw=(COMPOSED/"table-consolidated-2.webp").read_bytes();assert SHA(selectedRaw)=="ec6f9428859762dbae427d9f25b25750de8d1fdaadd802b47acb527d92116cce"
    assert SHA((COMPOSED/"world.json").read_bytes())=="6fa2cac56ecfff138d78080450cffbe350a1656b089e08f49d810cf72edb766e"
    current=[q for q in data["captureMembers"] if q["capture"] in {"table-"+str(i) for i in range(6)} and q["id"]!="layered-lab-puppy"]
    targetRows=[q for q in old["captureMembers"] if q["capture"] in {"table-"+str(i) for i in range(6)} and q["id"]!="layered-lab-puppy"]
    assert current==targetRows
    assert [q for q in targetRows if q["id"]=="layered-lab-gear"]==[{"id":"layered-lab-gear","z":1050,"order":158,"originalBand":"table","capture":"table-4"}]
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
    def emit(name,raw):
        (out/name).write_bytes(raw)
        b64=base64.b64encode(raw).decode();print("ASSET",name,SHA(raw),len(raw),flush=True)
        for i in range(0,len(b64),10000):print("CHUNK",name,i//10000,b64[i:i+10000],flush=True)
    def png(name,img):
        buf=io.BytesIO();img.save(buf,format="PNG");emit(name,buf.getvalue())
    proof={"pass":False,"scope":"pinned original lab-gear clean plate, actual foreground, original affine cels and exact hit alpha","rows":[]}
    def save():(out/"capture-proof.json").write_text(json.dumps(proof,indent=2)+"\n")
    save()
    native=p.evaluate("""()=>{const stage=document.querySelector('#layered-stage'),c=document.getElementById('layered-lab-gear'),r=stage.getBoundingClientRect(),b=c.getBoundingClientRect(),cs=getComputedStyle(c);return {tag:c.tagName,order:[...stage.children].indexOf(c),z:+cs.zIndex,box:[b.x-r.x,b.y-r.y,b.width,b.height],canvas:[c.width,c.height],opacity:cs.opacity,transform:cs.transform,raw:c.toDataURL().split(',')[1],split:c.workshopEffectController?.isActive()===true}}""")
    source=Image.open(io.BytesIO(base64.b64decode(native.pop("raw")))).convert("RGBA")
    assert native["tag"]=="CANVAS" and native["order"]==158 and native["z"]==1050 and native["split"] and native["canvas"]==[67,91],native
    assert native["opacity"]=="1" and native["transform"] in ("none","matrix(1, 0, 0, 1, 0, 0)")
    box=native["box"];x,y,w,h=box;ox,oy,ex,ey=159,219,1952,1176
    assert tuple(next(q[1:] for q in old["layers"] if q[0]=="table-consolidated-2"))==(ox,oy,ex,ey)
    q=(math.floor((28+x-2)*1.5)-1,math.floor((53+y-2)*1.5)-1,math.ceil((28+x+w+2)*1.5)+1,math.ceil((53+y+h+2)*1.5)+1)
    roi=tuple(v-(ox if i%2==0 else oy) for i,v in enumerate(q))
    rack=Image.open(io.BytesIO(rackRaw)).convert("RGBA");selected=Image.open(io.BytesIO(selectedRaw)).convert("RGBA");assert rack.size==selected.size==(1793,957)
    assert peak(rack.crop(roi),selected.crop(roi))==0,"prior composed scope intersects gear ROI"
    allOrders=[r["order"] for r in targetRows]
    pre=shot([r["order"] for r in targetRows if (r["z"],r["order"])<(1050,158)])
    post=shot([r["order"] for r in targetRows if (r["z"],r["order"])>(1050,158)])
    on=shot(allOrders);off=shot([i for i in allOrders if i!=158]);actor=shot([158]);recreated=pre.copy();recreated.alpha_composite(actor);recreated.alpha_composite(post)
    # Remove exact observed contribution only, not rectangular unrelated frozen ivy/art.
    mask=Image.new("L",on.size);a=on.tobytes();b0=off.tobytes();support=bytearray(on.width*on.height)
    for i in range(0,len(a),4):support[i//4]=255 if a[i:i+4]!=b0[i:i+4] else 0
    mask=Image.frombytes("L",on.size,bytes(support));bounds=mask.getbbox()
    assert bounds and q[0]<=bounds[0] and q[1]<=bounds[1] and q[2]>=bounds[2] and q[3]>=bounds[3],(q,bounds)
    cropMask=mask.crop(q);base=selected.crop(roi);clean=base.copy();clean.paste(off.crop(q),(0,0),cropMask)
    E,P0,O,N=map(lambda i:i.crop(q),(actor,post,off,on))
    errs=[];rest=[];postCorrected=[]
    for e,pc,o,n,bc,cl in zip(E.getdata(),P0.getdata(),O.getdata(),N.getdata(),base.getdata(),clean.getdata()):
        ea=e[3]/255;pa=pc[3]/255;oa=o[3]/255;na=n[3]/255;ca=cl[3]/255;ba=bc[3]/255
        pm=[pc[k]/255*pa*ea+e[k]/255*ea*(1-pa) for k in range(3)]
        pred=[pm[k]+o[k]/255*oa*(1-ea) for k in range(3)]+[ea+oa*(1-ea)]
        restPred=[pm[k]+cl[k]/255*ca*(1-ea) for k in range(3)]+[ea+ca*(1-ea)]
        expected=[n[k]/255*na for k in range(3)]+[na]
        expBase=[bc[k]/255*ba for k in range(3)]+[ba]
        errs.extend(abs(a-b)*255 for a,b in zip(pred,expected));rest.extend(abs(a-b)*255 for a,b in zip(restPred,expBase))
        postCorrected.append(tuple(round(v/ea*255) if ea else 0 for v in pm)+(e[3],))
    delta=ImageChops.difference(base,clean);outside=ImageChops.invert(cropMask)
    outsidePeak=max(v for b in delta.split() for v in ImageChops.multiply(b,outside).getextrema())
    actualChanged=sum(a!=b for a,b in zip(base.getdata(),clean.getdata()))
    recreatedPremul=[]
    for a0,b0 in zip(on.crop(q).getdata(),recreated.crop(q).getdata()):
        recreatedPremul.extend(abs(a0[k]*a0[3]/255-b0[k]*b0[3]/255) for k in range(3));recreatedPremul.append(abs(a0[3]-b0[3]))
    row={"actualRecreatedPremulMax":max(recreatedPremul),"native":native,"sourceRect":[484,23,98,119],"anchor":[534,82],"returnSeconds":2.25,"sourceCommit":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","deviceSupport":q,"plateROI":roi,"actualRemovalBounds":bounds,"deviceSupportWorldBox":[q[0]/1.5-28,q[1]/1.5-53,(q[2]-q[0])/1.5,(q[3]-q[1])/1.5],"actualChanged":actualChanged,"predecessorOverlap":0,"outsidePeak":outsidePeak,"actualRecreatedPeak":peak(on.crop(q),recreated.crop(q)),"nativeCorrectionMean":sum(errs)/len(errs),"nativeCorrectionP95":sorted(errs)[int(.95*(len(errs)-1))],"nativeCorrectionMax":max(errs),"selectedRestMean":sum(rest)/len(rest),"selectedRestP95":sorted(rest)[int(.95*(len(rest)-1))],"selectedRestMax":max(rest),"postAlpha":P0.getchannel("A").getextrema()}
    proof["rows"].append(row);save();print("ROW",json.dumps(row),flush=True)
    assert actualChanged>0 and outsidePeak==0 and row["actualRecreatedPremulMax"]<=2.5 and row["nativeCorrectionMax"]<=2.5 and row["nativeCorrectionP95"]<=1.5,row
    # The frozen source may differ in unrelated ivy pose. Preserve its pixels
    # and only accept correct restored rest in premultiplied comparison.
    row["restGate"]=row["selectedRestMean"]<=0.5 and row["selectedRestP95"]<=1.5 and row["selectedRestMax"]<=4.0
    png("gear-clean.png",clean);png("gear-post.png",P0);png("gear-rest-actor.png",E);png("gear-rest-on.png",N);png("gear-frozen-rest.png",base);png("gear-removal-mask.png",cropMask);png("gear-original-effect.png",source)
    # Original trusted click precedes independent cels. Native pointer route only.
    p.reload(wait_until="domcontentloaded");p.wait_for_function(READY,timeout=120000);p.wait_for_timeout(600)
    px,py=28+x+w*.55,53+y+h*.46
    p.mouse.click(px,py);p.wait_for_function("()=>document.querySelector('#layered-stage').staticAtlasLastInteraction?.id==='lab-gear'",timeout=12000)
    first=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction")
    p.mouse.click(px,py);rapid=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction");assert rapid==first
    # Wait for an actual source rest frame; never skip the guard by injecting click state.
    restUrl="data:image/png;base64,"+base64.b64encode((out/"gear-original-effect.png").read_bytes()).decode()
    p.wait_for_timeout(1000)
    # Native source returns after its authored visible clock, not arbitrary wall time.
    originalRaw=source.tobytes()
    settled=False
    for _ in range(40):
        raw=p.evaluate("document.querySelector('#layered-lab-gear').toDataURL().split(',')[1]")
        if Image.open(io.BytesIO(base64.b64decode(raw))).convert("RGBA").tobytes()==originalRaw:
            settled=True;break
        p.wait_for_timeout(250)
    assert settled,"native wheel never returned"
    p.mouse.click(px,py);p.wait_for_function("t=>document.querySelector('#layered-stage').staticAtlasLastInteraction?.id==='lab-gear'&&document.querySelector('#layered-stage').staticAtlasLastInteraction.time>t",arg=first["time"],timeout=12000)
    proof["trustedClicks"]={"point":[px-28,py-53],"first":first,"rapidUnchanged":True,"returned":True,"retrigger":p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction")};save()
    p.emulate_media(reduced_motion="reduce");p.reload(wait_until="domcontentloaded");p.wait_for_function("()=>document.querySelector(\'#layered-stage\')?.dataset.scenePainted===\'true\'",timeout=120000);p.wait_for_timeout(400);p.mouse.click(px,py);p.wait_for_timeout(200)
    assert p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction?.id??null")!="lab-gear","reduced original accepted animation"
    proof["trustedClicks"]["reducedNoActivation"]=True
    # Separate instrumented proof build: only an original paint age test
    # argument and a narrow source-owner readout, no replacement painter.
    probeServer=server_for(PROBE)
    p2=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
    p2.goto(f"http://127.0.0.1:{probeServer.server_port}/?{QUERY}")
    p2.wait_for_function(READY,timeout=120000);p2.wait_for_function("()=>typeof document.querySelector('#layered-lab-gear')?.__gearProbe==='function'",timeout=120000)
    rows=p2.evaluate("""async()=>{const gear=document.querySelector('#layered-lab-gear');const body=new Image();body.src='assets/layered/workshop-static-effects/body-lab-gear.webp';await body.decode();return gear.__gearProbe(body)}""")
    actual=Image.open(io.BytesIO(base64.b64decode(rows["actualEffect"]))).convert("RGBA")
    rawPart=Image.open(io.BytesIO(base64.b64decode(rows["part"]))).convert("RGBA");assert rawPart.size==(98,119)
    assert actual.tobytes()==source.tobytes(),"instrumented original rest differs"
    png("gear-part.png",rawPart)
    front=Image.open(io.BytesIO(base64.b64decode(rows["front"]))).convert("RGBA");assert front.size==(67,91)
    png("gear-front.png",front);proof["localFrontAlpha"]=front.getchannel("A").getextrema()
    assert len(rows["cels"])==136
    atlas=Image.new("RGBA",(12*69,12*93))
    hitPacked=bytearray();hitCounts=[];activeCount=0;frameHashes=[]
    actualHit=base64.b64decode(rows["actualHit"])
    for i,cel in enumerate(rows["cels"]):
        im=Image.open(io.BytesIO(base64.b64decode(cel["effect"]))).convert("RGBA");assert im.size==(67,91)
        alpha=base64.b64decode(cel["hit"]);assert len(alpha)==67*91
        if i==135:assert im.tobytes()==actual.tobytes() and alpha==actualHit,("exact original full-turn rest",i,peak(im,actual))
        if i==0:proof["firstFrameRawRestPeak"]=peak(im,actual);proof["firstFrameHitAlphaDiff"]=sum(a!=b for a,b in zip(alpha,actualHit))
        elif im.tobytes()!=actual.tobytes():activeCount+=1
        frameHashes.append(SHA(im.tobytes()))
        l=(i%12)*69+1;t=(i//12)*93+1
        atlas.paste(im,(l,t))
        atlas.paste(im.crop((0,0,1,91)),(l-1,t));atlas.paste(im.crop((66,0,67,91)),(l+67,t))
        atlas.paste(im.crop((0,0,67,1)),(l,t-1));atlas.paste(im.crop((0,90,67,91)),(l,t+91))
        for dx,dy,ix,iy in [(-1,-1,0,0),(67,-1,66,0),(-1,91,0,90),(67,91,66,90)]:atlas.putpixel((l+dx,t+dy),im.getpixel((ix,iy)))
        A=Image.frombytes("L",(67,91),alpha).point(lambda x:255 if x>20 else 0)
        padded=Image.new("L",(68,92));padded.paste(A,(0,0));hits=padded.filter(ImageFilter.MaxFilter(7)).tobytes()
        # Exact clipped alpha radius-three, including floor(u*w)==w.
        bits=bytearray((68*92+7)//8)
        for k,v in enumerate(hits):
            if v:bits[k//8]|=1<<(k%8)
        hitCounts.append(sum(bool(v) for v in hits));hitPacked.extend(bits)
    assert activeCount>=120 and len(set(hitCounts))>1
    buf=io.BytesIO();atlas.save(buf,format="WEBP",lossless=True,exact=True,method=2);rawAtlas=buf.getvalue();assert peak(Image.open(io.BytesIO(rawAtlas)).convert("RGBA"),atlas)==0
    emit("gear-cels.webp",rawAtlas);emit("gear-hit.zlib",zlib.compress(bytes(hitPacked),9))
    # All actual later source candidates overlapping the gear box, from
    # original hit surfaces even when static atlas owns their visible pixels.
    blockers=rows["blockers"];proof["blockers"]=[]
    for r in blockers:
        raw=base64.b64decode(r.pop("alpha"));assert len(raw)==r["size"][0]*r["size"][1]
        emit(r["id"]+"-alpha.bin",raw);r["sha256"]=SHA(raw);r["bytes"]=len(raw);proof["blockers"].append(r)
    proof["cels"]={"count":136,"activeCount":activeCount,"atlasSize":atlas.size,"atlasSHA256":SHA(rawAtlas),"atlasBytes":len(rawAtlas),"frameSize":[67,91],"stride":[69,93],"columns":12,"hitGrid":[68,92],"hitFrameBytes":(68*92+7)//8,"hitRawSHA256":SHA(bytes(hitPacked)),"hitRawBytes":len(hitPacked),"hitCounts":hitCounts,"frameHashes":frameHashes}
    proof["pass"]=bool(row["restGate"]);save();print("PROOF",json.dumps(proof),flush=True);assert proof["pass"],"Frozen contextual rest fidelity not qualified"
    p2.close();probeServer.shutdown();b.close()
server.shutdown()
