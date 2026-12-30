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
        return max(s for _,s in ImageChops.difference(a,b).getextrema())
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
        x,y,w,h=box
        r=(math.floor((x+28)*1.5)-2,math.floor((y+53)*1.5)-2,math.ceil((x+w+28)*1.5)+2,math.ceil((y+h+53)*1.5)+2)
        l,t,rr,bb=next(a[1:]for a in old["layers"]if a[0]==plate)
        assert l<=r[0]<r[2]<=rr and t<=r[1]<r[3]<=bb
        assert groups==["house-3"] and plate=="house-3" and [l,t,rr,bb]==[258,205,1214,855]
        assert SHA(frozenPlates[plate])=="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"
        assert not any(g["name"]==plate or plate in g["sources"] for g in old["staticMerge"]["groups"]),"Unexpected consolidated threshold plate"
        assert [q["id"]for q in old["captureMembers"]if q["capture"]==plate and q["order"]>order]==["offline-library-static-base","layered-library-arch","layered-library-recess","layered-library-ivy","layered-library-vine"]
        clean=group_image(groups,lambda q:q["order"]!=order)
        withTarget=group_image(groups,lambda q:True)
        sourceDelta=ImageChops.difference(clean,withTarget);sourceDelta.paste((0,0,0,0),r)
        assert all(m==0 for _,m in sourceDelta.getextrema()),"Native target removal altered unrelated source pixels"
        prior=group_image(groups,lambda q:(q["z"],q["order"])<key)
        front=group_image(groups,lambda q:(q["z"],q["order"])>key)
        # Compare native clean grouped composition with exact split ordering.
        combined=prior.crop(r);combined.alpha_composite(front.crop(r))
        cleanCrop=clean.crop(r)
        assert image_max(combined,cleanCrop)<=1,"Separate native backing composition differs"
        isolated=shot(name,[order]);targetAlpha=isolated.getchannel("A")
        visible=targetAlpha.getbbox();assert visible and r[0]<=visible[0]<visible[2]<=r[2] and r[1]<=visible[1]<visible[3]<=r[3],("Native target escapes ROI",visible,r)
        reconstructed=prior.crop(r);reconstructed.alpha_composite(isolated.crop(r));reconstructed.alpha_composite(front.crop(r))
        fullSplitPeak=image_max(reconstructed,withTarget.crop(r))
        assert fullSplitPeak<=1,("Original target split painter order differs",fullSplitPeak)
        baked=Image.open(io.BytesIO(frozenPlates[plate])).convert("RGBA")
        # Unrelated native phase/neighbor changes may not cross the seam.
        # Require exact guards around target rectangle; fail closed even if
        # only a few pixels differ. This is reconstruction, not inpainting.
        guard=6
        for q in ((r[0]-guard,r[1]-guard,r[2]+guard,r[1]),(r[0]-guard,r[3],r[2]+guard,r[3]+guard),
                  (r[0]-guard,r[1],r[0],r[3]),(r[2],r[1],r[2]+guard,r[3])):
            assert q[0]>=l and q[1]>=t and q[2]<=rr and q[3]<=bb
            translated=(q[0]-l,q[1]-t,q[2]-l,q[3]-t)
            assert image_max(clean.crop(q),baked.crop(translated))==0,("CPU native backing seam differs",name,q)
        local=(r[0]-l,r[1]-t,r[2]-l,r[3]-t);oldCrop=baked.crop(local)
        # New backing is the exact clean native group, never sampled nearby.
        # If later layers overlap the target, retain them separately and
        # reinsert after motion; transparent later plane needs no extra draw.
        frontCrop=front.crop(r);frontAlpha=frontCrop.getchannel("A")
        overlay=bool(frontAlpha.getbbox())
        replacement=prior.crop(r) if overlay else cleanCrop
        changed=ImageChops.difference(oldCrop,cleanCrop)
        assert image_max(oldCrop,cleanCrop)>0,("Target was not baked?",name)
        modified=baked.copy();modified.paste(replacement,local[:2])
        delta=ImageChops.difference(baked,modified);delta.paste((0,0,0,0),local)
        assert all(m==0 for _,m in delta.getextrema())
        path=out/(plate+".webp");digest=write_webp(path,modified)
        proof={"target":name,"source":row,"native":geometry,"box":box,"sourceROI":r,
            "nativeTargetAlpha":visible,"plate":plate,"originalPlateSha256":SHA(frozenPlates[plate]),
            "newPlateSha256":digest,"laterNonzero":sum(frontAlpha.histogram()[1:]),
            "guardPeakRGBA":0,"outsidePeakRGBA":0,"nativeRemovalOutsidePeakRGBA":0,"splitCompositePeakRGBA":image_max(combined,cleanCrop),
            "originalVsCleanCropPeakRGBA":image_max(oldCrop,cleanCrop),"fullSplitPainterPeakRGBA":fullSplitPeak}
        # Preserve actual authoring witnesses for review. Not runtime assets.
        oldCrop.save(out/(name+"-frozen.png"));cleanCrop.save(out/(name+"-clean.png"))
        isolated.crop(r).save(out/(name+"-native-frame.png"))
        withTarget.crop(r).save(out/(name+"-native-with-target.png"))
        frontCrop.save(out/(name+"-later.png"))
        if overlay:
            frontName=name+"-original-foreground"
            proof["foreground"]={"name":frontName,"layer":[frontName,*r],"sha256":write_webp(out/(frontName+".webp"),frontCrop)}
        return proof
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
