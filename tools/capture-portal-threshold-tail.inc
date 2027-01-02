    # Continuation of the exact e236 world_bake source, inside Playwright scope.
    import math,zipfile
    from PIL import ImageChops
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    assert p.evaluate("typeof document.querySelector('#layered-stage').__thresholdBakeAge==='function'"),"Test-only exact original painter hook absent"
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
    # Use intact original room painter in its existing DOM canvas and exact
    # original screenshot capture pipeline. No replacement 2D drawing,
    # source-grid approximation or transparent foreground split.
    group="house-3";order=87
    members=[q for q in old["captureMembers"] if q["capture"]==group]
    assert next(q for q in members if q["order"]==order)["id"]=="layered-portal-return"
    orders=[q["order"] for q in members]
    l,t,rr,bb=next(a[1:] for a in old["layers"] if a[0]==group)
    assert [l,t,rr,bb]==[258,205,1214,855]
    rooms=Image.open(io.BytesIO(frozenPlates[group])).convert("RGBA");assert SHA(frozenPlates[group])=="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"
    rects=[(589,309,764,518),(643,520,866,644)]
    local=[(x-l,y-t,x1-l,y1-t) for x,y,x1,y1 in rects]
    def phase(age):
        hit=p.evaluate("(a)=>document.querySelector('#layered-stage').__thresholdBakeAge(a)",age);assert hit==[184,225],hit
        native=shot("threshold-age",orders).crop((l,t,rr,bb))
        return preserve_hidden_rgb(rooms,native)
    rest=phase(100);normal=phase(0)
    for r in local:
        assert image_max(rooms.crop(r),rest.crop(r))==image_max(rooms.crop(r),normal.crop(r))==0,"Rest exact frozen plate gate"
    phases=[];deltas=[Image.new("L",rooms.size),Image.new("L",rooms.size)]
    def maxdiff(a,b):
        d=ImageChops.difference(a,b);return ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),ImageChops.lighter(d.getchannel('B'),d.getchannel('A')))
    for i in range(37):
        age=i/30;frame=phase(age);diff=maxdiff(frame,rest);outside=diff.copy()
        for r in local:outside.paste(0,r)
        assert outside.getextrema()[1]==0,("Escaping original source pulse",i,outside.getbbox())
        for n,r in enumerate(local):
            q=Image.new("L",rooms.size);q.paste(diff.crop(r),r[:2]);deltas[n]=ImageChops.lighter(deltas[n],q)
        phases.append(frame)
        print("CAPTURE_PHASE",i,"age",age,"pixels",sum(diff.histogram()[1:]),flush=True)
    # Original sin-squared pulse is symmetric. Validate independent reverse
    # exact original paint at varied phases before storing half-cycle.
    for i in (1,7,14,25,35):
        reverse=phase(2.4-i/30);d=maxdiff(reverse,phases[i]);assert d.getextrema()[1]<=1,("Reverse symmetry",i,d.getextrema())
    returned=phase(2.4)
    for r in local:assert image_max(rooms.crop(r),returned.crop(r))==0
    assets=[]
    for n,(region,mask) in enumerate(zip(local,deltas)):
        x,y,x1,y1=mask.getbbox();r=(max(region[0],x-2),max(region[1],y-2),min(region[2],x1+2),min(region[3],y1+2))
        w,h=r[2]-r[0],r[3]-r[1];cols=8;rows=math.ceil(len(phases)/cols)
        sheet=Image.new("RGBA",(w*cols,h*rows))
        for i,im in enumerate(phases):sheet.paste(im.crop(r),((i%cols)*w,(i//cols)*h))
        name=f"threshold-pulse-{n}.webp";seal=write_webp(out/name,sheet)
        assets.append({"name":name,"sha256":seal,"bytes":(out/name).stat().st_size,"dimensions":list(sheet.size),"sourceRect":r,"celSize":[w,h],"cols":cols,"rows":rows,"frames":len(phases),"changedSupport":sum(mask.histogram()[1:])})
    evidence={"scope":"exact original renderer painter controlled age only; actual Chromium compositor captures of full house-3 member order, bounded pulse cels","source":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","nativeBuild":artifact(root),"oldPlateSHA256":SHA(frozenPlates[group]),"sourceRestPeak":0,"outsidePulsePeak":0,"afterEndPeak":0,"reverseSymmetryMax":1,"frames":37,"stepSeconds":1/30,"duration":2.4,"sourceRectangles":local,"assets":assets,"thresholdRuntimeQualified":False,"pass":True}
    (out/"threshold-cels.json").write_text(json.dumps(evidence,indent=2)+"\n")
    print(json.dumps(evidence,indent=2),flush=True)
    b.close()
server.shutdown()
