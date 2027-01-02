    import math
    from PIL import ImageChops,ImageDraw
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    assert artifact(root)["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
    assert p.evaluate("()=>{const b=document.querySelector('#layered-stage').getBoundingClientRect();return [b.x,b.y,b.width,b.height]}")==[28,53,1344,756]
    canonical=G8_ART/"frozen-c75"; old=json.loads((canonical/"world.json").read_text());assert SHA((canonical/"world.json").read_bytes())=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
    raw=(canonical/"base-consolidated-0.webp").read_bytes();assert SHA(raw)=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
    baked=Image.open(io.BytesIO(raw)).convert("RGBA");ox,oy,ex,ey=next(q[1:] for q in old["layers"] if q[0]=="base-consolidated-0");assert baked.size==(ex-ox,ey-oy)
    meta=p.evaluate("""()=>{const k=document.querySelector('#arched-kitchen'),s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect();return {stage:[r.x,r.y,r.width,r.height],filter:getComputedStyle(k).filter,parent:k.parentNode.id,composite:k.bistroCompositeStats?.(),rows:[...k.querySelectorAll('[data-kitchen-part]')].map(c=>({id:c.dataset.kitchenPart,box:c.atlasBox,size:[c.width,c.height],vis:getComputedStyle(c).visibility,opacity:getComputedStyle(c).opacity,transform:getComputedStyle(c).transform,rotate:getComputedStyle(c).rotate,origin:getComputedStyle(c).transformOrigin,rect:(()=>{const b=c.getBoundingClientRect();return [b.x-r.x,b.y-r.y,b.width,b.height]})()}))}}""")
    print("META",json.dumps(meta),flush=True)
    assert meta["filter"]==old["kitchenActors"]["filter"] and meta["parent"]=="kitchen-sprites",meta
    by={r["id"]:r for r in meta["rows"]};pot=by["stew-pot"];sim=by["simmer"];assert pot["box"]==[379,313,51,35] and sim["box"]==[365,256,77,99]
    assert pot["vis"]=="visible" and sim["vis"]=="visible"
    proof={"pass":False,"meta":meta,"scope":"original DOM capture, no implementation changes"}
    def save():(out/"capture-proof.json").write_text(json.dumps(proof,indent=2)+"\n")
    def emit(name,im):
        dest=out/(name+".png");im.save(dest);print("ASSET",dest.name,SHA(dest.read_bytes()),base64.b64encode(dest.read_bytes()).decode(),flush=True)
    def peak(a,b):return max(v for _,v in ImageChops.difference(a,b).getextrema())
    def masked_peak(a,b,m):return max(v for band in ImageChops.difference(a,b).split() for v in ImageChops.multiply(band,m).getextrema())
    # Replicate original frozen base capture membership and live exclusions.
    p.evaluate("""()=>{document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0';document.querySelectorAll('[data-kitchen-part^=cherry-stool-],[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0')}""")
    current=[r for r in data["captureMembers"] if r["capture"] in {"base-1","base-2","base-3"} and r["order"] not in (17,54)]
    prior=[r for r in old["captureMembers"] if r["capture"] in {"base-1","base-2","base-3"} and r["order"] not in (17,54)]
    assert current==prior
    orders=[r["order"] for r in prior]
    selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
    baseCSS="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}"
    def shot(css=""):
        style=p.add_style_tag(content=baseCSS+css)
        try:
            p.wait_for_timeout(120); im=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA");assert im.size==(2100,1293);return im
        finally:style.evaluate("e=>e.remove()")
    l,t,w,h=old["kitchenActors"]["projection"]
    def project(x,y):return (28+l+(x-42)*w/488,53+t+(y-118)*h/388)
    x0,y0=project(363,254);x1,y1=project(444,357)
    q=(math.floor(x0*1.5)-2,math.floor(y0*1.5)-2,math.ceil(x1*1.5)+2,math.ceil(y1*1.5)+2);guard=(q[0]-3,q[1]-3,q[2]+3,q[3]+3);roi=(q[0]-ox,q[1]-oy,q[2]-ox,q[3]-oy)
    target='[data-kitchen-part=stew-pot],[data-kitchen-part=simmer]'
    # Historical frozen art captured one authored lantern CSS twinkle phase.
    # Match the source's actual opacity to the historic ring before cutting
    # out pot and simmer; no changed seam tolerance or art reconstruction.
    historic=Image.new("RGBA",(2100,1293));historic.paste(baked,(ox,oy))
    ring=Image.new("L",historic.size);ImageDraw.Draw(ring).rectangle((guard[0],guard[1],guard[2]-1,guard[3]-1),fill=255);inner=Image.new("L",historic.size);ImageDraw.Draw(inner).rectangle((q[0],q[1],q[2]-1,q[3]-1),fill=255);ring=ImageChops.subtract(ring,inner)
    baseOp=float(by["lantern-spill"]["opacity"]);attempts=[]
    def score(op):
        css="[data-kitchen-part=lantern-spill]{animation:none!important;opacity:"+str(op)+"!important}"
        im=shot(css);pmax=masked_peak(im,historic,ring)
        a=im.crop(guard);b=historic.crop(guard);m=ring.crop(guard)
        distance=sum(sum(ImageChops.multiply(d,m).getdata()) for d in ImageChops.difference(a,b).split())
        attempts.append({"opacity":op,"peak":pmax,"distance":distance});return pmax,distance,im,css
    candidates=[baseOp,.9,.92,.94,.96,.98,1.0]
    best=None
    for op in candidates:
        result=score(op)
        if best is None or result[:2]<best[:2]:best=result
        if result[0]<=1:break
    if best[0]>1:
        center=min(attempts,key=lambda r:(r["peak"],r["distance"]))["opacity"]
        for offset in (-.012,-.008,-.004,.004,.008,.012):
            op=max(0,min(1,center+offset));result=score(op)
            if result[:2]<best[:2]:best=result
            if best[0]<=1:break
    # CSS-only fit cannot restore the independent lantern source paint phase.
    # Exact original dim=false authored law; source replay only, not mutation
    # of the released artwork or a changed comparison threshold.
    if best[0]>1:
        selected=min(attempts,key=lambda r:(r["peak"],r["distance"]))["opacity"]
        phases=[]
        def lamp_phase(t):
            p.evaluate("""t=>{const c=document.querySelector('[data-kitchen-part=lantern-spill]'),g=c.getContext('2d');g.save();g.setTransform(1,0,0,1,-42,-144);g.clearRect(42,144,486,332);for(const [x,y] of [[88,342],[366,220],[467,259]]){for(const [r,tint,a]of [[63,'#ffad4f',.18+.016*Math.sin(t*1.6+x)+.007*Math.cos(3*t+y)],[23,'#fff3a2',.21]]){const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,tint);f.addColorStop(1,tint+'00');g.save();g.globalAlpha=a;g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);g.restore()}}g.restore()}""",t)
        for phase in [i*.20 for i in range(21)]:
            lamp_phase(phase);result=score(selected);phases.append({"time":phase,**attempts[-1]})
            if result[:2]<best[:2]:best=result;bestTime=phase
            if result[0]<=1:break
        if best[0]>1:
            center=min(phases,key=lambda r:(r["peak"],r["distance"]))["time"]
            for dt in (-.10,-.05,0,.05,.10):
                phase=max(0,center+dt);lamp_phase(phase)
                for op in [selected-.012,selected,selected+.012]:
                    result=score(max(0,min(1,op)));phases.append({"time":phase,**attempts[-1]})
                    if result[:2]<best[:2]:best=result;bestTime=phase
                    if best[0]<=1:break
                if best[0]<=1:break
        print("LANTERN_AUTHORED_PHASE",json.dumps(phases),flush=True)
        assert "bestTime" in locals(),"No authored lamp source phase improved the frozen seam"
        lamp_phase(bestTime)
        proof["lanternAuthoredPhaseFit"]={"attempts":phases,"selectedTime":bestTime,"peak":best[0]}
    print("LANTERN_CSS_PHASE",json.dumps(attempts),flush=True)
    proof["lanternPhaseFit"]={"attempts":attempts,"selectedCSS":best[3],"peak":best[0]}
    on=best[2];off=shot(best[3]+target+"{opacity:0!important}")
    # Exact later source stack, including original lantern and any higher original source.
    postOrders=[r["order"] for r in prior if (r["z"],r["order"])>(120,7)]+[7]
    p.evaluate("""()=>{const k=document.querySelector('#arched-kitchen'),s=k.parentNode,i=[...s.children].indexOf(k),z=Number(getComputedStyle(k).zIndex)||0;[...s.children].forEach((e,j)=>{const ez=Number(getComputedStyle(e).zIndex)||0;e.dataset.stewPost=String(e===k||ez>z||ez===z&&j>i)});let after=false;for(const c of k.children){c.dataset.stewPost=String(after);if(c.dataset.kitchenPart==='simmer')after=true;}}""")
    def singletonShot(css,orders):
        selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
        a=p.add_style_tag(content="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}"+css)
        try:p.wait_for_timeout(120);return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
        finally:a.evaluate("e=>e.remove()")
    actor=singletonShot("#kitchen-sprites>:not(#arched-kitchen){opacity:0!important}#arched-kitchen>:not("+target+"){opacity:0!important}",[7])
    post=singletonShot(best[3]+"#kitchen-sprites>:not([data-stew-post=true]),#arched-kitchen>:not([data-stew-post=true]){opacity:0!important}",postOrders)
    potOnly=singletonShot("#kitchen-sprites>:not(#arched-kitchen){opacity:0!important}#arched-kitchen>:not([data-kitchen-part=stew-pot]){opacity:0!important}",[7])
    sceneOnly=singletonShot("#kitchen-sprites>:not(#arched-kitchen){opacity:0!important}#arched-kitchen>:not([data-kitchen-part=simmer]){opacity:0!important}",[7])
    E,P,O,N=map(lambda im:im.crop(q),(actor,post,off,on));err=[];overlay=[];byteErr=[];worst=[]
    for idx,(e,pix,o,n) in enumerate(zip(E.getdata(),P.getdata(),O.getdata(),N.getdata())):
        ea=e[3]/255;pa=pix[3]/255;oa=o[3]/255;na=n[3]/255
        rgb=[pix[k]/255*pa*ea+e[k]/255*ea*(1-pa) for k in range(3)]
        candidate=[rgb[k]+o[k]/255*oa*(1-ea) for k in range(3)]+[ea+oa*(1-ea)]
        expected=[n[k]/255*na for k in range(3)]+[na]
        err.extend(abs(a-b)*255 for a,b in zip(candidate,expected));rawE=[round(e[k]*ea) for k in range(3)];rawP=[round(pix[k]*pa) for k in range(3)];rawO=[round(o[k]*oa) for k in range(3)];rawN=[round(n[k]*na) for k in range(3)];pred=[round(rawP[k]*ea+rawE[k]*(1-pa))+round(rawO[k]*(1-ea)) for k in range(3)]+[round((ea+oa*(1-ea))*255)];errors=[abs(a-b) for a,b in zip(pred,rawN+[n[3]])];byteErr.extend(errors);worst.append((max(errors),idx,pred,rawN+[n[3]]));overlay.append(tuple(round(v/ea*255) if ea else 0 for v in rgb)+(e[3],))
    proof["postCorrection"]={"peak":max(err),"p95":sorted(err)[int(.95*(len(err)-1))],"postNonzeroAlpha":sum(v>0 for v in P.getchannel("A").getdata()),"bytePeak":max(byteErr),"byteP95":sorted(byteErr)[int(.95*(len(byteErr)-1))],"byteWorst":sorted(worst,reverse=True)[:5]}
    emit("actor",E);emit("post",P);corrected=Image.new("RGBA",E.size);corrected.putdata(overlay);emit("corrected",corrected)
    print("POST_CORRECTION",json.dumps(proof["postCorrection"]),flush=True)
    # Keep original continuous and byte gates reported separately; only raw byte
    # witness may establish a GPU source path. Capture remaining artifacts even on red.
    postPass=proof["postCorrection"]["peak"]<=2.5 and proof["postCorrection"]["p95"]<=1.5
    save()

    mask=Image.new("L",on.size);ImageDraw.Draw(mask).rectangle((q[0],q[1],q[2]-1,q[3]-1),fill=255)
    ring=Image.new("L",on.size);ImageDraw.Draw(ring).rectangle((guard[0],guard[1],guard[2]-1,guard[3]-1),fill=255);ring=ImageChops.subtract(ring,mask)
    # Historic already initialized at exact source capture dimensions.
    src=p.evaluate("""()=>{const k=document.querySelector('#arched-kitchen');return Object.fromEntries(['stew-pot','simmer'].map(id=>{const c=k.querySelector('[data-kitchen-part='+id+']');return [id,c.toDataURL().split(',')[1]]}))}""")
    for id,data64 in src.items():
        im=Image.open(io.BytesIO(base64.b64decode(data64))).convert("RGBA");assert im.getbbox();emit(id+"-raw",im)
    for name,im in [("on",on),("clean",off),("pot-only-context",potOnly),("simmer-only-context",sceneOnly),("frozen",historic)]:emit(name,im.crop(q))
    proof.update({"deviceROI":q,"plateROI":roi,"guard":guard,"worldBox":[q[0]/1.5-28,q[1]/1.5-53,(q[2]-q[0])/1.5,(q[3]-q[1])/1.5],"sourceOnOffPeak":masked_peak(on,off,mask),"outsideSourcePeak":masked_peak(on,off,ImageChops.invert(mask)),"perimeterFrozenPeak":masked_peak(on,historic,ring)})
    modified=baked.copy();modified.paste(off.crop(q),roi[:2]);localMask=mask.crop((ox,oy,ex,ey));proof["outsideReplacementPeak"]=masked_peak(baked,modified,ImageChops.invert(localMask))
    f=out/"base-consolidated-0.webp";modified.save(f,format="WEBP",lossless=True,exact=True,method=2);assert peak(Image.open(f).convert("RGBA"),modified)==0
    proof["candidateSHA256"]=SHA(f.read_bytes());print("PROOF",json.dumps(proof),flush=True);save()
    assert proof["sourceOnOffPeak"]>0 and proof["outsideSourcePeak"]==0 and proof["outsideReplacementPeak"]==0
    # Never silently accept a frozen perimeter mismatch.
    assert proof["perimeterFrozenPeak"]<=1,proof["perimeterFrozenPeak"]
    # Genuine original trusted normal/reduced click evidence.
    p.evaluate("window.stopFrames=false");p.reload(wait_until="domcontentloaded");p.wait_for_function(READY,timeout=120000)
    point=project(403,327);p.mouse.click(*point)
    p.wait_for_function("""()=>Math.abs(Number.parseFloat(getComputedStyle(document.querySelector('[data-kitchen-part=stew-pot]')).rotate))>.1""",timeout=12000)
    proof["nativeNormalClick"]={"point":point,"rotate":p.evaluate("getComputedStyle(document.querySelector('[data-kitchen-part=stew-pot]')).rotate")}
    p.emulate_media(reduced_motion="reduce");p.reload(wait_until="domcontentloaded");p.wait_for_function(READY,timeout=120000);p.wait_for_timeout(600)
    def rawSimmer():return p.evaluate("document.querySelector('[data-kitchen-part=simmer]').toDataURL()")
    still=rawSimmer();p.mouse.click(*point);p.wait_for_function("s=>document.querySelector('[data-kitchen-part=simmer]').toDataURL()!==s",arg=still,timeout=12000);active=rawSimmer()
    assert p.evaluate("getComputedStyle(document.querySelector('[data-kitchen-part=stew-pot]')).rotate") in ("0deg","none")
    p.mouse.click(*point);p.wait_for_function("s=>document.querySelector('[data-kitchen-part=simmer]').toDataURL()===s",arg=still,timeout=12000)
    proof["nativeReducedClick"]={"stillSHA256":SHA(still.encode()),"pressedSHA256":SHA(active.encode()),"toggleBack":True}
    proof["pass"]=bool(postPass);save();assert postPass,proof["postCorrection"]
    b.close()
server.shutdown()
