    # Continuation of the exact e236 world_bake source, inside Playwright scope.
    import math,zipfile
    from PIL import ImageChops
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    assert artifact(root)["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d","Wrong exact native main"
    assert SHA(FROZEN_ARTIFACT.read_bytes())=="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
    with zipfile.ZipFile(FROZEN_ARTIFACT)as z:
        pv=json.loads(z.read("provenance.json"));assert pv["fixedSource"]=="e236d8910f7add1a567873c7519e1761fbb806e1"
        assert pv["fixedBuild"]=="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
        manifest=z.read("fixed/stage.sha256");assert SHA(manifest)=="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
        hashes=dict((n,h)for h,n in (line.split(maxsplit=1)for line in manifest.decode().splitlines()))
        assert len(hashes)==82
        for n,h in hashes.items():assert SHA(z.read("fixed/"+n))==h,n
        old=json.loads(z.read("fixed/stage/test/world.json"))
        assert SHA(z.read("fixed/stage/test/world.json"))=="e62c3bbfdb422c10f7d05bca5714d7bf51d9c819dabae3cd873c862f3e6abca2"
        frozenPlates={name:z.read("fixed/stage/test/"+name+".webp") for name in ("house-3",)}
    assert data["captureMembers"]==old["captureMembers"],"Native DOM order/visibility/painter tags changed; do not guess"
    assert data["effectSources"]==old["effectSources"],"Native live effect registered geometry changed"
    assert p.evaluate("()=>{const b=document.querySelector('#layered-stage').getBoundingClientRect();return [b.x,b.y,b.width,b.height]}")==[28,53,1344,756],"Wrong source projection"
    # Exact original bake exclusion of live source art in static plates.
    p.evaluate("""()=>{
 document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0';
 document.querySelectorAll('[data-kitchen-part^=cherry-stool-]').forEach(c=>c.style.opacity='0');
 document.querySelectorAll('[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0');
 }""")
    def shot(name,orders):
        selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
        if not selector:return Image.new("RGBA",(2100,1293))
        css="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}"
        # CSS :not(selector1,selector2) with absolute nth-child selectors
        # matches exactly children not in source group. No DOM reorder.
        style=p.add_style_tag(content=css)
        try:
            p.wait_for_timeout(120)
            im=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
            assert im.size==(2100,1293),im.size
            return im
        finally:style.evaluate("e=>e.remove()")
    def group_image(groups,filterfn):
        result=Image.new("RGBA",(2100,1293))
        for source in groups:
            orders=[q["order"]for q in old["captureMembers"] if q["capture"]==source and filterfn(q)]
            result.alpha_composite(shot(source,orders))
        return result
    def image_max(a,b):
        assert a.size==b.size
        extrema=ImageChops.difference(a,b).getextrema()
        return extrema[1] if a.mode=="L" else max(v for _,v in extrema)
    # Canonicalize only RGB that cannot contribute under source-over. Preserve
    # exact frozen bytes for both-alpha-zero pixels; never alter alpha or any
    # RGB of a nonzero-alpha pixel. Raw and preserved comparisons stay separate.
    def preserve_hidden_rgb(frozen,observed):
        assert frozen.mode==observed.mode=="RGBA" and frozen.size==observed.size
        zero=lambda im:im.getchannel("A").point(lambda v:255 if v==0 else 0)
        mask=ImageChops.multiply(zero(frozen),zero(observed))
        result=observed.copy();result.paste(frozen,(0,0),mask)
        outside=ImageChops.invert(mask)
        assert all(v==0 for band in ImageChops.difference(result,observed).split() for v in ImageChops.multiply(band,outside).getextrema())
        assert image_max(result.getchannel("A"),observed.getchannel("A"))==0
        return result
    def write_webp(path,img):
        img.save(path,format="WEBP",lossless=True,method=2,exact=True)
        with Image.open(path)as r:assert image_max(img,r.convert("RGBA"))==0,"Lossless registration mismatch"
        return SHA(path.read_bytes())
    def capture_target(name,order,plate,expected_id,groups):
        row=next(x for x in old["captureMembers"]if x["order"]==order)
        assert row["id"]==expected_id and row["capture"]in groups
        key=(row["z"],row["order"])
        geometry=p.evaluate("""([i])=>{
 const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect(),c=s.children[i],style=getComputedStyle(c);
 const stone=document.querySelector('[data-kitchen-part="gateway-stonework"]'),motion=document.querySelector('#kitchen-sprites canvas[data-motion="portal-vortex"]'),door=motion?.previousElementSibling;
 function box(e){const b=e.getBoundingClientRect();return [b.x-r.x,b.y-r.y,b.width,b.height]}
 function desc(e){return {id:e.id,tag:e.tagName,dataset:{...e.dataset},canvas:[e.width,e.height],box:box(e),z:getComputedStyle(e).zIndex,visibility:getComputedStyle(e).visibility,hidden:e.hidden}}
 if(c.id!=='layered-portal-return'||c.tagName!=='CANVAS'||c.hidden||style.visibility!=='visible'||style.zIndex!=='420')throw Error('Unexpected original threshold registration');
 if(!stone||stone.tagName!=='CANVAS'||!stone.pin||stone.width!==628||stone.height!==433)throw Error('Original stone hit geometry missing');
 const expected={x:491.19893642663953,y:252.44818872213364,w:10.080645382404327,h:33.61344623565674};
 for(const k of Object.keys(expected))if(stone.pin[k]!==expected[k])throw Error('Native pin differs '+k);
 if(!motion||!door||motion.tagName!=='CANVAS'||motion.width!==185||motion.height!==300||getComputedStyle(door).visibility!=='visible'||door.hidden)throw Error('Original vortex/door geometry missing');
 const q=box(stone),pin=stone.pin;
 const clickBounds=[q[0]+(pin.x-pin.w)*q[2]/stone.width,q[1]+(pin.y-pin.h)*q[3]/stone.height,2*pin.w*q[2]/stone.width,2*pin.h*q[3]/stone.height];
 return {canvas:[c.width,c.height],box:box(c),z:style.zIndex,door:desc(door),opening:desc(motion),stone:desc(stone),pin:{...pin},clickBounds};
 }""",[order])
        box=geometry["box"]
        # Source-local support windows, analytically cover all pulse derivatives.
        # Upper radial halos x365..477 y157..288; floor projected contact/stoop/
        # reflection x408..549 y299..352. Original halo/contact helpers use
        # bounded fillRect; pulse changes alpha/radius only, star max3.2 stays
        # within medallion halo r9. Windows conservatively padded in source;
        # full native source alpha and sampled active pulse must stay inside.
        sourceWindows=[(0,2,116,141),(36,143,184,225)]
        x,y,w,h=box
        rs=[]
        for sx0,sy0,sx1,sy1 in sourceWindows:
            rs.append((math.floor((x+28+sx0*w/184)*1.5),math.floor((y+53+sy0*h/225)*1.5),math.ceil((x+28+sx1*w/184)*1.5),math.ceil((y+53+sy1*h/225)*1.5)))
        l,t,rr,bb=next(a[1:]for a in old["layers"]if a[0]==plate)
        assert groups==["house-3"] and plate=="house-3" and [l,t,rr,bb]==[258,205,1214,855]
        assert SHA(frozenPlates[plate])=="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"
        assert not any(g["name"]==plate or plate in g["sources"] for g in old["staticMerge"]["groups"])
        members=[q for q in old["captureMembers"]if q["capture"]==plate]
        assert [q["id"]for q in members if q["order"]>order]==["offline-library-static-base","layered-library-arch","layered-library-recess","layered-library-ivy","layered-library-vine"]
        clean=group_image(groups,lambda q:q["order"]!=order);withTarget=group_image(groups,lambda q:True)
        prior=group_image(groups,lambda q:(q["z"],q["order"])<key);front=group_image(groups,lambda q:(q["z"],q["order"])>key)
        isolated=shot(name,[order]);targetAlpha=isolated.getchannel("A");visible=targetAlpha.getbbox();assert visible
        sourceDelta=ImageChops.difference(clean,withTarget);outside=targetAlpha.copy()
        for r in rs:sourceDelta.paste((0,0,0,0),r);outside.paste(0,r)
        assert all(m==0 for _,m in sourceDelta.getextrema()) and outside.getextrema()[1]==0,"Threshold native pixels escape support union"
        baked=Image.open(io.BytesIO(frozenPlates[plate])).convert("RGBA");modified=baked.copy();proofs=[]
        errors=[];guard=6;frontLayers=[]
        # Always save raw mismatch witnesses before enforcing strict gates.
        for i,r in enumerate(rs):
            assert l<=r[0]-guard<r[2]+guard<=rr and t<=r[1]-guard<r[3]+guard<=bb
            local=(r[0]-l,r[1]-t,r[2]-l,r[3]-t);extended=(r[0]-guard,r[1]-guard,r[2]+guard,r[3]+guard)
            extLocal=(extended[0]-l,extended[1]-t,extended[2]-l,extended[3]-t)
            # Full with-target crop equality to frozen, not just perimeter.
            frozen=baked.crop(extLocal);full=withTarget.crop(extended);diff=ImageChops.difference(frozen,full)
            maxRGBA=Image.new('L',diff.size)
            for band in diff.split():maxRGBA=ImageChops.lighter(maxRGBA,band)
            rawPeak=maxRGBA.getextrema()[1];count=sum(maxRGBA.histogram()[1:]);bbox=maxRGBA.getbbox()
            preserved=preserve_hidden_rgb(frozen,full);peak=image_max(frozen,preserved)
            preserved.save(out/f"window-{i}-preserved.png")
            alphaPeak=image_max(frozen.getchannel("A"),full.getchannel("A"))
            frozen.save(out/f'window-{i}-frozen.png');full.save(out/f'window-{i}-native-with-target.png');diff.save(out/f'window-{i}-raw-diff.png');maxRGBA.save(out/f'window-{i}-diff-max.png')
            cleanCrop=clean.crop(r);frontCrop=front.crop(r);isolated.crop(r).save(out/f'window-{i}-target.png');cleanCrop.save(out/f'window-{i}-clean.png');frontCrop.save(out/f'window-{i}-later.png')
            guardPeak=0;rawGuardPeak=0
            for q in ((r[0]-guard,r[1]-guard,r[2]+guard,r[1]),(r[0]-guard,r[3],r[2]+guard,r[3]+guard),(r[0]-guard,r[1],r[0],r[3]),(r[2],r[1],r[2]+guard,r[3])):
                translated=(q[0]-l,q[1]-t,q[2]-l,q[3]-t)
                guardFrozen=baked.crop(translated);guardObserved=clean.crop(q)
                rawGuardPeak=max(rawGuardPeak,image_max(guardFrozen,guardObserved))
                guardPeak=max(guardPeak,image_max(guardFrozen,preserve_hidden_rgb(guardFrozen,guardObserved)))
            combined=prior.crop(r);combined.alpha_composite(frontCrop);cleanPeak=image_max(preserve_hidden_rgb(cleanCrop,combined),cleanCrop)
            reconstructed=prior.crop(r);reconstructed.alpha_composite(isolated.crop(r));reconstructed.alpha_composite(frontCrop);fullSplitPeak=image_max(preserve_hidden_rgb(withTarget.crop(r),reconstructed),withTarget.crop(r))
            # Member coverage of actual frozen-vs-native mismatch. Original frozen
            # plate has no member isolation, so this is attribution evidence only.
            cover={}
            for member in members:
                memberAlpha=shot(member["id"],[member["order"]]).crop(extended).getchannel('A')
                overlap=ImageChops.multiply(maxRGBA.point(lambda v:255 if v else 0),memberAlpha.point(lambda v:255 if v else 0))
                label=str(member["order"])+"-"+member["id"]
                cover[label]={"nonzero":sum(memberAlpha.histogram()[1:]),"mismatchOverlap":sum(overlap.histogram()[1:]),"mismatchBounds":overlap.getbbox()}
                memberAlpha.save(out/f'window-{i}-member-{member["order"]}-alpha.png')
            if alphaPeak or peak or guardPeak or cleanPeak>1 or fullSplitPeak>1:errors.append({"window":i,"fullEqualityPeak":peak,"guardPeak":guardPeak,"cleanSplitPeak":cleanPeak,"fullSplitPeak":fullSplitPeak})
            overlay=bool(frontCrop.getchannel('A').getbbox());replacement=prior.crop(r) if overlay else cleanCrop
            replacement=preserve_hidden_rgb(baked.crop(local),replacement)
            modified.paste(replacement,local[:2]);entry={"sourceROI":r,"extendedROI":extended,"oldVsNativeWithTargetPeak":peak,"rawOldVsNativeWithTargetPeak":rawPeak,"alphaPeak":alphaPeak,"rawGuardPeakRGBA":rawGuardPeak,"mismatchCount":count,"mismatchBBox":bbox,"guardPeakRGBA":guardPeak,"cleanSplitPeakRGBA":cleanPeak,"fullSplitPainterPeakRGBA":fullSplitPeak,"memberCoverage":cover,"laterNonzero":sum(frontCrop.getchannel('A').histogram()[1:])}
            if overlay:frontLayers.append((i,r,frontCrop,entry))
            proofs.append(entry)
        delta=ImageChops.difference(baked,modified)
        for r in rs:delta.paste((0,0,0,0),(r[0]-l,r[1]-t,r[2]-l,r[3]-t))
        assert all(m==0 for _,m in delta.getextrema()),"Replacement escapes both windows"
        # Independent fresh original native page: sample the actual threshold
        # callback through an original portal-enter event, no source edits.
        # Read only its tiny authoring canvas (not a runtime change). Analytic
        # bound above covers the exact maximum pulse, sampled actual phases
        # corroborate it; require visible pulse and return to exact resting RGBA.
        # Explicit alias prevents any source-window coordinate from shadowing browser.
        browser=b
        p2=browser.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5,reduced_motion="no-preference")
        try:
            p2.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
            p2.bring_to_front();p2.wait_for_function(READY,timeout=120000);p2.wait_for_timeout(1500)
            assert not p2.evaluate("document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches")
            pulse=p2.evaluate("""async(windows)=>{
 const c=document.querySelector('#layered-portal-return'),s=document.querySelector('#layered-stage');
 if(!c||c.hidden||!c.getContext('2d'))throw Error('Original threshold callback unavailable');
 const g=c.getContext('2d'),W=c.width,H=c.height,rest=g.getImageData(0,0,W,H).data;
 const inside=(x,y)=>windows.some(([a,b,d,e])=>x>=Math.floor(a*W/184)&&x<Math.ceil(d*W/184)&&y>=Math.floor(b*H/225)&&y<Math.ceil(e*H/225));
 const support=new Uint8Array(W*H);let frames=0,changed=0,maxDelta=0,escaped=0,returnFrames=0,peakSum=0,firstChange=null,lastChange=null,nearPeak=0,nearPeakMaxDelta=0;
 const began=performance.now();s.dispatchEvent(new Event('portal-enter'));
 while(performance.now()-began<5500){
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const a=g.getImageData(0,0,W,H).data;let diff=0,alphaSum=0;
  for(let k=0;k<W*H;k++){
   const i=k*4,v=a[i+3];if(v){support[k]=1;alphaSum+=v;if(!inside(k%W,Math.floor(k/W)))escaped++;}
   for(let j=0;j<4;j++)diff=Math.max(diff,Math.abs(a[i+j]-rest[i+j]));
  }
  frames++;peakSum=Math.max(peakSum,alphaSum);maxDelta=Math.max(maxDelta,diff);
  const elapsed=performance.now()-began;if(elapsed>=1100&&elapsed<=1300){nearPeak++;nearPeakMaxDelta=Math.max(nearPeakMaxDelta,diff)}
  if(diff){changed++;firstChange??=performance.now()-began;lastChange=performance.now()-began;returnFrames=0;}else if(changed)returnFrames++;
  if(changed>=20&&returnFrames>=6)break;
 }
 let escapedRest=0;for(let k=0;k<W*H;k++)if(rest[k*4+3]&&!inside(k%W,Math.floor(k/W)))escapedRest++;
 return {sourceSize:[W,H],frames,changed,maxDelta,escaped,escapedRest,returnFrames,peakSum,firstChange,lastChange,nearPeak,nearPeakMaxDelta,supportCount:support.reduce((n,v)=>n+v,0)};
 }""",sourceWindows)
        finally:p2.close()
        if pulse["sourceSize"]!=geometry["canvas"] or pulse["escaped"] or pulse["escapedRest"] or pulse["changed"]<20 or pulse["maxDelta"]<=0 or pulse["returnFrames"]<6 or pulse["nearPeak"]<1 or pulse["nearPeakMaxDelta"]<=0:errors.append({"pulseProof":pulse})
        result={"target":name,"source":row,"native":geometry,"box":box,"sourceWindows":sourceWindows,"nativeTargetAlpha":visible,"plate":plate,"originalPlateSha256":SHA(frozenPlates[plate]),"windows":proofs,"nativePulse":pulse,"outsidePeakRGBA":0,"nativeRemovalOutsidePeakRGBA":0,"errors":errors}
        (out/'diagnostic.json').write_text(json.dumps(result,indent=2)+'\n')
        assert not errors,errors
        assert any(image_max(baked.crop((r[0]-l,r[1]-t,r[2]-l,r[3]-t)),preserve_hidden_rgb(baked.crop((r[0]-l,r[1]-t,r[2]-l,r[3]-t)),clean.crop(r)))>0 for r in rs),"No visible baked threshold found"
        result["newPlateSha256"]=write_webp(out/(plate+".webp"),modified)
        result["guardPeakRGBA"]=0
        for i,r,frontCrop,entry in frontLayers:
            frontName=f'{name}-original-foreground-{i}';entry["foreground"]={"name":frontName,"layer":[frontName,*r],"sha256":write_webp(out/(frontName+".webp"),frontCrop)}
        return result
    evidence={"source":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","nativeBuild":artifact(root),
        "frozenSource":pv["fixedSource"],"frozenStage":pv["fixedStage"],"frozenAssetSet":pv["assetSet"],"targets":{},"pass":False}
    def save():
        (out/"capture-proof.json").write_text(json.dumps(evidence,indent=2)+"\n")
    try:
        result=capture_target("threshold",87,"house-3","layered-portal-return",["house-3"])
        evidence["targets"]["threshold"]=result;save()
        evidence["pass"]=True;save()
    except Exception as e:
        evidence["error"]=str(e);save();raise
    b.close()
server.shutdown()
